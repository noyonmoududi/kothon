---
id: P02-F02
title: Hold-to-talk and combined mode
phase: "02"
status: done
depends: [P02-F01]
---

# P02-F02: Hold-to-talk and combined mode

**Goal:** Hold the key to talk, release to stop, or use both behaviors together.

**See:** `.claude/rules/electron.md`

## Tasks
- Add `uiohook-napi` for key down and key up. Ignore key repeat.
- Modes: `hold`, `toggle`, `both`. In `both`, a tap toggles and holding longer than 450 ms is push-to-talk.
- If the hook fails to load, fall back to toggle mode and show a message.

## Acceptance criteria
- [x] Hold mode records only while the key is down.
- [x] In `both`, a quick tap toggles and a long press is push-to-talk.
- [x] A hook load failure falls back to toggle.

## Tests
- State machine tests for hold, tap and long press timing.
- Manual check in three apps.

## Notes
- The mode is the `recordingMode` setting, default `toggle`. The settings UI is P04-F05.
- `uiohook-napi` runs only in `hold` and `both`. `globalShortcut` stays registered so the key does not reach the active app.
- Modifiers are read with `GetAsyncKeyState`: the hook's own flags missed an injected Ctrl.
- Toggle mode ignores key repeat by waiting for the release.
