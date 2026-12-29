---
id: P02-F05
title: Audio transport, limits and errors
phase: "02"
status: todo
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
- [ ] Audio is never written to disk outside the debug action.
- [ ] Taps under 300 ms produce no request.
- [ ] Denied permission and no device show clear errors.

## Tests
- IPC payload validation tests.
- Length limit tests.
