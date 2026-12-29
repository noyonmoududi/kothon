---
name: task
description: Build one Kothon feature (usage /task P03-F02, or /task alone for the next one). Implements it from its feature file, ticks the acceptance criteria and status, syncs PROGRESS.md, and commits.
argument-hint: "[feature ID, e.g. P03-F02]"
disable-model-invocation: true
model: sonnet
---

Build one feature: $ARGUMENTS

## 1. Pick the feature
- If an ID was given, use it. If not, run `node scripts/sync-progress.mjs --next` and use the feature it prints.
- If the output starts with `GATE`, tell the user to run `/phase-gate`. If it starts with `BLOCKED` or `DONE`, report that and stop.
- If the feature's dependencies are not all `done`, stop and say which ones. Do not build ahead.
- If `docs/BUGS.md` has open S1 or S2 bugs, tell the user and ask whether to fix them first.

## 2. Read, and ask only what is needed
- Keep token use low: read only the feature file, the doc sections it links, and the rules that match the files you touch. Never read all of `docs/` or `PROGRESS.md`. Use grep to find code, do not open whole files you do not need.
- Read the feature file, then only the parts of `docs/architecture.md` and `docs/SPEC.md` it points to, and the rules in `.claude/rules/` that match the files you will touch.
- If the feature or SPEC section 8 says to ask the user for a decision first (model names, mixed-language policy, scope), ask now with a short option list and record the answer in the feature's Notes and in `PROGRESS.md` Decisions. Otherwise do not ask, just start.
- Set `status: in-progress` in the feature file and run `node scripts/sync-progress.mjs`.

## 3. Plan and build
- Say your plan in at most 8 lines: files you will touch and libraries you will use. Check current docs for every library or API you have not used yet in this project.
- Implement only this feature. Do not add anything the file does not ask for. If something else is needed, add it to "Open questions for the user" in `PROGRESS.md` instead.
- Write the tests the feature lists as you go. If the feature has `evals:`, also add the dataset cases and suite, then follow `/ai-eval`.

## 4. Verify, then tick
- Run `npm run typecheck`, `npm run lint`, `npm test` (and `npm run test:e2e` when the feature lists E2E tests). Fix failures.
- Go through the acceptance criteria one by one. Change `- [ ]` to `- [x]` **only** for a criterion that a passing test or a recorded manual check proves. A criterion that needs a human on real Windows hardware stays unticked and goes into the phase README "Manual checks" with exact steps.
- If every box is ticked: set `status: done`. If some are left for manual checks: keep `status: in-progress` and say which.

## 5. Sync and commit
- Run `node scripts/sync-progress.mjs`, then `node scripts/sync-progress.mjs --check`. Both must pass.
- Commit everything with `P03-F02: short summary` (use the real ID). Do not push.
- Add decisions made and any open questions to `PROGRESS.md`.

## 6. Report in at most 6 lines
What was built, tests and evals run with results, anything left for the user to test by hand, and the next feature ID from `--next`. Then stop. Do not start the next feature.
