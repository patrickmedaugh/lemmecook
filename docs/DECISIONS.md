# Decision log

Format: `YYYY-MM-DD — decision — why — alternatives considered — who`

- 2026-12-02 — Name: LemmeCook (owner) — owner chose it — PantryPic (working title) — owner
- 2026-12-02 — Build LemmeCook: snap or type ingredients → recipes, with dietary restrictions, occasions and seasons — owner's request — — owner
- 2026-12-02 — Sprint 0 = both inputs (photo and typed list) + recipes + dietary restrictions; Sprint 1 = occasions, seasons, favorites — photo-to-recipe is the core promise and dietary safety must exist before any recipe is shown; categories layer on top — categories first, photo later — kickoff
- 2026-12-02 — TypeScript + Vite web app with Vercel serverless functions, npm workspaces (packages/core, packages/ai, api/, apps/web) — AI calls need a server to keep the API key secret; Vercel is the owner's current host (chosen for Tonnetz) — Netlify, Cloudflare, a native app — kickoff
- 2026-12-02 — The app must be free to run: free tiers only, no billing — owner's request — paid Claude API (~1–3¢ per photo) — owner
- 2026-12-02 — Photo reading decided by a Sprint 0 bake-off: on-device model in the browser vs. Gemini API free tier; on-device wins if it meets the pass mark, otherwise Gemini — owner wants to test on-device accuracy first — Gemini only, paid APIs — owner
- 2026-12-02 — Recipes written by the Gemini free tier from the typed ingredient list only (proposed; owner confirms in Sprint 0) — on-device recipe writing needs another large download and is weaker — on-device text model, recipe database — kickoff
- 2026-12-02 — Dietary checks are deterministic code in packages/core run after the AI, not prompt-only — allergies are a safety issue and models can slip — trusting the prompt — kickoff
- 2026-12-02 — Passcode + per-visitor rate limit + daily cap on cloud AI calls — keeps a public link from using up the free Gemini quota — no protection, full accounts — kickoff
- 2026-12-02 — Settings and favorites stored on the device (no accounts) to start — fastest, most private — accounts in Sprint 0 — kickoff
- 2026-12-02 — Team process copied from Overclock, Sweet AI and Tonnetz (proposal → approval → build → QA → demo → review), including: only owner comments without the Claude Code footer count, and the TESTING.md rules that keep runs fast — proven on three projects — kickoff
- 2026-12-03 — Sprint 0 approved by the owner (PR #1 comment, 04:51 UTC) — — — owner
- 2026-12-03 — On-device pass mark raised to **found ≥ 85%** (proposal Q1, option B); wrong ≤ 15%, < 20 s, ≤ 1.5 GB download unchanged — owner's answer "85% threshold" — 75% (recommended), 60% — owner
- 2026-12-03 — Recipes written by the Gemini free tier from the typed ingredient list only, no photos (proposal Q2, option A) — owner's answer "just do the Gemini free tier". Read as the answer to Q2; the photo bake-off still runs with the 85% mark since Q1 was answered too. Owner can change this at the demo (e.g. skip on-device entirely) — on-device recipe writing — owner
- 2026-12-03 — Look and feel: warm and friendly — cream background, food-photo style cards, rounded corners (proposal Q3, option A) — owner's answer — clean/minimal, bold/playful — owner
