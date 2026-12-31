---
id: P04-F04
title: Audio settings (microphone)
phase: "04"
status: done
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
- [x] Switching microphone takes effect on the next recording.
- [x] Unplugging the selected device falls back to default with a message.

## Tests
- Device selection logic tests with fake devices.

## Notes
- No new packages. The device is stored as id plus name, so it is found again if Chromium changes the id. An unplugged choice is kept and used again when it returns.
- The main window may now use the microphone, for the test on the Audio page. The test recording stays in memory.
- Unplugging during a recording still ends it with an error; the next one uses the default.
- Criteria are proved with fake devices (`tests/e2e/audio.spec.ts`, `tests/unit/audio-input.test.ts`). A real unplug is a manual check in the phase README.
- Also fixed: the clipboard notice hid the recording note, and `Progress` gave screen readers no value.
