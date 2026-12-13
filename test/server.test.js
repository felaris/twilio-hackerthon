'use strict';
process.env.MOCK_LLM = '1';
process.env.MOCK_SMS = '1';
process.env.PUBLIC_HOST = 'drill.example.com';
const test = require('node:test');
const assert = require('node:assert');
const WebSocket = require('ws');
const { server } = require('../server');

let port;
test.before(async () => {
  await new Promise((r) => server.listen(0, r));
  port = server.address().port;
});
test.after(() => server.close());

test('POST /voice returns ConversationRelay TwiML', async () => {
  const res = await fetch(`http://localhost:${port}/voice`, { method: 'POST', body: new URLSearchParams({ From: '+233200000000' }) });
  const xml = await res.text();
  assert.match(xml, /<ConversationRelay url="wss:\/\/drill\.example\.com\/relay"/);
  assert.match(xml, /training game/);
  assert.match(xml, /<Parameter name="scenario"/);
});

test('websocket call plays out and hangs up', async () => {
  const ws = new WebSocket(`ws://localhost:${port}/relay`);
  await new Promise((r) => ws.on('open', r));
  const got = [];
  const ended = new Promise((r) => ws.on('message', (d) => { const m = JSON.parse(d); got.push(m); if (m.type === 'end') r(); }));
  ws.send(JSON.stringify({ type: 'setup', callSid: 'CA1', from: '+233200000000', customParameters: { scenario: 'lotto-prize' } }));
  ws.send(JSON.stringify({ type: 'prompt', voicePrompt: 'No, I think this is a scam', last: true }));
  await ended;
  const text = got.filter((m) => m.type === 'text').map((m) => m.token).join('');
  assert.match(text, /goodbye/i);
  assert.ok(!text.includes('[END]'));
  ws.close();
});
