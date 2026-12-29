---
id: P09-F01
title: Meeting capture
phase: "09"
status: todo
depends: [P03-F01, P02-F04]
---

# P09-F01: Meeting capture

**Goal:** Record meeting audio with clear consent and indicator.

**See:** SPEC 7

## Tasks
- Capture microphone, and system audio where Windows allows it (loopback). Document limits in Notes.
- Persistent recording indicator and a consent reminder on start.
- Pause, resume, stop. Audio kept in memory or a temp file deleted after transcription.

## Acceptance criteria
- [ ] The indicator is visible during the whole recording.
- [ ] Temp audio is deleted after transcription.

## Tests
- Lifecycle tests with a fake capture.
