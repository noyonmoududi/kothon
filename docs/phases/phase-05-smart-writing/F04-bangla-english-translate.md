---
id: P05-F04
title: Bangla to English and Translate modes
phase: "05"
status: todo
depends: [P05-F01, P03-F04]
evals: [EV-04]
---

# P05-F04: Bangla to English and Translate modes

**Goal:** Speak Bangla and get natural English, or translate between supported languages.

## Tasks
- Two modes: Bangla to English and Translate (target language setting).
- Handle mixed Bangla and English speech following the policy. Ask the user for the policy first (SPEC 8) and record the answer in Notes.
- Dataset cases and the suite.

## Acceptance criteria
- [ ] EV-04 hard gates pass (names and numbers kept).
- [ ] The mixed-language policy is applied consistently.

## Tests
- Prompt builder tests for each language pair.

## AI evals
Add cases and suite for EV-04, run `/ai-eval`. Not done until every hard gate passes.

## Notes
Record the mixed-language decision here.
