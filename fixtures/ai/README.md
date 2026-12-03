# AI fixtures

**Raw Gemini response texts** used by `packages/ai` tests, the `api/` tests and fake-AI mode (Playwright, local dev). Never live calls in tests or CI (`docs/TESTING.md` §3).

**Provenance:** every file here is **hand-written** (2026-12-03, food-ai-dev, prompts `v1`/`v2` in `packages/ai/src/prompts.ts`; v2 only adds "use exact listed names in titles and steps, no brands") to the response schema in `packages/ai/src/schemas.ts`. None is recorded from Gemini yet: Google's API is blocked from the team session. When a real key is available, re-record a handful deliberately and note date, model and prompt version here.

## `scan/` — cloud reader (photo → items)
| File | What it is | Expected |
|---|---|---|
| `good-fridge.json` | 9 items, two below 0.6 confidence | all kept; spinach/yogurt "check this" |
| `partial.json` | empty name, missing/string/out-of-range confidence, bare string, duplicate | only `eggs`, `apples` kept |
| `non-food.json` | person, shelf, dish soap, empty jar + 2 foods | only the 2 foods kept |
| `empty.json` | `{"items": []}` | valid, no retry |
| `fenced.txt` | JSON inside a ```json fence with prose | accepted |
| `malformed.txt` | cut-off JSON | retry once, then `bad_response` |
| `wrong-shape.json` | `{"foods": [...]}` | retry once, then `bad_response` |
| `prose.txt` | plain sentence | retry once, then `bad_response` |
| `fake.json` | **fake-AI mode** "Gemini" column on the Bake-off screen (one item below 0.6) | — |

## `recipes/` — recipe writer (typed list → recipes)
| File | What it is | Expected |
|---|---|---|
| `good.json` | 8 recipes for eggs, milk, onions, green onions, cheddar, rice, pasta | 7 shown in 3 groups, 1 dropped (needs 4 more) |
| `partial.json` | 2 good + 4 schema-invalid | 2 shown, 4 dropped |
| `unsafe-steps-only.json` | fish sauce, soy sauce, gelatin, Worcestershire (in the summary) and pesto named **only in the steps/summary**, not the ingredient list (QA B1); one safe recipe whose steps say "the stock" (= vegetable stock) and one that serves "lemon wedges and parsley" without listing them | each unsafe one dropped for its diet; the safe one kept; the lemon one needs lemons + parsley (missing-2) |
| `wrong-missing.json` | the AI's own `missing` lists are wrong | core recomputes; one dropped |
| `unsafe-vegetarian.json` | gelatin, fish sauce, Worcestershire, chicken stock + Parmesan, lard, optional anchovies (all tagged "vegetarian" by the AI) | 6 dropped, 2 safe shown |
| `unsafe-gluten-free.json` | soy sauce, flour, stock cubes, teriyaki, oats; one uses gluten-free tamari | 5 dropped, 2 shown |
| `unsafe-allergens.json` | whey, pesto, mayonnaise, shrimp paste, peanut butter, miso, an unknown seasoning blend | each dropped for its allergy; unknown dropped for any allergy |
| `malformed.txt`, `not-json.txt`, `all-invalid.json`, `wrong-shape.json` | unusable responses | retry once, then `bad_response` |
| `fenced.txt` | fenced JSON | accepted |
| `fake-1.json` | **fake-AI mode**, first search. Fits the e2e list *eggs, rice, green onions, soy sauce, garlic, chicken, tomatoes, onion, cheese, pasta, butter, milk*: 3 make-now, 3 missing-1, 3 missing-2, 1 dropped (panna cotta, 3 missing). Vegetarian (no chicken): 6 shown | — |
| `fake-2.json` | **fake-AI mode**, "More ideas" (any request with `exclude`): 9 different recipes shown, 7 for a vegetarian (no chicken); French onion soup dropped | — |

## `rest/` — Gemini HTTP envelopes (for the REST transport tests)
`success.json`, `blocked.json` (promptFeedback.blockReason), `quota-429.json`, `max-tokens.json` (cut-off answer).
