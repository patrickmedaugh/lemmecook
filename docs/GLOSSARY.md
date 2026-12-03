# Glossary (plain language)

- **Pantry staples** — basics most kitchens have (salt, pepper, oil, water, sugar, flour). Assumed by default; you can untick any you don't have.
- **Vision model** — the part of the AI that looks at a photo and describes what's in it. Here, it lists the food it can see.
- **Confidence** — how sure the AI is about an item. Low-confidence items are marked so you can check them.
- **Hard filter** — a rule the app never breaks (e.g. a nut allergy). A recipe that might break it is hidden, not shown with a warning.
- **Rule table** — our own list of which ingredients each diet excludes (e.g. vegan excludes eggs, honey, gelatin, whey…). Checked by code, not left to the AI.
- **Low-FODMAP** — a diet that avoids certain carbs (onion, garlic, wheat, some fruits) that upset some people's digestion.
- **Rate limit / daily cap** — a ceiling on how many AI requests a visitor (and the whole app) can make, so the app stays inside the free quota.
- **Serverless function** — a small piece of server code the host runs only when asked; it's where the secret API key lives.
- **Environment variable** — a setting stored on the host (like the API key), not in the code.
- **On-device AI** — an AI model that runs on your own phone or laptop, inside the browser. Free and private (the photo never leaves the device), but it's a one-time download and smaller models are less accurate.
- **WebGPU** — a browser feature that lets web pages use the phone's graphics chip, making on-device AI much faster. Recent Chrome and Safari have it; older phones may not.
- **Free tier** — the no-cost level of a service, with daily limits. Gemini's free tier may use what you send to improve Google's products; the paid tier doesn't.
- **Bake-off** — a side-by-side test of two options on the same photos to see which is better.
- **Found / Wrong score** — "found" is how many of the real items the AI spotted; "wrong" is how much of its list isn't really there.
