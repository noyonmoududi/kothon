---
id: P10-F03
title: Code generation
phase: "10"
status: todo
depends: [P10-F01]
evals: [EV-11]
---

# P10-F03: Code generation

**Goal:** Generate code from a spoken request, shown for review.

## Tasks
- Output into the Developer page with Copy and Insert actions. Never writes into project files automatically.
- Include project conventions from context.
- Language detection from the project.

## Acceptance criteria
- [ ] Nothing is written to disk without an explicit action.
- [ ] Generated code compiles for the eval cases.

## Tests
- Output handling tests.

## AI evals
Add cases and suite for EV-11, run `/ai-eval`. Not done until every hard gate passes.
