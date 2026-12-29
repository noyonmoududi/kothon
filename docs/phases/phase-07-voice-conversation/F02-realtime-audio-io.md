---
id: P07-F02
title: Realtime audio capture and playback
phase: "07"
status: todo
depends: [P07-F01, P02-F04]
evals: [EV-09]
---

# P07-F02: Realtime audio capture and playback

**Goal:** Stream microphone audio in and play the reply audio smoothly.

## Tasks
- Renderer AudioWorklet streams 16 kHz mono PCM to main. Echo cancellation on.
- Playback queue with `AudioContext` at the reply sample rate, with small buffer.
- Clear errors for device problems.

## Acceptance criteria
- [ ] Speech is transcribed live.
- [ ] Reply audio plays without gaps on a normal connection.

## Tests
- Resampler and queue unit tests.

## AI evals
Add cases and suite for EV-09, run `/ai-eval`. Not done until every hard gate passes.
