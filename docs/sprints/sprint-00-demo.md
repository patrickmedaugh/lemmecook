# Sprint 0 demo — Photo bake-off, then recipes

> **Blocked on you: there is no link to try yet.** Vercel (the host) isn't connected to the lemmecook repo, so no version of the app has been published on any commit. Everything else is ready. About 5 minutes, free, no credit card anywhere:
> 1. **Free Gemini key:** go to https://aistudio.google.com → sign in with a Google account → **Get API key → Create API key**. Copy it. Don't paste it anywhere in GitHub. Don't turn on billing.
> 2. **Vercel:** in Vercel's GitHub app settings, add the **lemmecook** repo (same as you did for Tonnetz). Then **Add New… → Project → lemmecook → Import → Deploy**.
> 3. In the Vercel project: **Settings → Environment Variables**, add `GEMINI_API_KEY` = the key from step 1, and `APP_PASSCODE` = any word you'll type to use the app. Tick all environments → Save.
> 4. **Settings → Deployment Protection → Vercel Authentication off**, so the link opens on your phone without a Vercel login.
> 5. Comment **"setup done"** on this PR.
>
> After that, Vercel posts a preview link on this PR. If it doesn't appear within a few minutes: in Vercel open the project → **Deployments** → on the latest `sprint-00` one, **⋯ → Redeploy**. The team's next run checks that the link works, then waits for your review.

**▶ Try it:** link appears on this PR after the setup above (best on your phone, in front of your fridge) · Passcode: the word you set as `APP_PASSCODE` in Vercel

## What's new
- **Passcode, asked once.** The phone remembers it. Without it, nobody can use the AI (keeps the free quota yours).
- **Type what you have.** Autocomplete, paste a whole list, fix names and amounts, untick pantry staples you don't have.
- **Your diet and allergies.** 10 diets plus your own "never use" list, saved on your phone. Our own code checks every recipe before you see it.
- **Recipes you can make.** Grouped as *Make it now*, *Missing 1 item*, *Missing 2 items*, with large, easy-to-read steps, and **More ideas** for a new batch.
- **Photo bake-off.** Photograph your fridge, read it on your phone (private) and with Gemini, tick what each got right, and see a score for each.

### Where each story stands
You accept or reject stories; the team only reports what QA (our independent tester) found.

| Story | QA status | In plain words |
|---|---|---|
| S-00-1 Foundation and a stable link | **Passed QA** · link pending your setup | Passcode asked once and remembered. Every change the team pushes is checked automatically. |
| S-00-2 Photo bake-off | **Screen passed QA** (with stand-in readers) · **automatic scoring blocked** | See below. |
| S-00-3 Type what you have | **Passed QA** | |
| S-00-4 Your diet and allergies | **Not done — carried over** | See below. |
| S-00-5 Recipes you can make | **Passed QA** (with test answers) | See below. |

**S-00-2, photo bake-off.** The screen works and passed QA using stand-in readers (fake readers that give fixed answers). The real on-device model and real Gemini can only be tried on your phone: the team's computer is blocked from downloading AI models and from reaching Google. The **automatic scoring on a set of labelled photos is not done**: the team couldn't download free-to-use test photos or the models, and **no numbers were invented**. Your own results from the phone are what decide it. Pass mark (your choice): finds **at least 85%** of items. The first on-device run downloads the model once: **about 1.2 GB** on newer phones (with WebGPU), or a smaller **about 0.45 GB** model on others. **Use Wi-Fi.** These sizes are the team's estimate; the screen shows the real size on first run.

**S-00-4, diet and allergies — why it's not done.** Our safety check catches every ingredient on a recipe's list, and every food name it knows (several hundred, including hidden ones like fish sauce, gelatin and whey, and common brands) anywhere in the recipe text. QA found gaps over three rounds and the team fixed them all. But a **rare food name our tables don't know**, mentioned **only in the cooking steps** and not in the ingredient list, can still get through. QA's examples: bagoong (shrimp paste), ikura (salmon roe), zabaglione (egg yolks), doubanjiang (soy bean paste). Gemini is told never to do this, and an unknown name **on the ingredient list** is always hidden. But "never shown" isn't guaranteed yet, so we're not calling it done.
*Proposed fix for Sprint 1:* hide any recipe whose steps name a likely food that isn't on its list, and/or ask Gemini to re-list every food it uses and check that list too.
*Until then:* **if you have a serious allergy, read each recipe's steps too.** The app already shows the check-labels reminder whenever an allergy is ticked.

**S-00-5, recipes — two things to watch with real Gemini.**
- The check is strict on purpose. If Gemini writes "the milk" instead of "coconut milk", the recipe is hidden from dairy-free (the safe direction). With our test data, vegan, gluten-free and dairy-free searches showed **fewer than 6 recipes**, mostly because those test recipes weren't written for those diets. Please note how many you get.
- "Results within about 15 seconds" can only be timed with real Gemini, so that's on your phone too.

## Try this (≈2 minutes, once the link exists)
- [ ] **S-00-1:** open the link on your phone and enter your passcode. Close the tab and reopen: it shouldn't ask again.
- [ ] **S-00-3:** on *My kitchen*, type "eg": "eggs" is suggested. Then paste `eggs, milk, 2 onions, scallions`: four items appear, scallions shown as **green onions**. Tap ✕ to remove one; tap a name to rename it.
- [ ] **S-00-4:** on *Diet*, tick **vegetarian**. (Optional: tick vegan with bacon on your list: bacon is greyed out, "skipped — you're vegan".)
- [ ] **S-00-5:** tap **Find recipes**. Within about 15 s you should see 6–10 recipes in three groups, with missing items named. Open one: your ingredients are ticked and the steps are large and numbered. Back, then **More ideas**: different recipes.
- [ ] **S-00-2 (bake-off, a few minutes more, on Wi-Fi):** open *Bake-off* → **Take a photo** of your fridge. It's read on the phone straight away (the first time, it downloads the model and shows progress and how long it took) → **Compare with Gemini** (a note first says this photo goes to Google). Tick ✓/✗ for each item, add anything both missed, then **Copy results** and paste them in a comment on this PR. Ideally do 2–3 photos: fridge, pantry, counter.

## Screenshots
From QA's run with test answers (phone size).

| Recipes | Recipe detail | Bake-off side by side |
|---|---|---|
| ![Recipes grouped as Make it now, Missing 1, Missing 2](https://github.com/patrickmedaugh/lemmecook/blob/sprint-00/docs/sprints/sprint-00-qa/phone-06-recipes.png?raw=true) | ![Recipe detail with ticked ingredients and large steps](https://github.com/patrickmedaugh/lemmecook/blob/sprint-00/docs/sprints/sprint-00-qa/phone-10b-detail-full.png?raw=true) | ![On-device and Gemini lists side by side](https://github.com/patrickmedaugh/lemmecook/blob/sprint-00/docs/sprints/sprint-00-qa/phone-14b-compare-full.png?raw=true) |

More in [`docs/sprints/sprint-00-qa/`](https://github.com/patrickmedaugh/lemmecook/tree/sprint-00/docs/sprints/sprint-00-qa).

## What QA checked
- **2,479 automated checks** on the food logic, all passing. That includes every diet against tables of ingredients that must be allowed / must be hidden: vegetarian 127/106, vegan 207/108, pescatarian 73/131, gluten-free 75/109, dairy-free 55/105, nut-free 38/102, peanut-free 9/110, egg-free 27/102, shellfish-free 22/115, soy-free 26/102.
- **52 browser checks**, each run at phone and desktop size, all passing.
- Privacy: the API key isn't in the app or the repo; photos aren't saved or logged; recipe requests carry only your typed list, never a photo.
- Full report: `docs/sprints/sprint-00-qa.md`.

## What it cost
- **$0.** Everything is on free tiers; there's no billing anywhere (Vercel free, Gemini free tier, no card).
- The team made **no live AI calls** this sprint (Google was unreachable from the team's computer; tests use recorded test answers).
- A typical demo session uses about 1 Gemini call per bake-off photo plus 1 per **Find recipes** / **More ideas** tap, so roughly 5–10 calls. The app caps usage at 100 photo reads and 200 recipe requests a day, well inside the free quota. The on-device reader uses no Gemini calls at all.

## Didn't make it
- **S-00-4 (diet and allergies): carried over**, for the reason above. It goes back to the top of the backlog.
- **S-00-2 automatic photo scoring:** blocked (no test photos or models reachable). Your on-phone results stand in for it this sprint.

## Questions for you
1. **The S-00-4 carry-over.** — **Recommended: A.** Options: A) Sprint 1 starts with the stricter guard ("the steps may only mention foods on the recipe's list") before anything else. B) Accept the current risk for now and move on to occasions and seasons.
2. **Strict diets may show fewer recipes.** If fewer than 6 safe recipes survive the check, what should happen? — **Recommended: A.** Options: A) The app automatically asks Gemini once more (uses a little more of the free daily quota). B) Just show what's left.
3. **"Nut-free" also blocks peanuts** (the safe side, and how schools and allergy advice usually use it). The picker currently says "Nut-free (tree nuts)", which undersells that. — **Recommended: A.** Options: A) Keep it, and relabel it "Nut-free (incl. peanuts)". B) Make nut-free tree nuts only, with peanut-free as a separate tick.
4. **Bake-off: no question, just your results.** Please paste what *Copy results* gives you. On-device passes only if it finds **≥ 85%**, gets **≤ 15%** wrong, takes **under 20 s** per photo, and downloads **≤ 1.5 GB**. You pick the winner after trying it; if it fails, Gemini's free tier reads photos.

## How to respond
Comment on this PR with:
- **"setup done"** once Vercel is connected (if not done yet).
- **accepted / not accepted** for S-00-1, S-00-2, S-00-3 and S-00-5 (S-00-4 is carried over), plus anything you'd change.
- Your bake-off results (pasted), and answers to questions 1–3 (e.g. "1A 2A 3A").
