# Product spec — LemmeCook

## Vision
Stand in front of the fridge, take one photo, and know what's for dinner. LemmeCook turns "I have half a cabbage, eggs and some rice" into a short list of good recipes you can make **now**, respects how you eat, and helps you use things up before they go off.

## 1 — Tell it what you have
- **Snap:** take a photo with the phone camera or upload one (fridge, pantry shelf, freezer, counter, grocery haul). Several photos add up into one list.
- The app shows what it found as an **editable list**: each item has a name, a rough amount when visible ("about 6 eggs"), and a confidence hint. Tap to fix, swipe/✕ to remove, "+" to add.
- **Type:** add items by hand with autocomplete and synonyms ("scallions" = "green onions"). Paste a list ("eggs, milk, 2 onions") and it splits it.
- **Pantry staples** (salt, pepper, oil, water, sugar, flour…) are assumed by default; you can untick ones you don't have.
- Later: remember "my kitchen" between visits; mark items as "use soon"; barcode scan.

## 2 — Get recipes
- Recipes are grouped: **Make it now** (you have everything), **Missing 1 item**, **Missing 2 items**. Missing items are listed so you can decide.
- Each card: name, photo or illustration, time, difficulty, servings, which of your ingredients it uses, tags (diet, occasion, season).
- Recipe detail: ingredients (yours ticked), steps, time, servings (scale up/down), substitutions for missing items.
- "More like this", "Something different", and refresh for new ideas.

## 3 — Dietary restrictions (safety first)
- Pick any of: vegetarian, vegan, pescatarian, gluten-free, dairy-free, nut-free, peanut-free, egg-free, shellfish-free, soy-free, keto/low-carb, halal, kosher-style, low-FODMAP — plus a free-text **"never use"** list (e.g. cilantro, mushrooms).
- Allergies are hard filters: our own code checks every recipe ingredient against rule tables before showing it. Recipes that can't be verified are hidden, not guessed.
- Ingredients found in the photo that conflict with your diet are shown but greyed out ("you're vegan — skipping the bacon").
- Saved on the device; changeable anytime.
- Gentle, always-visible note: photo recognition can be wrong, check labels if you have an allergy.

## 4 — Occasions and seasons
- **Occasions:** Quick weeknight (≤30 min), One-pot, Date night, Party / crowd, Kids, Brunch, Holiday, Meal prep, Picnic / lunchbox, Comfort food, Healthy-ish, Dessert.
- **Seasons:** Spring, Summer, Autumn, Winter — default to "what's in season now" from the date and the user's hemisphere (set once), with seasonal produce highlighted. Holiday picks follow the calendar (e.g. Thanksgiving, Christmas, Lunar New Year, Ramadan iftar, Fourth of July BBQ) — team proposes the list, owner reviews.
- Browse by occasion/season even without a photo ("show me summer party food I can make").

## 5 — How photos are read and recipes are written (all free)
- **Photos:** Sprint 0 runs a **bake-off**. The on-device reader is a small AI model running in the phone's browser: free, fully private, a one-time download. The cloud reader is Google Gemini's free tier: more accurate, but photos go to Google, which may use free-tier inputs to improve its products. The owner tests both on their own fridge. On-device wins if it meets the pass mark; otherwise Gemini.
- **Recipes:** written by Gemini's free tier from the typed ingredient list (no photos), unless the owner chooses otherwise.
- Whatever the source, every recipe passes the same `packages/core` checks: valid structure, uses only listed ingredients + staples + the flagged missing ones, and passes every dietary rule.
- The whole app runs on free tiers (Vercel Hobby, Gemini free tier). No paid service without the owner's approval.

## Shared
- Mobile first; great on a laptop too.
- Fast feedback: visible progress while the photo is read and recipes are written.
- No account needed to start. Favorites and settings stored on the device; accounts/sync later if the owner wants.
- A simple passcode (owner sets it) protects the free AI quota while the app is private.

## Order
1. Sprint 0 — Photo bake-off (on-device vs. Gemini free tier) + typed list → recipes you can make, with dietary restrictions.
2. Sprint 1 — The bake-off winner becomes the everyday Snap button; occasions and seasons, favorites.
3. Then owner-driven: "my kitchen" memory, use-soon items, shopping list for missing items, sharing, accounts.
