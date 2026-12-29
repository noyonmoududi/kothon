---
id: P02-F05
title: Audio transport, limits and errors
phase: "02"
status: in-progress
depends: [P02-F04]
---

# P02-F05: Audio transport, limits and errors

**Goal:** Finished audio reaches main safely and edge cases are handled.

**See:** `.claude/rules/security.md`

## Tasks
- Send the finished audio to main as an `ArrayBuffer` through a validated IPC channel. Keep it in memory only.
- Ignore recordings under 300 ms. Stop at 5 minutes with a message.
- Clear overlay errors for permission denied and no device.
- Debug-only action to write the last recording to a temp WAV.

## Acceptance criteria
- [x] Audio is never written to disk outside the debug action.
- [x] Taps under 300 ms produce no request.
- [x] Denied permission and no device show clear errors.

## Tests
- IPC payload validation tests.
- Length limit tests.

## Notes
- The 300 ms rule uses how long the user was listening, not the captured length: the microphone takes 170 to 340 ms to open, so a real short press holds less audio.
- The debug action is a tray item, only in unpackaged builds. It writes `kothon-last-recording.wav` to the temp folder.
- Audio is accepted from the overlay window only. Messages to the overlay are queued while it loads.
- All criteria are met. The status stays `in-progress` only because P02-F04 waits for its manual check.
