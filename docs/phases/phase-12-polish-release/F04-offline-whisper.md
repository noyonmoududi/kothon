---
id: P12-F04
title: Offline Whisper
phase: "12"
status: todo
depends: [P12-F03, P03-F01]
evals: [EV-01]
---

# P12-F04: Offline Whisper

**Goal:** Dictation without internet using a local Whisper model.

## Tasks
- Ask the user for the model size and the Bangla quality target first (SPEC 8) and record them in Notes.
- Run `whisper.cpp` as a child process with safe arguments. Download models on demand with a checksum, outside Local-only mode, or import from a file.
- Register as an `STTProvider` with Bangla and English support flags. Clean up the process on exit.

## Acceptance criteria
- [ ] Offline dictation works with the network disabled.
- [ ] Bangla quality is measured with EV-01 and recorded.

## Tests
- Process wrapper tests with a fake binary.

## AI evals
Add cases and suite for EV-01, run `/ai-eval`. Not done until every hard gate passes.

## Notes
Record the model choice and measured Bangla quality here.
