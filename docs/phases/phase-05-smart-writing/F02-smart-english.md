---
id: P05-F02
title: Smart English mode
phase: "05"
status: todo
depends: [P05-F01]
evals: [EV-03]
---

# P05-F02: Smart English mode

**Goal:** Fix grammar and sentence structure in English speech without changing meaning.

## Tasks
- Prompt: fix grammar, punctuation and fillers, keep names, numbers and meaning, output only the final text.
- Bangla input stays in Bangla unless the mode says otherwise (decision in Notes).
- Add dataset cases and the suite.

## Acceptance criteria
- [ ] EV-03 hard gates pass.
- [ ] Output contains only the final text.

## Tests
- Prompt builder unit tests.

## AI evals
Add cases and suite for EV-03, run `/ai-eval`. Not done until every hard gate passes.
