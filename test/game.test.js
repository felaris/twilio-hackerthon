'use strict';
process.env.MOCK_LLM = '1';
process.env.MOCK_SMS = '1';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const game = require('../src/game');
const { SCENARIOS, pickScenario } = require('../src/scenarios');
const { validSignature } = require('../src/sms');

test('scenarios are complete', () => {
  assert.ok(SCENARIOS.length >= 4);
  for (const s of SCENARIOS) {
    assert.ok(s.id && s.opener && s.persona && s.goal);
    assert.ok(s.redFlags.length >= 3);
  }
  assert.ok(pickScenario(() => 0.99));
});

test('greeting carries the training disclaimer', () => {
  const c = game.newCall();
  assert.match(game.greeting(c), /training game/i);
  assert.match(game.greeting(c), /Never say a real PIN/);
});

test('system prompt forbids collecting real data', () => {
  const p = game.systemPrompt(SCENARIOS[0]);
  assert.match(p, /NEVER ask for, repeat or collect real PINs/);
});

test('refusal ends the call and strips the [END] marker', async () => {
  const c = game.newCall();
  const sent = [];
  const out = await game.respond(c, 'No, this is a scam', (t, last) => sent.push([t, last]));
  assert.strictEqual(out.end, true);
  assert.ok(!sent.map((x) => x[0]).join('').includes('[END]'));
  assert.deepStrictEqual(sent[sent.length - 1], ['', true]);
});

test('agreeing is detected by fallback verdict', async () => {
  const c = game.newCall();
  await game.respond(c, 'Okay I will send it', () => {});
  assert.strictEqual(game.fallbackVerdict(c).outcome, 'fell');
});

test('call ends after the turn cap', async () => {
  const c = game.newCall();
  let out;
  for (let i = 0; i < game.MAX_TURNS; i++) out = await game.respond(c, 'tell me more', () => {});
  assert.strictEqual(out.end, true);
});

test('verdict parser handles JSON, noise and garbage', () => {
  assert.deepStrictEqual(game.parseVerdict('x {"outcome":"fell","score":140,"tip":"t"} y'), { outcome: 'fell', score: 100, tip: 't' });
  assert.strictEqual(game.parseVerdict('nonsense'), null);
});

test('debrief SMS is short and labelled as a game', () => {
  const c = game.newCall();
  const sms = game.debriefSms(c, { outcome: 'resisted', score: 88, tip: 'Always verify.' });
  assert.ok(sms.length <= 600);
  assert.match(sms, /88\/100/);
  assert.match(sms, /Training game only/);
});

test('twilio signature validation', () => {
  const token = 'secret';
  const url = 'https://x.example/voice';
  const params = { From: '+233', CallSid: 'CA1' };
  const data = url + 'CallSidCA1From+233';
  const sig = crypto.createHmac('sha1', token).update(data).digest('base64');
  assert.strictEqual(validSignature(token, url, params, sig), true);
  assert.strictEqual(validSignature(token, url, params, 'bad'), false);
});
