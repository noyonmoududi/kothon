---
id: P09-F02
title: Chunked transcription and audio file import
phase: "09"
status: todo
depends: [P09-F01, P03-F06]
evals: [EV-01]
---

# P09-F02: Chunked transcription and audio file import

**Goal:** Transcribe long recordings and imported files reliably.

## Tasks
- Split into chunks with ffmpeg, transcribe through the fallback chain, merge in order with timestamps.
- Import: drag and drop audio and video files (mp3, wav, m4a, mp4, webm). Progress and cancel.
- Resume after a failed chunk.

## Acceptance criteria
- [ ] A 60 minute file transcribes in order.
- [ ] A failed chunk retries or reports clearly.

## Tests
- Chunking and merge tests.

## AI evals
Add cases and suite for EV-01, run `/ai-eval`. Not done until every hard gate passes.
