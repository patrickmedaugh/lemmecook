# Sprint 0 tech plan — photo bake-off, typed list, diet, recipes

**Packages:** `packages/core` (pure), `packages/ai` (server, Gemini), `packages/vision` (browser, Transformers.js), `api/` (Vercel functions), `apps/web` (React + Vite). Foundation is in place on `sprint-00`: lint/typecheck/unit/e2e green. **Do not edit root configs or the shared contracts below without asking the architect.**

**Shared contracts (architect-owned):** `packages/core/src/types.ts` (Ingredient, DetectedIngredient, DietProfile, DietId, Recipe, RecipeIngredient, DietCheckResult, RankedRecipe, ReaderScore), `reader.ts` (`IngredientReader`, `ResizedPhoto`, `ReaderResult`, `ReadProgress`), `api-types.ts` (Scan/Recipes request+response, ApiError codes, `x-lemmecook-passcode` header), `photo.ts` (`fitWithin`, 1600 px, JPEG q0.85).

## Who builds what
| Dev | Files | Stories |
|---|---|---|
| food-ai-dev | `packages/core/src/*` — `normalizeName`, synonyms/plurals, `parseIngredientList(text, idPrefix)`, `suggestIngredients(prefix)`, `DEFAULT_STAPLES`, diet rule tables + `checkIngredient`/`checkRecipe`, `validateRecipe`, `matchRecipes(recipes, have, staples, profile) → {ranked, dropped}`, `detectedToIngredients`, `scoreReader(listed, truth)` + `scoreFromTicks` | S-00-2 (scorer), S-00-3/4/5 logic |
| food-ai-dev | `packages/ai/src/*` — REST transport (fetch, no SDK), fixture transport, prompts, schemas, `scanPhoto`, `writeRecipes`; `fixtures/ai/**`; wire `api/_lib/production.ts` + `api/_lib/dev.ts` | S-00-2, S-00-5 |
| food-ai-dev | `packages/vision/src/*` — worker, `createOnDeviceReader({model})`, `createFakeOnDeviceReader()` (fixture, for e2e), WebGPU detect → WASM fallback, download progress; `fixtures/vision/**`, `docs/VISION_EVAL.md` | S-00-2 |
| frontend-dev | `apps/web/src/**`, `e2e/*.spec.ts` — passcode screen (stored in localStorage), Bake-off screen, cloud reader client (`IngredientReader` over `/api/scan`, uses `resizePhoto`+`toBase64`), ingredient editor, diet settings, recipe list/detail, grow `ViewState`/`Action` in `testHook.ts` | S-00-1 AC2, S-00-2 AC1–3, S-00-3/4/5 UI |
| architect | root configs, CI, `vercel.json`, `api/_lib/{guard,handlers,http,validate}.ts` (done), reviews | S-00-1 |

## Gemini (cloud reader + recipe writer)
- Model: **`gemini-2.5-flash`** (free tier, image input), env `GEMINI_MODEL` overrides (e.g. `gemini-flash-latest`). *Unverified this session: Google's API is blocked here.* `thinkingBudget: 0` for speed, `responseMimeType: application/json` + `responseSchema`.
- **Scan prompt:** list only edible foods/drinks visible; generic English names; rough amount if visible; confidence 0–1; ignore people, non-food, brand text. Schema `{items: [{name ≤60, amount?, confidence 0..1}] ≤60}`. Temp 0.2.
- **Recipe prompt** (text only): use only the list + kept staples, ≤2 extra items each named in `missing`; obey diets and "never use"; skip `exclude` ids; 8 varied recipes. Schema `{recipes: [{title, summary, timeMinutes 1–300, difficulty, servings 1–12, ingredients[{name, quantity, optional}], steps[1–15], tags[], missing[≤2]}] 6–10}`. Temp 0.9.
- Pipeline: parse → schema-validate (retry once, then drop) → `checkRecipe` (fail = drop) → `matchRecipes` recomputes `missing`/group (AI's own `missing` is not trusted) → JSON. Unknown ingredient + any allergy ticked = drop.
- **Cost per call: $0** (free tier, no billing). Tokens ≈ scan 1.5k in / 0.3k out; recipes 0.6k in / 5k out.

## Quota guard (done: `api/_lib/guard.ts` + handlers, 19 unit tests)
Passcode header (constant-time compare; no `APP_PASSCODE` → 503, fail closed) · per-visitor limit per 10 min (passcode 10, scan 10, recipes 20; visitor = SHA-256 of IP, raw IP never kept) · daily cap per UTC day (scan 100, recipes 200; env `DAILY_CAP_SCAN`/`DAILY_CAP_RECIPES`). Counted before passcode so guessing is throttled; wrong passcodes don't spend the cap. **In-memory per Vercel instance** (no paid store): a recycled or parallel instance restarts its counts. Acceptable: no billing exists, so the worst case is Google's own quota error, shown as "today's limit is used up". `/api/recipes` rejects any unknown field, so no photo can ride along.

## On-device shortlist (sizes/licences from memory — **unverified, huggingface.co blocked here**)
| Model | Download (q4, est.) | Licence | Role |
|---|---|---|---|
| LFM2.5-VL-1.6B (ONNX) | ~1.2 GB | LFM Open License v1.0 (free under $10M revenue) | **default**, WebGPU |
| LFM2.5-VL-450M (ONNX) | ~0.45 GB | LFM Open License v1.0 | auto-fallback without WebGPU |
| SmolVLM-500M-Instruct | ~0.55 GB | Apache-2.0 | comparison in bake-off |
Florence-2 rejected: task-token captioner, not instruction-following, so it can't be asked for "a food list". Bake-off screen gets a small model picker (default first). Measured sizes/speeds go in `VISION_EVAL.md`.

## Photos
Browser resizes to ≤1600 px JPEG (`apps/web/src/lib/resizePhoto.ts`, EXIF rotation applied) before *either* reader. On-device: photo never leaves the phone. Cloud: base64 in `/api/scan`, used for one call, never stored or logged (`no-console` is an ESLint error).

## Test strategy
- Unit (Vitest, Node): core tables for every diet (must-pass/must-fail incl. gelatin, fish sauce, whey, soy sauce/gluten), matching groups, parser, scorer; ai over `fixtures/ai/` (good, malformed, unsafe); api guard/handlers (done).
- E2E (Playwright, phone 390×844 + desktop 1280×800): Vite dev server with `VITE_FAKE_AI=1` (fake on-device reader in the browser) and `LEMMECOOK_FAKE_AI=1` (real api handlers + fixture transport). Assert via `window.__lemmecook.getState()`. One spec per AC.
- CI: lint, typecheck, unit, build, e2e — no secrets, no live AI.

## Risks
1. **Vercel function packaging unverified** (api.vercel.com blocked). Workspace packages export `dist/` (built by `postinstall`, `tsc --noCheck`) for Node; a local compile-and-call of the handlers works. Check on first preview deploy.
2. Automated bake-off is **BLOCKED** here: no model downloads, no Gemini. The harness and scorer are built and tested; the owner's on-phone scores still work.
3. A 1.6B model may be slow on phones; WebGPU on iOS Safari needs iOS 26+. Fallback to 450M; speed is measured, not assumed.
4. `@huggingface/transformers` pulls `onnxruntime-node` + `sharp` on install. **Resolved 2026-12-03:** repo `.npmrc` `onnxruntime-node-install=skip` (documented opt-out of the optional CUDA download); ORT wasm served from our build (see DECISIONS).
5. TypeScript pinned to 6.0.x (typescript-eslint supports < 6.1).
