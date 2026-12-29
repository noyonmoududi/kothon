---
id: P04-F04
title: Audio settings (microphone)
phase: "04"
status: todo
depends: [P02-F04]
---

# P04-F04: Audio settings (microphone)

**Goal:** Pick the microphone and see that it works.

**See:** SPEC 6

## Tasks
- List input devices and let the user choose one. Handle hot-plug and a removed device.
- Level meter and a short test recording.
- Echo cancellation toggle.

## Acceptance criteria
- [ ] Switching microphone takes effect on the next recording.
- [ ] Unplugging the selected device falls back to default with a message.

## Tests
- Device selection logic tests with fake devices.
