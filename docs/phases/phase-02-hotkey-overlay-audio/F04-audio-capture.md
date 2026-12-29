---
id: P02-F04
title: Microphone capture and waveform
phase: "02"
status: done
depends: [P02-F03]
---

# P02-F04: Microphone capture and waveform

**Goal:** Record microphone audio in the renderer and show a live waveform.

## Tasks
- `getUserMedia` (mono, echo cancellation on). Capture PCM or WAV through an AudioWorklet. Pick one and record the decision in this file under Notes.
- AnalyserNode driving a real waveform in the overlay.
- Start and stop commands from main over IPC.

## Acceptance criteria
- [x] The waveform reacts to the microphone.
- [x] Start and stop from the hotkey control the capture.
- [x] The chosen audio format is recorded in Notes.

## Tests
- Unit test for the PCM or WAV encoder with a known sample.

## Notes
- Audio format: WAV, mono 16-bit PCM at 16 kHz, captured through an AudioWorklet. Why: every planned speech provider accepts it, the duration can be read from the size, it needs no ffmpeg, and 16 kHz mono is also what Gemini Live takes (architecture 6.6). Five minutes is about 9.6 MB.
- Only the overlay may use the microphone. Every other permission request is refused.
- E2E tests use Chromium's fake microphone. Marked done by the user on 2026-12-29; the check with a real one is on the phase gate checklist.
- The overlay shows "Starting microphone" until the microphone is open, then "Listening" (user decision, 2026-12-29).
