# Sprint 1 proposal — Safer recipes, Snap, occasions

**Reply "approved" to start, or comment on any story to change it.**

> **How we read your "Approved" on the Sprint 0 demo:** S-00-1, S-00-2 (the bake-off screen), S-00-3 and S-00-5 are **accepted**; S-00-4 (diet and allergies) is **carried over** and finished first here; demo questions 1–3 got our recommended answers (stricter check first; ask Gemini once more if fewer than 6 recipes; relabel nut-free). If any of that is wrong, just say so in your reply.
>
> **No new setup needed.** The Gemini key and passcode you set in Vercel for Sprint 0 are all this sprint uses.

## Goal
Recipes you can trust with an allergy, even when the AI uses an unusual food name. Then: snap your fridge from the main screen, and steer ideas by occasion ("quick weeknight", "date night") and by what's in season, and keep the ones you like.

## Stories
### S-01-1: Finish the diet check (carried over from S-00-4)
*Why it matters:* "never shown" has to mean never, even for food names our lists don't know.
*Acceptance criteria:*
- Given any diet or "never use" item is ticked, when a recipe's title, summary or steps name a likely food that isn't on that recipe's own ingredient list and isn't on our list of ordinary cooking words (stir, pan, golden, pinch…), then that recipe is **never shown** (automated check).
- Given a **tricky-names test set** of at least 60 world foods mentioned only in the steps, including QA's examples bagoong, ikura, zabaglione, doubanjiang, chicharrón, trassi and gado-gado sauce, when it runs against every diet, then **0** of them get through (automated check).
- Given QA picks 20 more food names of its own that the team hasn't seen, when QA runs them, then 0 get through (QA check, recorded in the QA report).
- Given a set of at least 30 ordinary, safe recipes, then at least 90% of them are still shown for the diets they fit, so the stricter check doesn't empty your results (automated check).
- Given you tick an allergy (e.g. shellfish-free) on your phone, when you tap **Find recipes**, then you still see recipes, and the "check the labels" reminder is still there.
*Size:* L

### S-01-2: Enough recipes for strict diets, and a clearer nut-free label
*Why it matters:* a safe check that leaves you with two recipes isn't much help.
*Acceptance criteria:*
- Given a diet is ticked, when fewer than 6 recipes pass our checks, then the app asks Gemini **once more** by itself (only once) and shows up to 10 (automated check).
- Given there are still fewer than 6 after that, then you see the ones that passed plus a plain note: "Only N recipes fit your diet. Add a few items or tap More ideas."
- Given the team's test answers, when vegan, gluten-free or dairy-free is ticked, then each shows at least 6 recipes (automated check).
- Given the Diet screen, then the option reads **"Nut-free (incl. peanuts)"**, and peanut recipes are still hidden for it.
- Given the daily limit, then it counts every call to Gemini (including the "ask once more"), not just your taps, so the app stays inside Google's free daily allowance (automated check).
*Size:* M

### S-01-3: Snap button on the main screen
*Why it matters:* one photo of the fridge instead of typing everything. **Depends on question 1** (which photo reader).
*Acceptance criteria:*
- Given **My kitchen** on your phone, when you tap **Snap**, then you can take a photo or pick one from your gallery.
- Given a photo, then a progress indicator shows, and within about **10 seconds** (Gemini) or **20 seconds** (on-device, after the one-time download) the items join your list, with unsure ones marked "check this".
- Given you snap a second photo (say, the pantry), then its items add to the same list, and an item already there (e.g. eggs) isn't listed twice.
- Given the reader is Gemini, when you snap for the first time, then before anything is sent a note says the photo goes to Google, which may use free-tier photos to improve its products. Photos are never saved or logged by us (automated check).
- Given the reader is picked, then `docs/VISION_EVAL.md` records the decision and the scores it was based on (your pasted results, or "no results shared, picked by question 1").
- The Bake-off screen moves into Settings, so you can still compare readers.
*Size:* M

### S-01-4: Occasions
*Why it matters:* "what's for dinner" depends on the night: a quick Tuesday isn't a date night.
*Acceptance criteria:*
- Given the Recipes screen, then you can pick an occasion chip: Quick weeknight, One-pot, Date night, Party, Kids, Brunch, Meal prep, Picnic / lunchbox, Comfort food, Healthy-ish, Dessert.
- Given you pick one and tap **Find recipes**, then the ideas suit it and each card shows its occasion tags.
- Given **Quick weeknight**, then every recipe shown takes 30 minutes or less (automated check, enforced by our code, not just the AI).
- Given an occasion is picked, then every diet check still applies exactly as before (automated check).
*Size:* M

### S-01-5: Seasons, with your hemisphere
*Why it matters:* winter stew in December, tomato salad in July, and a nudge to use what's at its best.
*Acceptance criteria:*
- Given Settings, you can choose **Northern** or **Southern** hemisphere once (Northern by default, see question 2); it's saved on your phone.
- Given today's date (e.g. early December), then the season is picked for you: **Winter** in the Northern hemisphere, **Summer** in the Southern (automated check over every month).
- Given the season, then recipe ideas lean seasonal, and you can switch to another season with one tap.
- Given your list has produce that's in season now (e.g. cabbage, leeks, citrus in a Northern winter), then those items get a small "in season" mark (automated check over our seasonal produce table).
*Size:* M

### S-01-6: Favorites
*Why it matters:* find that great recipe again without asking the AI.
*Acceptance criteria:*
- Given a recipe card or detail, when you tap the heart, then it's saved on your phone; tap again to remove.
- Given **Favorites**, then your saved recipes open instantly, with no AI call and no passcode needed.
- Given you later tick a diet a favorite breaks, then that favorite is hidden with "hidden — doesn't fit your diet now" (automated check).
*Size:* S

## Not in this sprint (and why)
- **Keto, halal, kosher-style, low-FODMAP:** we can't fully check them yet. Keto and low-FODMAP depend on amounts (a little onion vs. a lot). Halal also depends on how the meat was prepared, which a recipe can't show. Kosher-style is closest; it needs a tested "no meat with dairy" rule. We'd rather leave them off the picker than half-check them. Kosher-style is likely first next sprint.
- **Holiday chip that follows the calendar:** Sprint 2. Question 3 gets the list agreed now.
- **Browse by occasion or season without a list**, a second "optional" photo reader, scaling servings, substitutions, "remember my kitchen", shopping list: backlog.
- **Automatic photo scoring on a test photo set:** still blocked. The team's computer can't download photos or models, or reach Gemini. Your pasted Bake-off results stand in for it.
- If the sprint runs long, **Favorites (S-01-6)** moves to Sprint 2 first. The safety work never moves.

## Questions for you
1. **Which photo reader won on your phone?** — **Recommended:** A. Options: A) Gemini free tier (our pick if you haven't got results: no big download, and on-device has to find 85% of items, which is hard for a small model) B) On-device (fully private; one-time download of about 0.45–1.2 GB) C) I'll paste my Bake-off results first (S-01-3 waits for them; if they don't come before the build ends, it carries over).
2. **Seasons: which hemisphere by default?** — **Recommended:** A. Options: A) Northern, changeable in Settings B) Ask on first visit C) Southern
3. **Holidays for Sprint 2's Holiday chip.** A holiday is a theme, not a diet promise (a Ramadan iftar idea isn't checked as halal). — **Recommended:** A. Options: A) Thanksgiving, Christmas, New Year's Eve, Lunar New Year, Valentine's Day, Easter, Ramadan iftar, Eid al-Fitr, Passover, Diwali, Fourth of July BBQ, Halloween B) That list, plus or minus ones you name C) Skip holidays for now

## What it will cost
**$0.** A typical demo session: about 3 photos (3 Gemini calls if Gemini reads photos, 0 if on-device) and 3–4 recipe taps (1–2 calls each with "ask once more"), so roughly **6–11 Gemini calls**, well under the app's daily caps and Google's free allowance. The team makes no live AI calls; tests use recorded answers.

## Risks
- **The stricter check may hide good recipes** (for example a step mentioning "a splash of Maggi" when Maggi isn't listed). That's the safe direction. S-01-1 measures it, and S-01-2's "ask once more" makes up the numbers.
- **The team still can't reach Gemini or the model downloads** from its computer, so real recipe quality, real photo reading and real speed are checked on your phone at the demo.
- "Ask once more" uses a bit more of the free daily allowance on strict diets. The app's daily cap keeps it inside the free tier.
- If on-device wins, the first Snap downloads the model (use Wi-Fi), and phones without WebGPU are slower.
