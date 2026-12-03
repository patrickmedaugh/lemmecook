# Sprint 0 — QA report

> **Final: Round 3 (commit `c88f377`) is at the bottom.** **20 pass, 0 fail, 2 blocked** (the photo-scoring items, which need your phone). Every bug from rounds 1–2 is fixed. Two things to know:
> - **Safety vs. variety.** The checks now hide a recipe if a step says just "the milk" or "the pasta". With our test data, a vegan sees **0** recipes, gluten-free **2**, dairy-free **3**, so fewer than the 6 the story promises. Each of those hidden recipes really did contain eggs, dairy or wheat, so this is mostly how the test data was written. Watch for it with real Gemini at the demo.
> - **Unusual names in steps.** Three foods we don't know yet (furikake, boquerones, dukkah) still get through when they appear only in the steps (B8).

## Round 1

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

---

## Round 2 — after fixes `717f6d0` (B1, B2, B4) and `d69687a` (B3)

**Commit checked:** `d69687a` · **Date:** 2026-12-03

### Test runs
| Check | Result | Evidence |
|---|---|---|
| Lint / typecheck | PASS | both exit 0 |
| Unit tests | PASS, **2294 / 2294** (was 2194) | core 2152 (diets 1863, names 130, match 30…), ai 52, api 37, vision 33, web 20 |
| Playwright | PASS, **52 / 52** | Not re-run locally. CI passed on this exact commit: `checks success`, `e2e success`, run 47104462578, log "52 passed (39.4s)", no flaky tests. |

**Diet tables (must fail / must pass), round 2:** vegetarian 117/106 · vegan 197/108 · pescatarian 69/131 · gluten-free 71/109 · dairy-free 55/105 · nut-free 34/102 · peanut-free 9/110 · egg-free 27/102 · shellfish-free 22/115 · soy-free 22/102.

### Re-checking the round 1 bugs
| Bug | Status | Evidence |
|---|---|---|
| B1 steps / summary not checked | **Mostly fixed. Still open for hyphens and "whole milk" (B5, B6)** | My round 1 repro: "Savory Onion Rice" (fish sauce in a step) is now dropped for vegetarian, and "Quick Egg Rice" (soy sauce in a step) for gluten-free. 43 new hand-written cases: capitals ("Fish Sauce", "FISH SAUCE!"), plurals ("shrimps", "Chicken Breasts", "lardons"), punctuation (quotes, "(1 tbsp)", "beef/chicken stock", "pancetta (or bacon)", a line break, double space, non-breaking hyphen), "nam pla", "Parmigiano-Reggiano", summary-only fish sauce, "bacon fat", gelatine, cream, ghee, egg wash, almonds, peanuts, prawns, oyster sauce, tamari, tofu, honey. **All dropped.** Listed "vegetable stock" with a step saying "chicken stock" or "beef stock" is dropped; with "the stock" it is shown (correct). Normal recipes still show (pasta with garlic and tomatoes, coconut rice, "Fry the egg sunny side up" for vegetarian, nutmeg for nut-free). A step that adds something not on the list now counts as missing (nutmeg → "Missing 1"). |
| B2 rule-table gaps | **Fixed** | kimchi is now rejected for shellfish-free and vegan; isinglass, carmine and bone char sugar are rejected; Worcestershire is rejected for soy-free; "anchovy-free caesar" is rejected for vegetarian; an unknown item is rejected for vegetarian. My 30+30+… probe list: **0 leaks** across 10 diets (was 6). All 4 unsafe fixture files × 10 diets through `writeRecipes`: 0 shown recipes break the diet (new `unsafe-steps-only.json`: vegetarian keeps 3 of 7, vegan 1 of 7). |
| B3 picker cut off | **Fixed** | Options are now "LFM2.5-VL 1.6B · 1.2 GB" and similar. The selected text fits (scrollWidth = clientWidth, 320 px on the phone), and "Default, needs WebGPU" is on its own line (`sprint-00-qa/phone-r2-bakeoff.png`). New e2e test measures this. |
| B4 "fresh pasta" for "eg" | **Fixed** | "eg" now suggests eggs, eggplant, egg yolks, egg whites, egg noodles, duck eggs. |

### New bugs (round 2)
**B5 — High (safety): a normal hyphen hides a food in the steps.** The steps check doesn't split on "-" (the non-breaking hyphen is handled; the plain keyboard one isn't). Each of these is **shown**, and grouped as "Make it now":
- peanut-free: "Top with **peanut-butter** sauce."
- nut-free: "Top with **pine-nuts**."
- shellfish-free: "Add **shrimp-paste**."
- vegetarian: "Splash in **fish-sauce**." / "Add **chicken-stock**."
- gluten-free: "Add **soy-sauce**."

Repro: `checkRecipe({id:'x', title:'X dish', timeMinutes:10, difficulty:'easy', servings:2, ingredients:[{name:'rice'},{name:'onion'}], steps:['Cook.','Top with peanut-butter sauce.'], tags:[]}, {diets:['peanut-free'], avoid:[]}).ok === true`. Expected false. Suggest treating "-" as a space in step text (and in ingredient names: worth one check), and adding these to `unsafe-steps-only.json`.

**B6 — High (dairy allergy): a step names a dairy milk, but a non-dairy milk on the list "covers" it.** With "coconut milk" (or oat milk) on the recipe's ingredient list, the steps "Add **whole milk**." and "Add a splash of **cow's milk**." pass dairy-free. Repro: the same call with `ingredients:[{name:'rice'},{name:'coconut milk'}]`, `steps:['Cook.','Add whole milk.']`, `diets:['dairy-free']` gives `ok === true`.
- *Your question (should "add the milk" pass when coconut milk is listed?):* **Yes, I think so.** "The milk" and a bare "milk" read as the listed coconut milk, and the developers' rule (a step can refer back to a listed item) is sensible. But a step that names a **specific different kind** ("whole milk", "cow's milk", "dairy milk", "skim milk") isn't a reference back, so it should be checked on its own and dropped.

**B7 — Medium: foods the tables don't know are ignored in steps.** "Thicken with a **roux**" (flour and butter) passes gluten-free and is "Make it now". Unknown words in the ingredient list are hidden for any diet, but the same word in a step is skipped. That is probably right in general (steps are full of ordinary words), but "roux" and similar cooking bases (béchamel is already known) should go in the tables. Also low: "fishsauce" written as one word passes (an AI typo, unlikely).

**Over-blocking (fine, noted):** "Do not add fish sauce; this is vegetarian." is dropped for vegetarian. That's on the safe side.

**Observation (not a bug):** in test mode, **More ideas** for a vegetarian shows 4 recipes. The stand-in answer `fake-2.json` has 3 recipes with chicken, Parmesan or beef stock, and they are rightly dropped. Find recipes still shows 6. Real Gemini is told the diet, so this mainly affects the test data. Worth watching at the demo.

### Walkthrough (phone 390×844, desktop 1280×800)
- Bake-off picker reads in full at both sizes.
- Diet labels now come from core ("Nut-free (tree nuts)").
- A vegetarian search on the usual e2e list shows 6 recipes: omelette, egg fried rice and garlic butter pasta under Make it now, plus creamy tomato pasta, mac and cheese and shakshuka (`sprint-00-qa/phone-r2-veg-recipes.png`). More ideas shows 4 different ones.
- Recipe detail fits with no sideways scroll. No page errors.

### Revised verdicts (round 2)
| Story | #1 | #2 | #3 | #4 | #5 |
|---|---|---|---|---|---|
| S-00-1 | PASS | PASS (locally; the real link is checked at deploy) | PASS | — | — |
| S-00-2 | PASS (stand-in reader); real model BLOCKED | PASS (stand-in answers); real Gemini BLOCKED | PASS | **BLOCKED** | **BLOCKED** |
| S-00-3 | PASS | PASS | PASS | PASS | PASS (stand-in readers) |
| S-00-4 | PASS | PASS | **FAIL** (B5, B6) | PASS | — |
| S-00-5 | PASS (stand-in answers) | PASS for the ingredient list; B5/B6 recipes also land wrongly in "Make it now" | PASS | PASS | PASS |

**Total: 19 PASS, 1 FAIL (S-00-4 #3), 2 BLOCKED.** S-00-4 #3 can pass once B5 and B6 are fixed and covered by fixture tests. B7 should be fixed too, but on its own I wouldn't hold the sprint for it.

---

## Round 3 (final) — after fix `c88f377`

**Commit checked:** `c88f377` · **Date:** 2026-12-03

### Test runs
| Check | Result | Evidence |
|---|---|---|
| Lint / typecheck | PASS | both exit 0 |
| Unit tests | PASS, **2390 / 2390** (was 2294) | core 2247 (diets 1938, new diet-sweep 20, names 130, match 30…), ai 53, api 37, vision 33, web 20 |
| Playwright | PASS, **52 / 52** | Not re-run locally. CI passed on this exact commit: `checks success`, `e2e success`, run 47107389392, log "52 passed (41.8s)", no flaky tests. |

**Diet tables (must fail / must pass):** unchanged from round 2. vegetarian 117/106 · vegan 197/108 · pescatarian 69/131 · gluten-free 71/109 · dairy-free 55/105 · nut-free 34/102 · peanut-free 9/110 · egg-free 27/102 · shellfish-free 22/115 · soy-free 22/102. On top of these, the new `diet-sweep.test.ts` runs 20 sweeps of foods across diets.

### Probes re-run
| Probe | Result |
|---|---|
| Rule-table list (`diet.mjs`, 204 foods that must be hidden across 10 diets) | **0 leaks** |
| Round 1–2 step cases (`steps.mjs`, `steps2.mjs`, `steps3.mjs`, 80+ cases) | **0 leaks.** **B5 fixed**: "peanut-butter", "pine-nuts", "shrimp-paste", "fish-sauce", "chicken-stock" and "soy-sauce" are all hidden. **B6 fixed**: "whole milk" and "cow's milk" with coconut milk listed are hidden. **B7 fixed**: "roux" is hidden for gluten-free, and so is "fishsauce" written as one word. |
| Unsafe fixtures × 10 diets through `writeRecipes` (`unsafe.mjs`, 4 files) | **0** shown recipes break the diet |
| Architect's probes (`probe.ts`–`probe4.ts`, ~130 cases via `npx tsx`) | **0 leaks.** Every diet-breaking case is hidden. |
| My new round 3 cases (`r3.mjs`, 31 cases) | 28 as expected. Hidden as they should be: zero-width space and full-width letters in "fish sauce", guanciale, jamón, nduja, katsuobushi, bonito flakes, XO sauce, dried shrimp, Maggi, gochujang, Vegemite, seitan, malt vinegar, Kerrygold, Grana Padano, hollandaise, ghee, optional honey, "Pork Fried Rice" title, "chicken adobo" in the summary. Normal recipes still show: rice and onion for vegetarian; beans for vegan; pan-fried chicken for gluten-free; pasta with olive oil for dairy-free and vegan; oats in oat milk for dairy-free. **3 got through**, listed as B8 below. |

### What the stricter checks cost (over-blocking)
This is the trade-off the developers flagged. The checks now read each food a step names on its own, so a step that just says "the milk" doesn't get credit for a listed coconut milk. These are hidden even though they are safe:
- listed **gluten-free pasta** + step "Boil the pasta" (gluten-free)
- listed **vegetable stock** + "Pour in the stock" (vegetarian)
- **vegetable broth** + "the broth" (vegetarian)
- **coconut milk** + "Add the milk" (dairy-free)
- **plant milk** (dairy-free)
- kitchen words: "milk pan", "butter dish", "egg cups", "nut milk bag"
- "Do not add fish sauce" (vegetarian)

None of these is unsafe; they only cost choices. Prompt v2 (`packages/ai/src/prompts.ts`) tells Gemini to always write the full listed name ("gluten-free pasta", "coconut milk", "vegetable stock"). Whether Gemini obeys can only be seen with real calls (demo).

### Recipe counts in the walkthrough (test data, usual e2e list: eggs, rice, green onions, soy sauce, garlic, chicken, tomatoes, onion, cheese, pasta, butter, milk)
| Diet | Find recipes | More ideas | 6–10? |
|---|---|---|---|
| none | 9 | 9 | yes |
| vegetarian | 6 | 7 | yes |
| vegan | **0** ("No recipes fit your list and diet this time…", Try again) | — | **no** |
| gluten-free | **2** | 4 | **no** |
| dairy-free | **3** | 4 | **no** |

Same at phone 390×844 and desktop 1280×800; no page errors (`sprint-00-qa/phone-r3-vegan-recipes.png`, `desktop-r3-vegetarian-recipes.png`).

**Is it the test data or a real risk?** I listed the reason for every hidden recipe (`why.mjs`). **Every one is correct**: each hidden recipe has eggs, butter, cheese, milk, cream, chicken, pasta, flour or soy sauce **in its own ingredient list**, not just in a step. The two stand-in answer files were written for a list full of eggs, dairy and wheat, so they have almost no vegan, gluten-free or dairy-free dishes. **Mostly a test-data issue.** The real risk is the over-blocking above: if Gemini writes "the pasta" or "the milk" despite the new prompt, vegan, gluten-free and dairy-free users could see fewer than 6 recipes. **Medium product risk, to watch at the demo.** If it happens, a follow-up could ask Gemini once more when fewer than 6 survive, or allow "the X" only when the listed X itself passes the diet.
*Suggested test-data fix (not a product bug):* add vegan, gluten-free and dairy-free recipes to `fake-1.json` / `fake-2.json` so a test can check 6+ for those diets too.

### Bugs still open
**B8 — Medium (High for nut allergy): foods the tables don't know are still skipped when named only in the steps.** For example "Sprinkle **furikake**." (usually has fish flakes) and "Add **boquerones**." (anchovies) are shown to a vegetarian, and "Finish with **dukkah**." (usually hazelnuts) is shown to nut-free, each as "Make it now". Repro: `checkRecipe({id:'x', title:'Quick dish', timeMinutes:10, difficulty:'easy', servings:2, ingredients:[{name:'rice'}], steps:['Finish with dukkah.'], tags:[]}, {diets:['nut-free'], avoid:[]}).ok === true`. This is the same kind of gap as round 1's B2: a missing table entry, not a hole in the logic. To get through, the AI has to break two rules at once: leave the food off the ingredient list (prompt v2 forbids this), and use a name our tables don't know. (An unknown name *in the ingredient list* is hidden for every diet.) Fix: add furikake, boquerones, dukkah. Longer term, test the sweep against a bigger list of world condiments.

**Test-data gap (Low):** the stand-in answers give vegan, gluten-free and dairy-free users fewer than 6 recipes (above).

### Final verdicts
| Story | Criterion | Final verdict | Plain-language note |
|---|---|---|---|
| S-00-1 | 1 Checks run on every push | **PASS** | CI green on `c88f377`. |
| S-00-1 | 2 Passcode once, remembered | **PASS** (locally) | Real link is checked at deploy. |
| S-00-1 | 3 No cloud AI without passcode | **PASS** | |
| S-00-2 | 1 On-device read, no upload, time, download note | **PASS** (stand-in reader) | Real model: on your phone at the demo. |
| S-00-2 | 2 Compare with Gemini + Google note | **PASS** (stand-in answers) | Real Gemini: at the demo. |
| S-00-2 | 3 Tick, score, keep, copy | **PASS** | |
| S-00-2 | 4 Automatic scores in VISION_EVAL.md | **BLOCKED** | This session can't reach photo sites, model downloads or Gemini; no numbers invented. |
| S-00-2 | 5 On-device pass mark (85%) | **BLOCKED** | Decided from your phone results at the demo. |
| S-00-3 | 1–4 Typing, pasting, editing, staples | **PASS** | |
| S-00-3 | 5 Photo items join the list | **PASS** (stand-in readers) | |
| S-00-4 | 1 Ten diets + never-use, saved | **PASS** | |
| S-00-4 | 2 Bacon greyed out for vegan | **PASS** | |
| S-00-4 | 3 Nothing that breaks a diet is shown | **PASS, with one known gap (B8)** | 0 leaks in about 450 hand-made and table cases, every diet, including the named hidden ingredients. The only leaks are 3 food names our tables don't know yet, named only in the steps. |
| S-00-4 | 4 Allergy label reminder | **PASS** | |
| S-00-5 | 1 6–10 recipes in three groups within ~15 s | **PASS** (stand-in answers, no diet and vegetarian) | Vegan 0, gluten-free 2, dairy-free 3 with our test data (see above); real Gemini speed and counts at the demo. |
| S-00-5 | 2 "Make it now" really is make-now | **PASS** | Foods named only in steps now count as missing (nutmeg → "Missing 1"). |
| S-00-5 | 3 Card and detail | **PASS** | |
| S-00-5 | 4 More ideas | **PASS** | |
| S-00-5 | 5 Typed list only, never photos | **PASS** | |

**Total: 20 PASS, 0 FAIL, 2 BLOCKED.** No story is carried over for a failure. The blocked bake-off items are not failures; they are finished on your phone at the demo. **Passed QA:** S-00-1, S-00-3, S-00-4, S-00-5 (S-00-4 with gap B8 noted). S-00-2's on-phone parts passed; its automatic scoring and pass mark wait for the demo.

---

## After round 3: B8 re-check (commit `e8072fc`)

- **B8: fixed for the reported names.** furikake and boquerones are now hidden for vegetarian, and dukkah for nut-free. My other `r3.mjs` cases still behave the same. Unit tests: **2479 / 2479** pass locally. CI on `e8072fc` was still running when this note was written.
- **New names I tried (16, used only in a step, rice as the only ingredient): 7 are still shown:**

| Diet | Step | What the food is |
|---|---|---|
| vegetarian | "Top with **ikura**" | salmon roe |
| vegetarian | "Crumble over some **chicharrón**" | pork |
| vegetarian | "Season with **trassi**" | shrimp paste |
| vegetarian | "Stir in **bagoong**" | shrimp paste |
| shellfish-free | "Stir in **bagoong**" | shrimp paste |
| peanut-free | "Dress with **gado-gado sauce**" | peanut sauce |
| egg-free | "Fold in **zabaglione**" | egg yolks |
| soy-free | "Add **doubanjiang**" | fermented bean paste |

  (Bagoong counts once: it got through two diets.) Correctly hidden: colatura, garum, romesco, croutons, belacan, labneh. Gremolata shown for nut-free is correct. Injera for gluten-free is debatable; it is sometimes made with wheat.
- **Does S-00-4 #3 stand as PASS on a strict reading? No.** Adding names one by one closes the cases we test, not the gap itself. About half of a fresh handful of world foods still get through, and three of them hit allergies: peanut, shellfish, egg. **Strict verdict: FAIL → S-00-4 "not done — carried over"**, unless the owner accepts the risk below.
- **What's still not covered, in plain words:** a food named **only in the steps** is checked **only if our tables know that name**. If Gemini leaves a food off the ingredient list (the prompt forbids it) **and** calls it something our tables don't know, the recipe can still be shown. Unknown names **in the ingredient list** are always hidden. So the risk sits in a double AI mistake, but it is real and can't be closed by adding names alone.
- **Ways to close it (for the developers or architect):**
  - For allergy and diet users, hide a recipe whose steps name a likely food that is neither on its ingredient list nor known to us. That needs a list of ordinary cooking words (stir, pan, golden…) so normal steps aren't over-blocked.
  - Or ask Gemini to re-list every food the steps use, then check that list.
