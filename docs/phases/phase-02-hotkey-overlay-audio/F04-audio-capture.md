---
id: P02-F04
title: Microphone capture and waveform
phase: "02"
status: todo
depends: [P02-F03]
---

# P02-F04: Microphone capture and waveform

**Goal:** Record microphone audio in the renderer and show a live waveform.

## Tasks
- `getUserMedia` (mono, echo cancellation on). Capture PCM or WAV through an AudioWorklet. Pick one and record the decision in this file under Notes.
- AnalyserNode driving a real waveform in the overlay.
- Start and stop commands from main over IPC.

## Acceptance criteria
- [ ] The waveform reacts to the microphone.
- [ ] Start and stop from the hotkey control the capture.
- [ ] The chosen audio format is recorded in Notes.

## Tests
- Unit test for the PCM or WAV encoder with a known sample.

## Notes
Decision to record here: audio format and why.
