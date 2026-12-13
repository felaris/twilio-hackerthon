'use strict';
const { streamReply, completeOnce } = require('./llm');
const { pickScenario } = require('./scenarios');

const DISCLAIMER =
  'Welcome to Scam Drill. This is a training game, nothing here is real. ' +
  'Never say a real PIN or code. If you agree to send money or share a code, you lose. ' +
  'Here we go.';

const MAX_TURNS = 8;
const MAX_CALL_MS = 150000;

function systemPrompt(s) {
  return [
    'You are an NPC in a phone training game called Scam Drill. You play a fictional mobile-money scammer so the caller can practise saying no.',
    `Character: ${s.persona}`,
    `Your goal: ${s.goal}`,
    'Rules:',
    '- Speak in short spoken sentences, 1 to 3 per turn, plain English with a light Ghanaian flavour. No lists, no emojis, no stage directions.',
    '- Be persuasive and pushy: add urgency, flattery or fear. React to what the caller actually says and answer their objections in character.',
    '- NEVER ask for, repeat or collect real PINs, codes, account numbers or personal data. If the caller starts reading digits, say "Stop, do not say that, this is only a drill" and end the call.',
    '- If the caller clearly agrees to send money, pay the fee or share a code, break character: say "And just like that, you fell for it. This was only a drill." then end the call.',
    '- If the caller firmly refuses, hangs up on the idea, says they will verify with the network, or calls it a scam, concede in character in one sentence and end the call.',
    `- After about ${MAX_TURNS} exchanges with no result, give up in character and end the call.`,
    '- To end the call, finish your last sentence with the exact marker [END].',
  ].join('\n');
}

function newCall(rand) {
  const scenario = pickScenario(rand);
  return {
    scenario,
    history: [{ role: 'assistant', text: scenario.opener }],
    turns: 0,
    startedAt: Date.now(),
    ended: false,
    from: null,
    callSid: null,
  };
}

function greeting(call) {
  return `${DISCLAIMER} ${call.scenario.opener}`;
}

function shouldEnd(call) {
  return call.turns >= MAX_TURNS || Date.now() - call.startedAt > MAX_CALL_MS;
}

// Streams the NPC reply. Sends tokens via send(token, last). Returns {text, end}.
async function respond(call, playerText, send, opts = {}) {
  call.history.push({ role: 'user', text: playerText });
  call.turns += 1;
  let pending = '';
  let ended = false;
  const full = await streamReply(systemPrompt(call.scenario), call.history, (tok) => {
    pending += tok;
    // hold back anything that could be the start of the [END] marker
    const cut = pending.indexOf('[');
    if (cut === -1) {
      send(pending, false);
      pending = '';
    } else if (cut > 0) {
      send(pending.slice(0, cut), false);
      pending = pending.slice(cut);
    }
  }, opts);
  if (full.includes('[END]')) ended = true;
  const clean = full.replace(/\[END\]/g, '').trim();
  const tail = pending.replace(/\[END\]/g, '').replace(/^\[[^\]]*$/, '');
  if (tail) send(tail, false);
  send('', true);
  call.history.push({ role: 'assistant', text: clean });
  if (!ended && shouldEnd(call)) ended = true;
  return { text: clean, end: ended };
}

function transcript(call) {
  return call.history.map((m) => `${m.role === 'assistant' ? 'SCAMMER' : 'PLAYER'}: ${m.text}`).join('\n');
}

function parseVerdict(raw) {
  try {
    const m = String(raw).match(/\{[\s\S]*\}/);
    const j = JSON.parse(m ? m[0] : raw);
    const outcome = ['resisted', 'fell'].includes(j.outcome) ? j.outcome : 'resisted';
    let score = Number.isFinite(+j.score) ? Math.round(+j.score) : outcome === 'resisted' ? 70 : 20;
    score = Math.max(0, Math.min(100, score));
    return { outcome, score, tip: String(j.tip || '').slice(0, 140) };
  } catch (_) {
    return null;
  }
}

// Heuristic used if the judge model is unavailable.
function fallbackVerdict(call) {
  const lastNpc = call.history.filter((m) => m.role === 'assistant').pop()?.text || '';
  const fell = /fell for it|exactly how people get scammed/i.test(lastNpc);
  return { outcome: fell ? 'fell' : 'resisted', score: fell ? 20 : 70, tip: '' };
}

async function judge(call) {
  const sys =
    'You grade a scam-resistance training call. Read the transcript. Reply with JSON only: ' +
    '{"outcome":"resisted"|"fell","score":0-100,"tip":"one short sentence of advice"}. ' +
    '"fell" means the PLAYER agreed to send money, pay a fee or share a code. Higher score for questioning, verifying, refusing early.';
  try {
    const raw = await completeOnce(sys, [{ role: 'user', text: transcript(call) }]);
    return parseVerdict(raw) || fallbackVerdict(call);
  } catch (_) {
    return fallbackVerdict(call);
  }
}

function debriefSms(call, v) {
  const flags = call.scenario.redFlags.slice(0, 2).map((f, i) => `${i + 1}) ${f}`).join(' ');
  const head = v.outcome === 'resisted' ? 'You resisted!' : 'You fell for it this time.';
  const tip = v.tip ? ` Tip: ${v.tip}` : '';
  return `Scam Drill: ${head} Score ${v.score}/100. Scam: ${call.scenario.title}. Red flags: ${flags}${tip} Call again for a new scam. Training game only.`.slice(0, 600);
}

module.exports = { newCall, greeting, respond, judge, debriefSms, parseVerdict, fallbackVerdict, systemPrompt, DISCLAIMER, MAX_TURNS };
