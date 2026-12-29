---
id: P10-F09
title: Test assistant
phase: "10"
status: todo
depends: [P10-F01, P10-F03]
evals: [EV-11]
---

# P10-F09: Test assistant

**Goal:** Suggest and generate tests for selected code.

## Tasks
- Detect the test framework from the project.
- Generate tests for review. Optionally run them through the approved `run_command` tool.
- Edge case suggestions list.

## Acceptance criteria
- [ ] Generated tests compile for the eval cases.
- [ ] Running tests needs approval.

## Tests
- Framework detection tests.

## AI evals
Add cases and suite for EV-11, run `/ai-eval`. Not done until every hard gate passes.
