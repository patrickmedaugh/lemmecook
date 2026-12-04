# Backlog

Priorities: P1 must · P2 should · P3 nice. Items marked **→ S-01-x** are proposed for Sprint 1 (`docs/sprints/sprint-01-proposal.md`); the rest wait.

## Carried over from Sprint 0 (top of the list)
- **P1 — S-00-4 leftover: rare foods named only in the steps → S-01-1.** *What was wrong:* a food our tables don't know, mentioned only in a recipe's steps (not its ingredient list), can still be shown, e.g. bagoong (shrimp paste) to shellfish-free, zabaglione (egg yolks) to egg-free, gado-gado sauce (peanuts) to peanut-free (QA, `sprint-00-qa.md`, "After round 3"). Adding names one by one doesn't close it.
  *Draft criteria:* Given any diet or "never use" item, when a recipe's title, summary or steps name a likely food that isn't on its own ingredient list and isn't an ordinary cooking word, then the recipe is never shown (automated, adversarial test set incl. bagoong, ikura, zabaglione, doubanjiang, chicharrón, trassi, gado-gado sauce). Ordinary safe recipes are still shown (over-blocking measured).
- **P1 — Ask Gemini once more if fewer than 6 safe recipes survive → S-01-2.** Source: Sprint 0 demo Q2, unanswered → recommended A (lead, 2026-12-04).
  *Draft criteria:* Given a strict diet, when fewer than 6 recipes pass the checks, then the server asks Gemini one more time (once only) and shows up to 10; if still fewer than 6, a plain note says so.
- **P1 — Relabel "Nut-free (tree nuts)" to "Nut-free (incl. peanuts)" → S-01-2.** Source: Sprint 0 demo Q3, unanswered → recommended A. Peanuts stay blocked.
- **P1 — Test answers with ≥ 6 vegan, ≥ 6 gluten-free and ≥ 6 dairy-free recipes → S-01-2.** *What was wrong:* with the team's test answers those diets showed 0, 2 and 3 (QA round 3), so "6–10 recipes" couldn't be checked for them.
- **P1 — Daily cap counts every Gemini call, not every request → S-01-2.** Architect review leftover. Today one "Find recipes" tap can make up to 2 calls (a retry); with "ask once more" it can be 4, so counting taps would undercount against Google's free quota.

## Snap
- **P1 — The bake-off winner becomes the everyday Snap button → S-01-3** (camera or gallery, several photos add up into one list). *Blocked on the owner:* which reader won (Sprint 1 proposal Q1).
- P2 — If on-device wins: Gemini as an optional "better accuracy" switch, with the privacy note. If Gemini wins: on-device as an optional "private mode".
- P2 — Automatic photo scoring on a labelled, free-to-use photo set (S-00-2 criterion 4, still blocked: the team's computer can't download photos or models or reach Gemini). The owner's pasted results stand in until it can run.
- P2 — Faster on-device fallback on phones without WebGPU: send two browser safety headers (COOP/COEP — they let the page use several processor cores at once) so the smaller model runs quicker. Architect review leftover. Must not break the Gemini call or images.
- P2 — An automated browser test that runs the on-device reader with the network switched off, proving the photo never leaves the phone even with the real worker. Architect review leftover.

## Occasions and seasons
- **P1 — Occasion chips → S-01-4** (Quick weeknight, One-pot, Date night, Party, Kids, Brunch, Meal prep, Picnic, Comfort, Healthy-ish, Dessert) filter and steer recipe suggestions.
- **P1 — Season, defaulting to "in season now" (date + hemisphere set once); seasonal produce highlighted → S-01-5.**
- P2 — Holiday chip that follows the calendar (team proposes the list in Sprint 1 Q3; build in Sprint 2).
- P2 — Browse by occasion/season without a photo or list ("show me summer party food").

## Diets
- P2 — Kosher-style (no pork, no shellfish, no meat with dairy): checkable from ingredients; needs its "meat + dairy in one recipe" rule tested. Likely first of the four.
- P2 — Halal (no pork, no alcohol; meat should be halal): the "meat should be halal" part can't be checked from a recipe, so it needs a decision on wording before it's offered.
- P2 — Keto / low-carb and low-FODMAP: both depend on amounts, not just ingredients (a little onion vs. a lot), so they need amount rules before they're offered.
- P3 — Sesame-free (a major allergen in the US and EU, not yet in the picker).

## Recipes
- **P1 — Favorites (heart a recipe; saved on the device) → S-01-6.**
- P2 — Scale servings up/down.
- P2 — Substitutions for missing items ("no buttermilk? milk + lemon").
- P2 — "More like this" / "Something different".
- P3 — Nutrition estimate per serving.
- P3 — Share a recipe link.

## My kitchen
- P2 — Remember my kitchen between visits; add/remove as I cook and shop.
- P2 — Mark items "use soon"; recipes that use them rank first.
- P2 — Shopping list from missing items.
- P3 — Barcode scan for packaged items.
- P3 — Accounts and sync across devices.
