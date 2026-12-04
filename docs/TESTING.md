# How the team runs tests (keep runs fast)

Lessons carried over from Overclock, Sweet AI and Tonnetz, where repeating the full browser-test pass made runs take hours.

## 1. While working: run only what the change touches
- Developers and the architect run lint, typecheck and **unit tests** (fast), plus only the Playwright specs related to the change (e.g. `npx playwright test e2e/ingredients.spec.ts --project=phone`).
- Do not run the full Playwright suite during BUILD or architect review. CI runs it.

## 2. The full pass: once per QA round, or read CI instead
- QA runs the full suite **once per QA round** with `--retries=0` — unless CI already passed on that exact commit; then QA records the CI result as evidence:
  ```
  gh api repos/patrickmedaugh/lemmecook/commits/<sha>/check-runs \
    --jq '.check_runs[] | [.name, .conclusion] | @tsv'
  ```
- Never run the same test set twice on the same commit without a reason.

## 3. AI in tests
- **No live cloud AI calls in CI or in unit/e2e tests** (except the limited bake-off scoring in §4). `packages/ai` and Playwright use recorded fixture responses (good, partial, malformed, and "unsafe" ones that break a diet) stored in `fixtures/ai/`.
- Recording new fixtures with a real key is a deliberate, logged step (at most a handful of calls), done only when a prompt changes, and only if the key is available to the session. Never put the key in a file.
- Dietary rule tests in `packages/core` run in Node: for every diet, a table of ingredients that must pass and must fail. Print the counts so QA can record them.
- Test photos are generated or CC0 with source noted; no photos of real people or private homes.

## 4. Photo-reading accuracy (bake-off)
- The labelled set lives in `fixtures/vision/` (free-to-use photos + correct item lists + source/licence).
- The on-device reader is scored in Node or headless Chromium with the same model files the browser uses; record model, size, found/wrong and speed in `docs/VISION_EVAL.md`.
- Scoring Gemini on the set uses live calls: at most once per sprint and only when the readers or prompts change, staying well inside the free quota. Never in CI.
- If model downloads or Gemini are blocked from the session, write a BLOCKER note and stop that step. Do not work around the network policy.

## 5. Setup
- Run `npm ci` only if `node_modules` is missing or `package-lock.json` changed.

None of this loosens what a test checks or skips a test. Never fake a pass.

## 6. Commands
- `npm run lint` · `npm run typecheck` · `npm test` (all unit tests; one package: `npx vitest run --project core|ai|vision|api|web`)
- `npm run test:e2e -- e2e/<file>.spec.ts --project=phone` — one spec, one size (starts the fake-AI dev server on port 5174)
- `npm run dev:fake` — run the app locally in fake-AI mode (passcode `dev`)
- `npm run build` — what Vercel runs
