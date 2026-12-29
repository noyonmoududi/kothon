---
id: P02-F03
title: Overlay window
phase: "02"
status: todo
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
- [ ] Focus stays in the active app while the overlay shows.
- [ ] The overlay follows the cursor to the other display.
- [ ] Status changes are announced by the live region.

## Tests
- E2E test that the overlay window is non-focusable.
- Timing test for show latency in a dev build.
