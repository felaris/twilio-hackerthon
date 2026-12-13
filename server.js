'use strict';
const http = require('http');
const express = require('express');
const { WebSocketServer } = require('ws');
const game = require('./src/game');
const { sendSms, validSignature } = require('./src/sms');

const PORT = process.env.PORT || 3000;
const MAX_CALLS = Number(process.env.MAX_CONCURRENT_CALLS || 5);
const PUBLIC_HOST = process.env.PUBLIC_HOST; // e.g. scam-drill.onrender.com (no scheme)

const app = express();
app.use(express.urlencoded({ extended: false }));

let active = 0;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

app.get('/', (_req, res) => res.type('text').send('Scam Drill is running. A training game, not a real service.'));
app.get('/health', (_req, res) => res.json({ ok: true, activeCalls: active }));

// Twilio hits this when someone dials the number. We hand the call to ConversationRelay.
app.post('/voice', (req, res) => {
  const host = PUBLIC_HOST || req.headers.host;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (token && process.env.SKIP_SIGNATURE !== '1') {
    const url = `https://${host}/voice`;
    if (!validSignature(token, url, req.body || {}, req.headers['x-twilio-signature'])) {
      return res.status(403).type('text').send('bad signature');
    }
  }
  res.type('text/xml');
  if (active >= MAX_CALLS) {
    return res.send('<Response><Say>Scam Drill is busy right now. Please call again in a minute.</Say><Hangup/></Response>');
  }
  const call = game.newCall();
  const greet = esc(game.greeting(call));
  // The chosen scenario id travels to the websocket as a custom parameter.
  res.send(
    `<Response><Connect><ConversationRelay url="wss://${esc(host)}/relay" welcomeGreeting="${greet}" ` +
      `welcomeGreetingInterruptible="none" interruptible="speech" language="en-US" ` +
      `ttsProvider="Google" transcriptionProvider="Deepgram" dtmfDetection="false">` +
      `<Parameter name="scenario" value="${esc(call.scenario.id)}"/></ConversationRelay></Connect></Response>`
  );
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/relay' });

wss.on('connection', (ws) => {
  active += 1;
  let call = null;
  let busy = false;
  let timer = null;

  const send = (token, last) => ws.readyState === 1 && ws.send(JSON.stringify({ type: 'text', token, last }));
  const hangUp = () => ws.readyState === 1 && ws.send(JSON.stringify({ type: 'end' }));

  const finish = async () => {
    if (!call || call.ended) return;
    call.ended = true;
    clearTimeout(timer);
    if (call.turns === 0 || !call.from) return;
    try {
      const verdict = await game.judge(call);
      await sendSms(call.from, game.debriefSms(call, verdict));
      console.log(`debrief sent: ${call.scenario.id} ${verdict.outcome} ${verdict.score}`);
    } catch (e) {
      console.error('debrief failed:', e.message);
    }
  };

  ws.on('message', async (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch (_) { return; }
    if (msg.type === 'setup') {
      const id = msg.customParameters?.scenario;
      call = game.newCall();
      const { SCENARIOS } = require('./src/scenarios');
      const found = SCENARIOS.find((s) => s.id === id);
      if (found) { call.scenario = found; call.history = [{ role: 'assistant', text: found.opener }]; }
      call.from = msg.from;
      call.callSid = msg.callSid;
      timer = setTimeout(() => { hangUp(); }, 170000); // hard cap per call
    } else if (msg.type === 'prompt' && call && !busy) {
      busy = true;
      try {
        const out = await game.respond(call, msg.voicePrompt, send);
        if (out.end) { setTimeout(hangUp, 400); }
      } catch (e) {
        console.error('reply failed:', e.message);
        send('Sorry, the line is bad. Goodbye.', true);
        setTimeout(hangUp, 400);
      } finally { busy = false; }
    } else if (msg.type === 'interrupt' && call) {
      const said = msg.utteranceUntilInterrupt;
      const last = call.history[call.history.length - 1];
      if (last && last.role === 'assistant' && said) last.text = said;
    }
  });

  ws.on('close', () => { active = Math.max(0, active - 1); finish(); });
  ws.on('error', () => {});
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`Scam Drill listening on ${PORT}`));
}
module.exports = { app, server };
