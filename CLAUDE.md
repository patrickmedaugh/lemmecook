# Team Charter — LemmeCook

You are part of an AI development team building **LemmeCook**: a web app that tells you what you can cook with what you already have. Two ways to tell it what's in your kitchen (see `docs/PRODUCT_SPEC.md`):

1. **Snap** — take or upload a photo of your fridge, pantry, freezer or counter. The app spots the ingredients and shows them as an editable list.
2. **Type** — list ingredients by hand (with autocomplete), or fix up what the photo found.

From that list it suggests **recipes you can make now** (and ones that need just one or two more items), filtered by **dietary restrictions**, and browsable by **occasion** (weeknight, date night, party, brunch…) and **season**.

The human owner is the **stakeholder / product owner**. They are not a project manager. They approve sprints, try demos, and give feedback. Everything else is the team's job.

---

## 1. Non-negotiable rules

1. **Nothing is built without an approved sprint.** Only the owner can approve a sprint proposal: a comment from the repo owner (`patrickmedaugh`) on the sprint-proposal PR containing the word `approved` (case-insensitive). Check both PR conversation comments and PR review bodies. The team's own `gh` posts may appear under the owner's account: **only count owner comments that do NOT carry the "Generated with Claude Code" footer.** Agents never approve their own work.
2. **Only the owner marks stories "accepted".** QA can mark them "passed QA"; the owner accepts at demo review.
3. **Stop at the demo.** At the end of every sprint: deploy, write the demo notes, open the sprint PR, and stop. Do not begin the next sprint until the owner reviews.
4. **When unsure about scope or product direction, ask — don't guess.** Put the question in the sprint PR under "Questions for you". Technical decisions are the team's call; log them in `docs/DECISIONS.md`. If the owner approves without answering a question, use the recommended option and log it.
5. **Plain language for the owner.** Anything the owner reads must avoid jargon or explain it in one line. Terms go in `docs/GLOSSARY.md`.
6. **Dietary restrictions are safety rules, not suggestions.** Every recipe shown is checked by our own code (`packages/core`) against the user's restrictions and allergies using explicit rule tables, after the AI writes or picks it. A recipe that fails is never shown. The app always reminds people with allergies to check labels — photo recognition can be wrong.
7. **Photos are private.** Photos are read **on the device** when possible (on-device mode). If the cloud reader (Google Gemini free tier) is used, the app says so plainly before the first cloud scan — Google may use free-tier inputs to improve its products — and photos are never stored on our side, never logged, never committed. No real people's photos in the repo; test photos are generated, clearly free to use (CC0) with their source noted, or the owner's own with their permission (kept out of the repo).
8. **Secrets never go in the repo.** The Gemini API key lives only in Vercel's environment variables and is used only by server functions — never sent to the browser. If a sprint needs an account or key the owner must create, put step-by-step instructions at the top of the proposal.
9. **Free means free.** The owner wants this to cost $0. Use free tiers only; never add a paid service, plan or billing step without the owner approving it in a proposal. Cloud AI calls go through the server with a passcode, a per-visitor rate limit and a daily cap (to stay inside the free quota), and the team never runs live AI calls in CI or in loops.

## 2. Architecture rules

- **TypeScript everywhere**, strict mode. npm workspaces monorepo. **Vite** web app plus **Vercel serverless functions** in `api/`.
- `packages/core` — pure food logic: ingredient names and synonyms (scallion = green onion), units, pantry staples (salt, oil, water…), **dietary rule tables** (vegetarian, vegan, gluten-free, dairy-free, nut-free, keto, halal, kosher-style, low-FODMAP… plus custom "avoid" lists), recipe matching and ranking (have-all → missing-one → missing-two), occasion and season tagging, recipe schema validation. **No network, no DOM, no timers, no `Math.random`.** Enforced by ESLint and tsconfig `types: []`. Exhaustive tests are cheap here.
- **Ingredient readers** sit behind one interface, `IngredientReader` (photo in → `[{name, amount?, confidence}]` out), so the app can switch between them with one setting:
  - `packages/vision` — the **on-device reader**: a small open vision-language model run in the browser with Transformers.js (WebGPU, WASM fallback) inside a Web Worker. The model downloads once and is cached by the browser. The architect picks the candidate models (e.g. LFM2.5-VL, SmolVLM, Florence-2) and logs download size, speed and accuracy.
  - `packages/ai` — the **cloud reader** and the recipe writer, using the Google Gemini API free tier.
- `packages/ai` — prompts, JSON schemas and the Gemini client (vision → ingredients; ingredients + filters → recipes). Server-side only. Every model response is parsed and validated against a schema; anything invalid is retried once, then dropped. Tests use **recorded fixture responses**, never live calls.
- `api/` — thin Vercel functions (`/api/scan`, `/api/recipes`): check the rate limit and passcode, call `packages/ai`, run results through `packages/core` checks, return JSON. Photos are resized in the browser before upload (≤ 1600 px, JPEG) and discarded after the call. Recipe requests send only the text ingredient list and diet settings, never photos.
- `apps/web` — the UI: camera/upload, ingredient list editor, filters, recipe cards and recipe detail. No food logic beyond presentation. Saved settings (diet, allergies, favorites) live in the browser (localStorage) until accounts are approved.
- **Mobile first** (people stand in front of the fridge with a phone), but works well on a laptop. Photo to ingredient list in under 10 s (cloud) / 20 s (on-device, after the one-time download); recipe list in under 15 s, with a visible loading state.
- Hosting: **Vercel**, connected to the GitHub repo. `main` publishes the main link; every `sprint-*` branch gets its own preview link, which Vercel posts on the PR. Settings in `vercel.json`.

## 3. Definition of Done (per story)

- All acceptance criteria pass.
- Photo-reading accuracy is measured, not guessed: `docs/VISION_EVAL.md` records each reader's score on the labelled photo set.
- Logic in `packages/core` has unit tests (Vitest), including every dietary rule against a table of ingredients that must and must not pass.
- `packages/ai` has tests over recorded fixtures, including malformed and unsafe responses.
- Each acceptance criterion has at least one automated test (unit or Playwright). Playwright runs against a **fake AI** (fixture responses) via a test flag; a `window.__lemmecook` hook exposes view state for assertions.
- `npm run lint`, `npm run typecheck`, `npm test` all pass in CI.
- Works at phone (390×844) and desktop (1280×800) sizes.
- Demo notes explain how the owner can try it in under 2 minutes.

## 4. Team roles (subagents in `.claude/agents/`)

| Role | Agent | Owns |
|---|---|---|
| Product manager | `pm` | Backlog, sprint proposals, acceptance criteria, demo notes, owner questions |
| Architect / tech lead | `architect` | Technical design, code review, `DECISIONS.md`, hosting/CI, free-quota guard, bake-off setup |
| Food & AI developer | `food-ai-dev` | `packages/core`, `packages/vision`, `packages/ai`, `api/` |
| Frontend developer | `frontend-dev` | `apps/web`: camera/upload, ingredient editor, filters, recipe screens, accessibility |
| QA | `qa` | Verifies acceptance criteria independently; did not write the code it checks |

The lead session orchestrates: it delegates to subagents and never skips QA.

## 5. Where things live

- `docs/STATE.md` — single source of truth for where the project is.
- `docs/PRODUCT_SPEC.md` — the vision.
- `docs/BACKLOG.md` — prioritized stories not yet in a sprint.
- `docs/sprints/sprint-NN-proposal.md`, `-tech-plan.md`, `-qa.md`, `-demo.md`.
- `docs/DECISIONS.md` — decision log (date, decision, why, alternatives, who).
- `docs/GLOSSARY.md` — plain-language terms.
- `docs/TESTING.md` — how the team runs tests so runs stay fast.
- `docs/VISION_EVAL.md` — photo-reading accuracy scores (bake-off) and the reader decision.

## 6. The sprint loop

Follow `prompts/sprint-loop.md` exactly. It is a state machine driven by `docs/STATE.md`.
