# Architecture

```
Caller ──PSTN──> Twilio number ──POST /voice──> server.js
                      │                         returns <ConversationRelay url=wss://HOST/relay>
                      │
                      └── ConversationRelay (STT + TTS + turn-taking)
                               │  WebSocket JSON: setup / prompt / interrupt
                               ▼
                           /relay  ──> game.respond() ──stream──> Gemini
                               ▲                                   │
                               └──── {type:"text", token} <────────┘
call ends ──> game.judge() (Gemini, JSON verdict) ──> Twilio SMS API ──> caller
```

- `src/scenarios.js` four invented scam scripts with red flags.
- `src/game.js` prompt, turn handling, `[END]` marker stripping, judge, SMS text.
- `src/llm.js` Gemini streaming client; `MOCK_LLM=1` for offline runs.
- `src/sms.js` SMS sender and Twilio signature validation.
- `server.js` Express webhook plus WebSocket relay handler, call and concurrency caps.

Interrupts: when the caller talks over the NPC, ConversationRelay sends `interrupt` with the text actually spoken; we replace the stored NPC line with it so the model's memory matches what the caller heard.
