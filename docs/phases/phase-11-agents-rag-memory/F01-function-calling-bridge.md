---
id: P11-F01
title: Function calling bridge
phase: "11"
status: todo
depends: [P06-F01, P05-F01]
evals: [EV-07]
---

# P11-F01: Function calling bridge

**Goal:** Expose the tool registry to the model as function declarations.

**See:** architecture 6.3

## Tasks
- Convert Zod schemas to function declarations. Validate every model tool call against the registry.
- Model output can never select tools outside the current scope.
- Loop with a step limit.

## Acceptance criteria
- [ ] Invalid tool calls are rejected.
- [ ] EV-07 hard gates pass.

## Tests
- Conversion and validation tests.

## AI evals
Add cases and suite for EV-07, run `/ai-eval`. Not done until every hard gate passes.
