---
id: P10-F04
title: Bug analysis
phase: "10"
status: todo
depends: [P10-F01]
evals: [EV-11]
---

# P10-F04: Bug analysis

**Goal:** Analyze an error message or stack trace with project context.

## Tasks
- Input: pasted error, selected text or terminal output.
- Locate likely files from the stack trace, propose a cause and a fix as a diff for review.
- Never claims a fix works without evidence.

## Acceptance criteria
- [ ] The seeded bug cases are diagnosed correctly.

## Tests
- Stack trace parser tests.

## AI evals
Add cases and suite for EV-11, run `/ai-eval`. Not done until every hard gate passes.
