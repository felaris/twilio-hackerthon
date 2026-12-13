# Scam Drill

**A voice-first NPC on a phone number.** Call it and a fictional mobile-money scammer rings you. You have to talk your way out. When the call ends, Twilio texts you a debrief with your score and the red flags you missed.

Built for the Twilio Voice AI Hackathon, Track 2 (Voice-First NPC).

> **This is a training game.** Every character, brand and story is invented. The NPC never asks for real PINs, codes or personal data, and says so at the start of every call. If you start reading digits, it stops you and ends the call.

## What it does
- Four scam scripts: the wrong transfer, the reversal code, the lotto prize, the fake job.
- A fresh scam each call, so there is a reason to call back.
- The NPC reacts to what you say and can be interrupted mid-sentence.
- It ends the call when you refuse, when you fall for it, or after 8 exchanges.
- Afterwards an LLM judge scores the call and an SMS goes to the caller: outcome, score, the scam's red flags, one tip.

## How it uses Twilio
- **ConversationRelay** handles speech-to-text, text-to-speech and turn-taking over a WebSocket. We only exchange text.
- **Programmable Voice** webhook (`POST /voice`) returns the ConversationRelay TwiML.
- **Programmable SMS** sends the debrief through the REST API.
- Webhook requests are verified with Twilio's `X-Twilio-Signature`.
- The LLM is Google Gemini (streamed), called with plain `fetch`.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run it
```bash
npm install
npm test            # 11 tests, offline, mock LLM and mock SMS
cp .env.example .env   # fill in your own keys, never commit them
npm start
```
Offline trial without any keys: `MOCK_LLM=1 MOCK_SMS=1 npm start`.

Deploy: the included `render.yaml` runs on Render's free plan. Set the environment variables from `.env.example`, then in the Twilio console point your number's "A call comes in" webhook to `https://YOUR_HOST/voice` (HTTP POST).

## Status (honest)
| Part | State |
|---|---|
| Game logic, scripts, judge parser, SMS text, signature check | Unit tested (11 passing) |
| Server and WebSocket protocol | Tested end to end against a mock client |
| Live call through Twilio with Gemini | To be filled in after the first real call |

## Safety and limits
- No real credentials in this repo. Keys live in environment variables.
- Max 5 concurrent calls and a 170 second cap per call, to protect the budget.
- Not a security product and gives no legal or financial advice.

## Licence
MIT, see [LICENSE](LICENSE).
