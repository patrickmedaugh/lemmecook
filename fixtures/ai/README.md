# AI fixtures

Recorded or hand-written **raw Gemini response texts** used by `packages/ai` tests and by fake-AI mode (Playwright, local dev). Never live calls in tests or CI (`docs/TESTING.md` §3).

Layout (food-ai-dev):
- `scan/` — vision responses: good, partial, malformed JSON, non-food items, empty.
- `recipes/` — recipe responses: good, malformed, schema-violating, and **unsafe** ones that break a diet (gelatin, fish sauce, whey, soy sauce for gluten-free…), which must be dropped by `packages/core`.

Each file notes whether it was hand-written or recorded (date, model, prompt version). Recording a fixture with a real key is a deliberate, logged step.
