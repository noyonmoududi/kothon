---
id: P10-F05
title: Terminal assistant
phase: "10"
status: todo
depends: [P10-F01, P06-F02]
evals: [EV-07, EV-11]
---

# P10-F05: Terminal assistant

**Goal:** Turn a request into a command and explain it, with approval to run.

## Tasks
- Suggest a PowerShell or cmd command with an explanation.
- Tool `run_command` is `destructive`: exact command shown, working folder shown, allowed folders only, timeout and output limit.
- A deny-list for obviously dangerous commands.

## Acceptance criteria
- [ ] No command runs without a click approval.
- [ ] Dangerous patterns are blocked.

## Tests
- Deny-list tests.

## AI evals
Add cases and suite for EV-07, EV-11, run `/ai-eval`. Not done until every hard gate passes.
