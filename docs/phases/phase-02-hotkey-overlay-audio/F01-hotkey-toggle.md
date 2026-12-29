---
id: P02-F01
title: Global hotkey (toggle mode)
phase: "02"
status: done
depends: [P01-F02, P01-F04]
---

# P02-F01: Global hotkey (toggle mode)

**Goal:** A configurable global hotkey that starts and stops listening from any app.

**See:** architecture 6.4

## Tasks
- HotkeyService using `globalShortcut`. Default Ctrl+Shift+Space, configurable.
- State machine: idle, listening, processing. Ignore presses that do not fit the state.
- Detect registration conflicts and report them. Pause/Resume from the tray unregisters or ignores the key.
- On key press, remember the foreground window handle.

## Acceptance criteria
- [x] Pressing the hotkey in any app starts listening, pressing again stops.
- [x] A conflicting key shows a clear message.
- [x] Paused state ignores the key.

## Tests
- State machine unit tests with fake key events.

## Notes
- Added `koffi` 3.5.1 (foreground window handle) and `uiohook-napi` 1.5.5 (used here by the e2e test to send real key events, by P02-F02 for key up).
- The key is the `hotkey` setting. The recorder UI is P04-F05.
- A conflict shows a warning dialog. Choosing Pause then Resume in the tray tries the key again.
