'use strict';
// Minimal Gemini streaming client using fetch (no SDK). Set MOCK_LLM=1 to run
// offline with canned replies (used by the tests and for local trials).

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

function toContents(history) {
  return history.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.text }],
  }));
}

// Calls onToken(text) for each streamed chunk. Resolves with the full text.
async function streamReply(system, history, onToken, opts = {}) {
  if (process.env.MOCK_LLM === '1') return mockReply(history, onToken);
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:streamGenerateContent?alt=sse`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: toContents(history),
      generationConfig: {
        temperature: opts.temperature ?? 0.9,
        maxOutputTokens: opts.maxOutputTokens ?? 160,
        thinkingConfig: { thinkingBudget: 0 },
      },
    }),
    signal: opts.signal,
  });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  let full = '';
  let buf = '';
  const decoder = new TextDecoder();
  for await (const chunk of res.body) {
    buf += decoder.decode(chunk, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line.startsWith('data:')) continue;
      try {
        const j = JSON.parse(line.slice(5));
        const t = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
        if (t) {
          full += t;
          onToken(t);
        }
      } catch (_) {
        /* ignore partial JSON */
      }
    }
  }
  return full;
}

// Non-streaming helper used for the end-of-call judge.
async function completeOnce(system, history, opts = {}) {
  let out = '';
  await streamReply(system, history, (t) => (out += t), { ...opts, maxOutputTokens: opts.maxOutputTokens ?? 400, temperature: 0.2 });
  return out;
}

function mockReply(history, onToken) {
  const last = (history[history.length - 1]?.text || '').toLowerCase();
  let text;
  if (/\b(yes|okay|ok|sure|send|here is|my pin)\b/.test(last)) {
    text = 'Thank you so much! And that is exactly how people get scammed. This was a drill. [END]';
  } else if (/\b(no|scam|police|bye|not)\b/.test(last)) {
    text = 'Ah, you are too smart for me. Well done, goodbye. [END]';
  } else {
    text = 'Please, madam, it is urgent. Can you help me now?';
  }
  onToken(text);
  return Promise.resolve(text);
}

module.exports = { streamReply, completeOnce };
