---
name: phase-gate
description: Finish a Kothon phase (usage /phase-gate 03, or alone for the current phase). Runs the code-reviewer and qa-tester agents and the phase evals, logs bugs, and sets the gate to passed only when everything is clean.
argument-hint: "[phase number, e.g. 03]"
disable-model-invocation: true
---

Gate phase: $ARGUMENTS

1. Choose the phase: the argument, or the first phase whose features are all `done` and whose `gate` is `pending` (see `PROGRESS.md`). If any feature in it is not `done`, stop and list them.
2. Run `node scripts/sync-progress.mjs --check`. Fix any inconsistency first.
3. Run the **code-reviewer** agent on this phase's changes (`git log` shows the feature commits).
4. Run the **qa-tester** agent. Give it the reviewer's S1 to S3 findings so it logs them in `docs/BUGS.md` without duplicates. It runs all checks and the phase evals, probes edge cases, and reports PASS or FAIL.
5. If FAIL, or any S1 or S2 bug of this phase is not Verified: fix each bug in product code with a regression test, set it to "Fixed (needs retest)" with the commit hash, then run **qa-tester** again. Repeat until PASS. Ask the user when a fix needs a decision.
6. Give the user the manual checks from the phase README (and the milestone gate text if there is one) as a short numbered list. Ask them to run it and confirm. **Do not set the gate before they confirm.**
7. After the user confirms: set `gate: passed` in the phase `README.md`, append the checklist, date and result to "Manual test checklists" in `PROGRESS.md`, run `node scripts/sync-progress.mjs` and `--check`, and commit as `phase-NN: gate passed`.
8. At a milestone gate also run a regression pass over every earlier phase in the milestone.
9. Report in a few lines: result, bugs opened and closed, and the next feature from `--next`.
