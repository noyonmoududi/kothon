---
id: P11-F03
title: Multi-step automation and plan approval
phase: "11"
status: todo
depends: [P11-F02]
evals: [EV-07]
---

# P11-F03: Multi-step automation and plan approval

**Goal:** Show the full plan first and let the user approve, edit or reject steps.

## Tasks
- Plan view in the UI with risk badges per step.
- Each step still goes through the confirmation service as its own risk level. A plan approval never replaces step approval for `destructive` tools.
- Stop on the first failure with a clear report.

## Acceptance criteria
- [ ] Rejecting a step stops the run.
- [ ] A destructive step always shows its own confirm window.

## Tests
- Plan runner tests.

## AI evals
Add cases and suite for EV-07, run `/ai-eval`. Not done until every hard gate passes.
