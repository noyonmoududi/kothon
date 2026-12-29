---
id: P01-F01
title: Single instance and app lifecycle
phase: "01"
status: done
depends: []
---

# P01-F01: Single instance and app lifecycle

**Goal:** Only one Kothon runs. A second launch brings the first one forward.

**See:** architecture 3

## Tasks
- Request the single-instance lock. On a second launch, show and focus the main window of the first.
- Support a `--hidden` start argument (used by autostart).
- Lifecycle: ready, window-all-closed (stay alive), before-quit cleanup hooks for later services.

## Acceptance criteria
- [x] A second launch focuses the first instance and exits.
- [x] Starting with `--hidden` does not show a window.
- [x] Closing all windows does not quit the app.

## Tests
- E2E test for the second-launch behavior.

## Notes
- No packages added. Logic is in `src/main/lifecycle.ts`. Register cleanup with `onBeforeQuit`.
- A second launch with `--hidden` shows nothing, so autostart never brings the window up.
- There is no way to quit from the UI until the tray (P01-F02). Stop a dev run with Ctrl+C.
