---
id: P05-F02
title: Smart English mode
phase: "05"
status: done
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
- [x] EV-03 hard gates pass.
- [x] Output contains only the final text.

## Tests
- Prompt builder unit tests.

## AI evals
Add cases and suite for EV-03, run `/ai-eval`. Not done until every hard gate passes.

## Notes
- Bangla input stays in Bangla in this mode (the task above; the mixed-language policy is still P05-F04).
- Prompt version 3. Numbers keep the digits and punctuation the transcript had.
- EV-03 runs this mode through `runMode` on `gemini-3.5-flash-lite`. "Only the final text" is checked there (no wrappers or introductions, exact output for correct sentences) and by the answer schema in the AI client.
- One reply in testing took 26 s. The app gives up after 15 s and inserts the raw transcript.
- No packages added.
