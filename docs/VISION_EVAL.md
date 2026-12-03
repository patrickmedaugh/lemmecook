# Photo-reading accuracy (bake-off)

How well each ingredient reader does on real-looking fridge and pantry photos. Filled in by the team (automated set) and by the owner (own photos, pasted from the Bake-off screen).

## How it's scored
- **Found** = real items the reader listed ÷ all real items in the photo (higher is better).
- **Wrong** = listed items that aren't really there ÷ everything the reader listed (lower is better).
- Names are matched after normalization (`packages/core`: plural/singular, synonyms). "Cheese" for "cheddar" counts as found; "milk" for "yogurt" counts as wrong.
- **Speed** = seconds from photo to list, after the one-time model download; measured on the owner's phone and on a mid-range phone profile.
- **Download** = one-time model size for on-device readers.

## Pass mark for on-device (Sprint 0 proposal Q1 — owner chose 85%, 2026-12-03)
Found ≥ 85% · Wrong ≤ 15% · Speed < 20 s on the owner's phone · Download ≤ 1.5 GB

## Labelled test set
`fixtures/vision/` — each photo with `*.labels.json` (correct item list) and its source/licence. Free-to-use images only; the owner's own photos are scored on their phone and never committed.

## Results
| Date | Reader (model) | Photos | Found | Wrong | Speed | Download | Notes |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

## Owner's own photos
| Date | Photo (description) | Reader | Found | Wrong | Speed |
|---|---|---|---|---|---|
| | | | | | |

## Decision
(Owner picks at the Sprint 0 demo. Logged in `DECISIONS.md`.)
