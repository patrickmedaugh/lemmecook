# Sprint 0 proposal — Photo bake-off, then recipes

**Reply "approved" to start, or comment on any story to change it.**

> **Before the demo, about 5 minutes of free setup (the team builds without it; the demo needs it). No credit card anywhere.**
> 1. **Free Gemini key:** go to https://aistudio.google.com → sign in with a Google account → **Get API key → Create API key**. Copy it. Don't paste it anywhere in GitHub. Don't turn on billing.
> 2. **Vercel:** in Vercel's GitHub app settings, add the **lemmecook** repo (same as you did for Tonnetz). Then **Add New… → Project → lemmecook → Import → Deploy**.
> 3. In the Vercel project: **Settings → Environment Variables**, add `GEMINI_API_KEY` = the key from step 1, and `APP_PASSCODE` = any word you'll type to use the app. Tick all environments → Save.
> 4. (Recommended) **Settings → Deployment Protection → Vercel Authentication off**, so the link opens on your phone.
> 5. Comment "setup done" on this PR or on the demo PR.

## Goal
Find out, with your own fridge, whether **on-device** photo reading (free and fully private) is good enough. At the same time, build everything around it: typing ingredients, your diet, and recipes you can make. At the demo, you pick the photo reader: on-device if it passes, otherwise Gemini's free tier.

## Stories
### S-00-1: Project foundation and a stable link
*Why it matters:* everything else builds on it, and you get one link that always shows the latest.
*Acceptance criteria:*
- Given the repo, when the team pushes, then lint, typecheck and tests run automatically and must pass (automated check).
- Given the link, when you open it on your phone, then it asks for your passcode once and remembers it on that phone.
- Given someone without the passcode, then they can't use the cloud AI (automated check).
*Size:* M

### S-00-2: Photo bake-off — on-device vs. Gemini
*Why it matters:* this decides how LemmeCook reads photos, based on real results instead of guesses.
*Acceptance criteria:*
- Given the **Bake-off** screen on your phone, when you take or pick a photo, then the on-device reader runs on the phone (the photo isn't uploaded) and lists what it found, with how long it took. The first time, it shows the one-time download size and progress.
- Given the same photo, when you tap **Compare with Gemini**, then Gemini's list appears side by side. A note says this photo goes to Google, which may use free-tier photos to improve its products.
- Given both lists, you tick each item ✓ right or ✗ wrong and add anything both missed. The app then shows a score for each reader: **found** (share of real items spotted), **wrong** (share of listed items that aren't there) and **speed**. Your results stay on your phone, and you can copy them into the demo PR.
- Given the team's labelled test photos (free-to-use pictures of fridges and pantries, each with a correct item list), then both readers' scores are measured automatically and written to `docs/VISION_EVAL.md`, along with download size and speed on a mid-range phone (automated check).
- **Pass mark for on-device** (see question 1): it finds at least **75%** of items, no more than **15%** of what it lists is wrong, it takes under **20 seconds** per photo on your phone, and the download is **1.5 GB or less**.
*Size:* L

### S-00-3: Type what you have
*Why it matters:* works without a photo, and lets you fix anything the photo got wrong.
*Acceptance criteria:*
- Given the app, when you type "eg", then "eggs" is suggested; choosing it adds it to your list.
- Given you paste "eggs, milk, 2 onions, scallions", then four items appear, and "scallions" is understood as green onions.
- Given your list, when you tap ✕ on an item, it's removed; tap it to rename it or change the amount.
- Given the pantry staples (salt, pepper, oil, water, sugar, flour), then they're assumed by default and you can untick any you don't have.
- Given a photo was read (by either reader), then its items join this same editable list, with unsure items marked "check this".
*Size:* M

### S-00-4: Your diet and allergies
*Why it matters:* recipes have to be safe for you, every time.
*Acceptance criteria:*
- Given settings, you can tick any of: vegetarian, vegan, pescatarian, gluten-free, dairy-free, nut-free, peanut-free, egg-free, shellfish-free, soy-free. You can also add your own "never use" items (e.g. cilantro). Your choices are saved on your phone.
- Given you're vegan and your list has bacon, then bacon is greyed out with "skipped — you're vegan".
- Given any diet, then no recipe that breaks it is ever shown. That includes hidden ingredients like gelatin, fish sauce, whey, and soy sauce for gluten-free (automated check over every diet).
- Given any allergy is ticked, a short note reminds you that photo reading can be wrong and to check labels.
*Size:* M

### S-00-5: Recipes you can make
*Why it matters:* the answer to "what's for dinner?"
*Acceptance criteria:*
- Given your list, when you tap **Find recipes**, then within about 15 seconds you see 6–10 recipes grouped as **Make it now**, **Missing 1 item** and **Missing 2 items**, with the missing items named.
- Given a recipe in "Make it now", then every ingredient is on your list or is a staple you kept (automated check).
- Given a recipe card, it shows time, difficulty, servings and "uses your: …". Tapping it opens the ingredients (yours ticked) and numbered steps in large, easy-to-read text.
- Given you tap **More ideas**, then you get different recipes.
- Recipes are written by Gemini's free tier from your **typed list only**; photos are never sent for this (automated check).
*Size:* L

## Not in this sprint (and why)
- **Occasions and seasons** (weeknight, date night, party, brunch, holiday…; spring/summer/autumn/winter): Sprint 1, the very next one. They steer the same recipe engine, so they're quick once it exists.
- **Making the bake-off winner the everyday Snap button:** Sprint 1, right after you pick the winner at this demo. Until then, photos are read on the Bake-off screen.
- Favorites, scaling servings, substitutions, "remember my kitchen", shopping list: backlog.
- Keto, halal, kosher-style and low-FODMAP: Sprint 1, once their rule tables are written and tested. We won't offer a diet we can't fully check.

## Questions for you
1. **Pass mark for on-device?** — **Recommended:** A. Options: A) The one above: finds ≥ 75%, ≤ 15% wrong, < 20 s, ≤ 1.5 GB download B) Stricter: finds ≥ 85% (closer to Gemini, likely to fail on a phone) C) Looser: finds ≥ 60% and fix the rest by hand (more privacy, more typing)
2. **Recipes:** they need an AI too, and an on-device recipe writer would be another big download and noticeably worse. — **Recommended:** A. Options: A) Gemini free tier, sending only the typed ingredient list (no photos) B) Also test on-device recipe writing in the bake-off (more work; likely a worse result)
3. **Look and feel?** — **Recommended:** A. Options: A) Warm and friendly (cream background, food-photo cards, rounded) B) Clean and minimal (white, lots of space) C) Bold and playful (bright colors, big type; leans into "LemmeCook")

## Risks
- On-device models are small. They may miss items in packed or dark fridges, and older phones may lack the browser feature (WebGPU) that makes them fast. That's exactly what the bake-off measures.
- The first on-device run downloads the model (roughly 0.5–1.5 GB depending on the one chosen). Use Wi-Fi.
- Gemini's free tier has daily limits and Google can change them. The app caps usage so it stays inside the free tier, and you can always type ingredients.
- If the team's session can't download the models or reach Gemini, the automated part of the bake-off waits. The team will say so at the top of the PR, and your on-phone test still works.
