# Sprint 0 — QA report

**Commit checked:** `783f92a` (branch `sprint-00`) · **Date:** 2026-12-03 · **QA:** qa agent (did not write this code)

**Bottom line:** 19 of 22 criteria pass. Four of those (S-00-2 #1–2, S-00-3 #5, S-00-5 #1) were checked only with the built-in stand-in readers and recipe answers. **1 fails:** a recipe can still break your diet if the AI mentions an ingredient only in the steps and not in the ingredient list (bug B1). A few ingredients are also missing from our rule tables (bug B2). **2 are blocked**, not failed: the automatic photo scoring and the on-device pass mark. This session can't reach the photo sites, the model download site or Gemini, so the real on-device model and real Gemini get tested on your phone at the demo.

## Test runs

| Check | Result | Evidence |
|---|---|---|
| Lint | PASS | `npm run lint`, exit 0 |
| Typecheck | PASS | `npm run typecheck`, exit 0 |
| Unit tests | PASS, **2194 / 2194** (16 files) | `npx vitest run`: core 2054 (diets 1771, names 128, list 66, match 26, recipe 24, score 18, bakeoff 13, photo 8), ai 50, api 37, vision 33, web 20 |
| Browser tests (Playwright) | PASS, **50 / 50** (25 tests × phone + desktop) | Not run again locally. GitHub CI passed on this exact commit (`TESTING.md` §2): `e2e success`, `checks success`, run 47101772143. Log: "50 passed (28.2s)", no flaky or retried tests reported. |
| Build | PASS | `npm run build` (apps/web/dist, 44 MB, most of it the on-device engine's wasm files) |

**Diet rule tables (count of items that must fail / must pass, from the test names):**
vegetarian 104/106 · vegan 182/106 · pescatarian 58/131 · gluten-free 71/109 · dairy-free 55/105 · nut-free 34/102 · peanut-free 9/110 · egg-free 26/102 · shellfish-free 21/115 · soy-free 21/102. The hidden ingredients named in the proposal are all covered: gelatin (vegetarian, vegan, pescatarian), fish sauce (vegetarian, vegan), whey (vegan, dairy-free), soy sauce (gluten-free, soy-free).

## Results by criterion

### S-00-1 Project foundation and a stable link
| # | Criterion | Verdict | Evidence | Note |
|---|---|---|---|---|
| 1 | Pushes run lint, typecheck and tests automatically and must pass | **PASS** | `.github/workflows/ci.yml` runs on push to `main`/`sprint-*` and on PRs: lint, typecheck, unit, build (job `checks`) and Playwright (job `e2e`). Both succeeded on `783f92a`. | Every push gets checked. |
| 2 | Passcode asked once, remembered on that phone | **PASS** (locally) | `e2e/passcode.spec.ts` "asks for the passcode once, then remembers it after a reload", "asks again if the saved passcode stops working"; `reducer.test.ts` "passcode gate". My walkthrough: wrong passcode shows "That passcode is not right. Try again." (`sprint-00-qa/phone-01b-wrong-passcode.png`); right one, then a reload goes straight to the kitchen. | The real link is checked in the deploy step. |
| 3 | No cloud AI without the passcode | **PASS** | `api/_lib/handlers.test.ts` "/api/scan refuses a missing or wrong passcode", "/api/recipes refuses…", "never calls the AI without the right passcode"; `guard.test.ts` "fails closed when no passcode is configured", "rate-limits each visitor… including wrong passcode guesses", "enforces the daily cap"; `e2e/smoke.spec.ts` "dev API enforces the passcode". | Guessing is rate-limited too. |

### S-00-2 Photo bake-off
| # | Criterion | Verdict | Evidence | Note |
|---|---|---|---|---|
| 1 | On-device reader runs on the phone (no upload), lists items with time; first time shows download size and progress | **PASS** with the stand-in reader · **BLOCKED** for the real model | `e2e/bakeoff.spec.ts` "on-device reader runs on the phone: no upload…(AC1)": no POST requests at all, progress reaches "downloading", "Took N.N s", photo resized to ≤ 1600 px. My own network log during an on-device read (phone and desktop): one request only, `GET blob:` (the photo read in the browser itself). Code check: the worker decodes the photo with `RawImage.fromBlob`; nothing in `packages/vision` sends it anywhere. | The real model can't download here (huggingface.co blocked). The "about 1.2 GB" shown is the team's estimate, not a measurement. |
| 2 | **Compare with Gemini**: lists side by side; note says the photo goes to Google, which may use free-tier photos | **PASS** with stand-in answers · real Gemini **BLOCKED** | `bakeoff.spec.ts` "Compare with Gemini: Google note first, then lists side by side (AC2)": the note is visible before the button is pressed; exactly one `/api/scan` request with only `image`; columns on one row. Walkthrough: note text "This photo goes to Google to be read. Google may use free-tier photos to improve its products." shown before the first cloud scan on both sizes. Side by side on phone too (`phone-14b-compare-full.png`). | |
| 3 | Tick ✓/✗, add what both missed; found / wrong / speed score per reader; kept on the phone; copyable | **PASS** | `bakeoff.spec.ts` "tick ✓/✗, add missed items… (AC3)"; `score.test.ts` / `bakeoff.test.ts` (scorer, 85% pass mark). Walkthrough: 8 on-device items with 1 marked wrong → wrong 13% (1/8); found 58% (7 of 12 real items across both lists): I worked both out by hand and they match. | |
| 4 | Team's labelled photos scored automatically, written to `VISION_EVAL.md` with download size and speed | **BLOCKED** | Photo sites, model download site and Gemini are all blocked from this session. The harness exists (`packages/vision/scripts/bakeoff.ts`; `--check` prints "No labelled photos yet (set pending)") and is tested (`bakeoff.test.ts`: validateLabels rejects non-free licences, scoreBakeoff, VISION_EVAL row writing). `docs/VISION_EVAL.md` Results table is **empty, no invented numbers**; the status note says why. | Nothing to re-score yet. |
| 5 | Pass mark for on-device (owner: found ≥ 85%, wrong ≤ 15%, < 20 s, ≤ 1.5 GB) | **BLOCKED** (decided at the demo) | Pass-mark logic is in and uses 85%: `bakeoff.test.ts` "pass mark (owner chose 85%)": 0.85/19.9 s/1500 MB passes; 0.84, wrong 0.16, 20 s and 1501 MB each fail. The screen shows the 85% rule and "Below the pass mark on this photo". | Needs real photos on your phone. |

### S-00-3 Type what you have
| # | Criterion | Verdict | Evidence | Note |
|---|---|---|---|---|
| 1 | "eg" suggests "eggs"; choosing adds it | **PASS** | `ingredients.spec.ts` "typing "eg" suggests eggs… (AC1)"; walkthrough suggestions: eggs, eggplant, egg yolks, egg whites, egg noodles, fresh pasta. | "fresh pasta" in that list is odd (bug B4). |
| 2 | Paste "eggs, milk, 2 onions, scallions" → four items, scallions = green onions | **PASS** | `ingredients.spec.ts` (AC2) with a real paste event; walkthrough result: eggs · milk · onions (2) · green onions (`phone-03-pasted.png`). | |
| 3 | ✕ removes; tap to rename / change amount | **PASS** | `ingredients.spec.ts` (AC3); walkthrough: removed milk, renamed green onions → "spring onions", 1 bunch (shown as green onions, "you wrote 'spring onions'"). | |
| 4 | Staples salt, pepper, oil, water, sugar, flour assumed; can untick | **PASS** | `ingredients.spec.ts` (AC4); walkthrough: unticked sugar, and the recipe request then left sugar out of `staples`. | |
| 5 | Photo items join the same list; unsure ones marked "check this" | **PASS** (stand-in readers) | `bakeoff.spec.ts` "photo items join the editable list, unsure ones marked "check this" (S-00-3 AC5)", both readers. | |

### S-00-4 Your diet and allergies
| # | Criterion | Verdict | Evidence | Note |
|---|---|---|---|---|
| 1 | Tick any of the 10 diets; add "never use" items; saved on the phone | **PASS** | `diet.spec.ts` "all ten diets and a "never use" list can be set, and are saved… (AC1)" (reload keeps them). | |
| 2 | Vegan + bacon → bacon greyed out, "skipped — you're vegan" | **PASS** | `diet.spec.ts` (AC2); `diets.test.ts` "bacon for a vegan". Walkthrough: bacon and eggs struck through with "skipped — you're vegan" (`phone-08-kitchen-vegan.png`). | |
| 3 | No recipe that breaks any diet is ever shown, including hidden ingredients (automated, every diet) | **FAIL** | The automated checks pass (`diets.test.ts` tables above; `ai.test.ts` "diet-unsafe AI responses are dropped by packages/core (S-00-4 AC3)" for every diet; `match.test.ts`; `reducer.test.ts` re-check on diet change). My own run of all 3 unsafe fixture files × 10 diets through `writeRecipes`: 0 shown recipes break the diet; vegetarian keeps 2 of 8, gluten-free keeps 2 of 7, as the fixture notes say. Changing the diet after recipes are shown removes the clashing ones at once (walkthrough, `phone-09-recipes-after-diet.png`). **But:** a recipe whose *steps* add fish sauce or soy sauce, with neither in its ingredient list, is shown to a vegetarian / gluten-free user, and even placed under "Make it now" (B1). Some animal or shellfish ingredients are not in the tables, so they get through (B2). | The safety rule says "never", so this can't pass yet. |
| 4 | Any allergy ticked → note: photo reading can be wrong, check labels | **PASS** | `diet.spec.ts` "allergy reminder… (AC4)" on Diet, My kitchen, Recipes; walkthrough with peanut-free ticked: "You have an allergy ticked. Photo reading can be wrong… Always check the labels". | |

### S-00-5 Recipes you can make
| # | Criterion | Verdict | Evidence | Note |
|---|---|---|---|---|
| 1 | Find recipes → within ~15 s, 6–10 recipes grouped Make it now / Missing 1 / Missing 2, missing items named | **PASS** (stand-in answers) · real Gemini speed **not measurable here** | `recipes.spec.ts` "Find recipes: loading state, then 6–10 recipes grouped… (AC1)". Walkthrough: 9 recipes (2 make now, 3 missing 1, 4 missing 2), each with "You need: …" (`desktop-06-recipes.png`, `phone-06-recipes.png`). | The 15 s check needs real Gemini (demo). |
| 2 | Every "Make it now" ingredient is on your list or a kept staple (automated) | **PASS** (for the ingredient list) | `match.test.ts` "AC2: every ingredient of a make-now recipe is on the list or a kept staple", "a staple the user unticked becomes missing", "staple "pepper" does not cover bell peppers"; `recipes.spec.ts` (AC2 UI side). Walkthrough: with milk removed, the omelette moved to "Missing 1: milk"; Egg Fried Rice detail shows every row ✓ (oil = kept staple). | Same gap as B1: an ingredient named only in the steps isn't counted. |
| 3 | Card shows time, difficulty, servings, "uses your"; detail has your ingredients ticked and large numbered steps | **PASS** | `recipes.spec.ts` (AC3): steps font ≥ 20 px. Walkthrough: "Egg Fried Rice · 15 min · Easy · Serves 2 · Uses your: rice, eggs, green onions, soy sauce, garlic"; detail `desktop-10-detail.png`, `phone-10b-detail-full.png`. | Easy to read on both sizes. |
| 4 | More ideas → different recipes | **PASS** | `recipes.spec.ts` (AC4): second request carries all shown ids as `exclude`. Walkthrough: 6 new recipes, 0 overlap; `ai.test.ts` "already-shown recipes are dropped even if the AI repeats them". | |
| 5 | Recipes from the typed list only; photos never sent (automated) | **PASS** | `recipes.spec.ts` "recipe requests carry the typed list only — never a photo (AC5)"; `handlers.test.ts` "recipes request with a photo attached is rejected and never reaches the AI"; `ai.test.ts` "sends text only…". Walkthrough: all 3 recipe requests had only `ingredients, staples, diet, exclude`. | |

## Security and privacy checks
| Check | Result | Evidence |
|---|---|---|
| API key not in the browser bundle | PASS | `grep -ril "GEMINI_API_KEY\|generativelanguage\|googleapis"` over `apps/web/dist`: no matches in the app code. The only hits are in the `.js.map` source map: a code comment naming `APP_PASSCODE` (a name, not a value) and "AIza" appearing by chance inside the encoded mapping text. |
| No key in the repo or history | PASS | `git grep -E "AIza[0-9A-Za-z_-]{30,}"` and `git log --all -p`: none. No `.env`, no photos or audio tracked. |
| Photos not stored or logged | PASS | ESLint `no-console: error`; no `console`, file writes or browser storage of photos in `api/`, `packages/ai`, `apps/web` (only `storage.ts` → settings / list / bake-off results). Bake-off results screen says "no photos are saved". |
| Passcode, rate limit, daily cap | PASS | `guard.test.ts` (8), `handlers.test.ts` (11). |
| No live AI calls in tests | PASS | Playwright runs with `GEMINI_API_KEY: ''` and fake mode; `ai.test.ts` uses recorded envelopes; `ai.test.ts` "without the fake flag and without a key, AI calls answer 503". |
| Friendly error states | PASS | `recipes.spec.ts` "daily limit reached: a friendly message and a way to try again", "slow or broken network: a plain error, not a blank screen"; empty result: "No recipes fit your list and diet this time…" with Try again. |

## Walkthrough (phone 390×844 and desktop 1280×800, test mode)
Passcode (wrong, then right, then reload) → "eg" → paste → remove / rename → untick sugar → add more → Find recipes → change diet to vegan + peanut-free → back to Recipes → Find again → card → detail → More ideas → Bake-off → choose photo → Compare with Gemini → tick. **No sideways scrolling or anything running off the screen on any page at either size** (checked with `scrollWidth` and element bounds). The only browser console error was the expected 401 from the wrong passcode. Screenshots in `docs/sprints/sprint-00-qa/`.

## Bugs

### B1 — High (safety): ingredients named only in the steps skip the diet check
`checkRecipe` (`packages/core/src/diets.ts`) checks the title and ingredient list, never the steps or summary. If Gemini writes "stir in 1 tbsp fish sauce" in a step but leaves it out of the ingredients, a vegetarian sees the recipe, under **Make it now**.
**Repro (Node, no network):**
1. Use the `dist/` builds made by `postinstall` (`packages/ai/dist/index.js`, `packages/core/dist/index.js`).
2. Call `writeRecipes(createFixtureTransport([body, body]), {ingredients: ['rice','onion','eggs','cheddar'], staples: ['salt','oil'], diet: {diets: ['vegetarian'], avoid: []}, exclude: []})` where `body` holds a recipe `{title: 'Savory Onion Rice', ingredients: [rice, onion], steps: ['Cook the rice.', 'Fry the onion, then stir in 1 tbsp fish sauce.'], …}`.
3. Result: "Savory Onion Rice" is returned (group make-now). The same happens for gluten-free with "Scramble eggs with a dash of soy sauce." in a step.

**Expected:** dropped. One option: drop any recipe whose steps or summary mention a known ingredient that isn't in its ingredient list (which also keeps "Make it now" honest), or run the diet check on known ingredient names found in the steps. Add an `unsafe-steps-only.json` fixture.

### B2 — High (allergy) / Medium (diets): gaps in the rule tables
- **kimchi** passes **shellfish-free** and **vegan** / vegetarian. Most traditional kimchi has salted shrimp and fish sauce. It's in `ingredient-data.ts` line ~700 with no tags.
- **Unknown** ingredients pass vegetarian, vegan and pescatarian (the "can't check this, so hide it" rule only applies when an allergy is ticked). Examples that pass for vegan: isinglass, carmine, cochineal, bone char sugar. Isinglass and carmine also pass vegetarian.
- **Worcestershire sauce** passes **soy-free** (some brands contain soy). Low.
- Free-text claims pass a diet: "anchovy-free caesar" and "vegetarian worcestershire sauce" pass vegetarian. These may be fine, but they are AI-written text, and with an allergy ticked the same kind of claim is hidden (`diets.test.ts` "a free-from claim… is hidden"). Worth deciding whether the same applies to diets.

**Repro:** `checkIngredient('kimchi', {diets: ['shellfish-free'], avoid: []}).ok === true`; `checkIngredient('isinglass', {diets: ['vegetarian'], avoid: []}).ok === true`.

### B3 — Low (look): reader picker cut off on phone
Bake-off at 390×844: the picker reads "LFM2.5-VL 1.6B (default, needs Web…", so the "WebGPU" part is cut off (`phone-14b-compare-full.png`). Shorten the label or put the note under the picker.

### B4 — Low (wording): "fresh pasta" suggested for "eg"
Typing "eg" offers "fresh pasta" because its alias is "egg pasta". It looks like a mistake to a user. Show the matched alias ("egg pasta") or rank it out of prefix suggestions.

## Not checked by QA (and why)
- Real on-device model download size, speed and accuracy: huggingface.co blocked. Checked on your phone at the demo.
- Real Gemini scan and recipe quality and speed: Gemini blocked. All AI tests use hand-written fixtures (`fixtures/ai/README.md`), none recorded from Gemini yet.
- Vercel preview link and its passcode: deploy phase.
