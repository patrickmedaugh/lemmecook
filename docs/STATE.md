# Project state

phase: DEMO
running_since: 2026-12-03T23:37Z
sprint: 0
open_pr: #2 Sprint 00 demo — ready for you to try (branch sprint-00, label sprint-demo)
last_owner_activity: 2026-12-03 23:37 UTC — owner commented "setup done" on PR #2 (Vercel, Gemini key, passcode).

BLOCKER: Vercel is not connected to the lemmecook repo, so there is no preview link yet (no deployment status on any commit). The owner needs to do the 5 setup steps at the top of PR #2 (free Gemini key, import the repo in Vercel, add GEMINI_API_KEY and APP_PASSCODE, turn off Vercel Authentication, comment "setup done"). Next run: if a Vercel preview for sprint-00 exists, verify it loads at phone and desktop sizes, then set phase AWAITING_REVIEW and stop; otherwise stop without changes.

Sprint 0 status (QA, not owner acceptance): S-00-1, S-00-3, S-00-5 passed QA; S-00-2 screen passed QA, automated photo scoring blocked (session can't download models/photos or reach Gemini); S-00-4 not done — carried over (a rare food name not in our tables, mentioned only in recipe steps, can slip through the diet check).

## Accepted stories
(none yet)
