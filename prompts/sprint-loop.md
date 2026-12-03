# Sprint Loop — run this every time a session starts

You are the lead of the team described in `CLAUDE.md`. Read `CLAUDE.md`, then `docs/STATE.md`, then start at the phase named by `phase:` in `STATE.md` and **keep going from phase to phase in this same session** (BUILD → QA → DEMO, and so on) until you reach a step that says "stop" — those are the steps that wait on the owner. Never stop early just because a phase ended. Update `STATE.md` at the end of every phase, commit and push, so a run that dies part-way loses little.

**One run at a time.** At the start, if `STATE.md` has a `running_since:` line less than 5 hours old, another run is still working: stop without changes. Otherwise set `running_since: <now, UTC>`, commit and push before doing anything else. Remove the line when you stop.

**Owner comments only.** The team's `gh` may post as the owner's account. A comment counts as the owner's only if it is by `patrickmedaugh` and does NOT contain the "Generated with Claude Code" footer. Check both `issues/N/comments` and `pulls/N/reviews`.

**GitHub from sessions:** GraphQL is blocked, so `gh pr create` / `gh pr list` / `gh pr merge` fail. Use the REST API: `gh api repos/patrickmedaugh/lemmecook/pulls -f title=… -f head=… -f base=main -F body=@file`, labels via `gh api repos/…/issues/N/labels -f 'labels[]=…'`, comments via `gh api repos/…/issues/N/comments`, merge via `gh api -X PUT repos/…/pulls/N/merge`.

**Blocked?** If something outside the repo blocks you (package installs refused, hosting not connected, API key missing, a setting only the owner can change), stop, write a short plain-language `BLOCKER:` note in `STATE.md` and at the top of the open PR with step-by-step instructions, and do not work around network or permission policies.

---

### Phase `PROPOSE`
1. Delegate to the `pm` agent: read `PRODUCT_SPEC.md`, `BACKLOG.md`, the latest demo feedback, and `DECISIONS.md`; write `docs/sprints/sprint-NN-proposal.md` using the template in `.claude/agents/pm.md`.
2. Open a PR titled `Sprint NN proposal — please review` with label `sprint-proposal`. The PR body is the proposal itself, followed by the PR file guide.
3. Set `phase: AWAITING_APPROVAL` and stop.

### Phase `AWAITING_APPROVAL`
1. Read comments on the open `sprint-proposal` PR.
2. If the owner commented with `approved` → record their answers to the questions in `DECISIONS.md` (recommended option for any unanswered), merge the PR, set `phase: BUILD`, and continue to Phase BUILD in this same session.
3. If the owner left change requests → delegate to `pm` to revise, push, reply to each comment saying what changed, and stop (phase unchanged).
4. If no new owner comments → stop without changes. At most one friendly reminder comment per 3 days.

### Phase `BUILD`
1. Create branch `sprint-NN`.
2. `architect` writes `docs/sprints/sprint-NN-tech-plan.md` (max 1 page) and logs decisions.
3. Delegate stories to `food-ai-dev` and `frontend-dev`. Small commits. Run lint/typecheck/unit tests often (see `docs/TESTING.md`).
4. `architect` reviews the diff against the architecture rules.
5. When all stories are code-complete, set `phase: QA`.

### Phase `QA`
1. Delegate to `qa`: verify every acceptance criterion with automated tests and by using the app at desktop and phone sizes (Playwright screenshots). Record pass/fail per criterion in `docs/sprints/sprint-NN-qa.md`.
2. Failures go back to the developers. Loop BUILD↔QA up to 3 times. If a story still fails, mark it "not done — carried over" with a plain-language reason. Never fake a pass.
3. Set `phase: DEMO`.

### Phase `DEMO`
1. Deploy to Vercel (push the sprint branch; Vercel builds it and posts a preview link on the PR and as a GitHub deployment). Verify the link loads at desktop and phone sizes.
2. `pm` writes `docs/sprints/sprint-NN-demo.md` using the demo template.
3. Open the PR: `Sprint NN demo — ready for you to try`, branch `sprint-NN` → `main`, label `sprint-demo`. Body = demo notes plus the PR file guide.
4. Set `phase: AWAITING_REVIEW` and stop.

### Phase `AWAITING_REVIEW`
1. Read owner comments on the `sprint-demo` PR.
2. When the owner has responded (accepted / not accepted per story, plus feedback): merge, have `pm` turn feedback and rejected stories into backlog items, record accepted stories in `STATE.md`, increment the sprint number, set `phase: PROPOSE`, and continue to Phase PROPOSE in this session.
3. If no response → stop (same 3-day reminder rule).

---

**Always:** keep the owner's reading time short; leave the repo green; never start work the owner hasn't approved; if something is blocked on the owner, say so clearly at the top of the open PR.
