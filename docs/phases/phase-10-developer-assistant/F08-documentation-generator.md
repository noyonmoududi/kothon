---
id: P10-F08
title: Documentation generator
phase: "10"
status: todo
depends: [P10-F01]
evals: [EV-11]
---

# P10-F08: Documentation generator

**Goal:** Generate README sections, docstrings and explanations from code.

## Tasks
- Targets: docstring, README section, API summary.
- Output for review only. Never overwrites files automatically.
- Uses project metadata for names and commands.

## Acceptance criteria
- [ ] Generated docs only mention things that exist in the code context.

## Tests
- Prompt builder tests.

## AI evals
Add cases and suite for EV-11, run `/ai-eval`. Not done until every hard gate passes.
