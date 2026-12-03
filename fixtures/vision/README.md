# Labelled photo set (bake-off)

**Status (2026-12-03): pending.** No photos yet. Free-to-use photo sites (Wikimedia Commons, Pexels, Unsplash) are blocked from the team session, so the set couldn't be collected, and the team won't invent labels for images it can't see. The harness is built and self-tested; it scores nothing until real labelled photos are added here.

## Format
Each photo `NAME.jpg` (or `.png` / `.webp`) sits next to `NAME.labels.json`:

```json
{ "items": ["eggs", "milk", "green onion"], "source": "https://…", "licence": "CC0 1.0", "author": "…" }
```

- `items`: every edible item a person can see in the photo, generic names (synonyms and plurals are fine; names are normalized before scoring).
- `source`: where the photo came from (URL), or how it was generated.
- `licence`: must be CC0, public domain, or `generated`. Anything else is rejected by the harness.
- Free-to-use (CC0 / public domain) or generated images only. No people, no private homes, no owner photos (the owner scores their own photos on the phone; those never enter the repo). Photos under `private/` are git-ignored.
- Any size: the harness resizes like the app (longest edge 1600 px, JPEG q0.85) in the browser before reading.

## Running the bake-off
```
node packages/vision/scripts/bakeoff.ts --check                              # validate this folder
node packages/vision/scripts/bakeoff.ts --run on-device --model lfm2.5-vl-450m --write
node packages/vision/scripts/bakeoff.ts --run cloud --live --write           # LIVE Gemini calls, at most once per sprint
node packages/vision/scripts/bakeoff.ts --predictions run.json --write       # score a saved run
```
`--write` adds a row to `docs/VISION_EVAL.md`. The on-device run uses headless Chromium with the same worker and model files as the phone; it needs `@huggingface/transformers` installed and huggingface.co reachable (both blocked in the team session). Speeds measured here are the harness machine's, not a phone's — the owner's phone speeds come from the Bake-off screen.
