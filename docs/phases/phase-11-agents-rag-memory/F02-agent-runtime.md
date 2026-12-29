---
id: P11-F02
title: LangGraph agent runtime
phase: "11"
status: todo
depends: [P11-F01]
evals: [EV-07]
---

# P11-F02: LangGraph agent runtime

**Goal:** A graph-based runtime that plans and executes steps.

## Tasks
- LangGraph JS graph in main: plan, act, observe, finish. State persisted for resume after restart.
- Max steps, max time, and token budget per run. Cancel works.
- Logs steps without content.

## Acceptance criteria
- [ ] A run stops at its limits.
- [ ] Cancel and the kill switch both stop a run.

## Tests
- Graph tests with a fake model and tools.

## AI evals
Add cases and suite for EV-07, run `/ai-eval`. Not done until every hard gate passes.
