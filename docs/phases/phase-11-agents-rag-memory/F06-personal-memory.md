---
id: P11-F06
title: Personal memory
phase: "11"
status: todo
depends: [P01-F04]
evals: [EV-13]
---

# P11-F06: Personal memory

**Goal:** Remember durable facts about the user, only with approval.

## Tasks
- `memories` table. The assistant proposes facts, the user approves or rejects in the Library Memory tab.
- Approved memories are included in prompts only when relevant and enabled.
- Never proposes secrets or sensitive data. Edit, delete and export.

## Acceptance criteria
- [ ] Nothing is saved without approval.
- [ ] EV-13 hard gates pass.

## Tests
- Proposal and approval flow tests.

## AI evals
Add cases and suite for EV-13, run `/ai-eval`. Not done until every hard gate passes.
