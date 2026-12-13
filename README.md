# Quip

**Think fast. Speak sharp.** Quip is a web app with 4 short speaking games. Each round gives you instant AI feedback, XP and a streak.

| Game | What you do |
| --- | --- |
| 🔄 Flip Side | Argue for a claim, then a buzzer flips you to argue against it |
| 🎯 Word Drop | Talk on a topic while random words drop in. Work each one in |
| ⚡ Off the Cuff | Get a topic, prep for a few seconds, make your point |
| 🔥 Hot Seat | Answer 3 interview-style questions with AI follow-ups |

## Stack

- **Next.js 16** (App Router) + **Tailwind CSS 4**
- **Cloudflare Workers** hosting via **OpenNext**
- **Cloudflare D1** database (SQLite)
- **Groq**: `whisper-large-v3-turbo` for speech to text, `llama-3.3-70b-versatile` as the judge
- Audio is never stored. Only transcripts and scores are saved.

## How a round works

1. The browser records audio (MediaRecorder).
2. `POST /api/transcribe` sends it to Groq Whisper and returns text + word timestamps.
3. `POST /api/rounds/submit` computes delivery metrics in code (pace, fillers, pauses, hedges, talk time), asks the LLM judge for content scores and feedback, then saves XP, level and streak.

Overall score = 60% content (LLM) + 40% delivery (code).

## Project layout

```
migrations/0001_init.sql      D1 schema
src/app/                      pages: landing, onboarding, home, play/[game], paywall
src/app/api/                  onboarding, progress, rounds/start, rounds/submit, transcribe, hotseat/next, premium
src/lib/games.ts              games, difficulty tiers, prompt banks
src/lib/metrics.ts            delivery metrics from word timestamps
src/lib/judge.ts              LLM judge + Hot Seat follow-ups
src/lib/progression.ts        XP, levels, streaks
src/lib/server.ts             env, guest identity, state loading
src/components/               recorder hook, rings, result screen, logo
```

## Setup

Requirements: Node 20+, a Cloudflare account, a Groq API key.

```bash
npm install
npx wrangler login

# 1. Create the database, then paste the printed database_id into wrangler.jsonc
npx wrangler d1 create quip-db

# 2. Create tables locally and in production
npm run db:migrate:local
npm run db:migrate:remote

# 3. Local secrets
cp .dev.vars.example .dev.vars      # then put your Groq key in .dev.vars

# 4. Run locally (mic works on http://localhost)
npm run dev
```

## Deploy

```bash
npx wrangler secret put GROQ_API_KEY   # paste your Groq key
npm run deploy
```

## Config

| Variable | Where | Default | Meaning |
| --- | --- | --- | --- |
| `GROQ_API_KEY` | secret | none | Groq API key |
| `BETA_UNLOCK` | wrangler.jsonc vars | `"true"` | Paywall unlocks Premium for free during beta |
| `FREE_ROUNDS_PER_DAY` | wrangler.jsonc vars | `"3"` | Daily rounds for free users |

## Pricing (planned)

Premium: $7.99/month or $49.99/year with a 3-day trial. Free: 3 rounds a day, score + verdict + 1 fix.
Stripe Checkout replaces `POST /api/premium` after the beta. The `subscriptions` table is ready for it.

## Roadmap

- Phase 2: Google sign-in, email 6-digit code login, merge guest progress, streak reminders
- Phase 3: Expo mobile apps, spoken judge voice, tone and pitch metrics, leaderboards
