---
id: P08-F07
title: File operations with approval
phase: "08"
status: todo
depends: [P08-F06]
evals: [EV-07]
---

# P08-F07: File operations with approval

**Goal:** Move, rename, copy and delete files safely.

## Tasks
- Tools: `rename`, `move`, `copy`, `delete` (risk `destructive`). Delete uses the recycle bin.
- Dry-run list of every change in the confirm window. Undo record for rename and move.
- Batch limit (for example 50 files) per approval.

## Acceptance criteria
- [ ] Nothing changes before Approve.
- [ ] Delete goes to the recycle bin.
- [ ] Undo restores a rename.

## Tests
- Operation tests on a temp folder including undo.

## AI evals
Add cases and suite for EV-07, run `/ai-eval`. Not done until every hard gate passes.
