---
id: P07-F03
title: Interrupt (barge-in)
phase: "07"
status: todo
depends: [P07-F02]
evals: [EV-09]
---

# P07-F03: Interrupt (barge-in)

**Goal:** The user can talk over the assistant and it stops immediately.

## Tasks
- Detect user speech during playback. Flush the playback queue and signal the session to stop the turn.
- Visual state change in the UI.
- Hotkey to stop speaking.

## Acceptance criteria
- [ ] Audio stops within 300 ms of the user speaking.
- [ ] The next answer uses the new question only.

## Tests
- Queue flush tests with fake audio.

## AI evals
Add cases and suite for EV-09, run `/ai-eval`. Not done until every hard gate passes.
