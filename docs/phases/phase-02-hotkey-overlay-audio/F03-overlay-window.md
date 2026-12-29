---
id: P02-F03
title: Overlay window
phase: "02"
status: done
depends: [P02-F01, P00-F03]
---

# P02-F03: Overlay window

**Goal:** A floating pill that shows state without ever taking focus.

**See:** architecture 3, SPEC 5

## Tasks
- Frameless, transparent, always-on-top window with `focusable: false`, shown with `showInactive()`.
- Position bottom-center of the display that has the cursor.
- States: Listening, Processing, Done, Error. Mode, language and provider chips as placeholders.
- ARIA live region for status text. Visible within 150 ms of the hotkey.

## Acceptance criteria
- [x] Focus stays in the active app while the overlay shows.
- [x] The overlay follows the cursor to the other display.
- [x] Status changes are announced by the live region.

## Tests
- E2E test that the overlay window is non-focusable.
- Timing test for show latency in a dev build.

## Notes
- The window is created hidden at startup. Measured 14 to 37 ms from a real key press to the first paint once the app has settled; a press while the windows still load took 365 ms.
- "Follows the cursor" is unit tested with two fake displays. Marked done by the user on 2026-12-29; the two-display check was not run at the gate (only one display).
