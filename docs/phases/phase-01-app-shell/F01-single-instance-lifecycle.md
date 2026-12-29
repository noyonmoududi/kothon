---
id: P01-F01
title: Single instance and app lifecycle
phase: "01"
status: todo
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
- [ ] A second launch focuses the first instance and exits.
- [ ] Starting with `--hidden` does not show a window.
- [ ] Closing all windows does not quit the app.

## Tests
- E2E test for the second-launch behavior.
