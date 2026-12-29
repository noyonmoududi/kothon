---
id: P01-F03
title: Close to tray and autostart
phase: "01"
status: todo
depends: [P01-F04, P01-F02]
---

# P01-F03: Close to tray and autostart

**Goal:** The close button and Windows sign-in behave as the user configured.

**See:** SPEC 6

## Tasks
- If "keep running in tray" is on, closing the window hides it. If off, closing quits the app.
- "Start with Windows" uses the login item settings and starts with `--hidden`.
- Both settings are stored through the settings repo and applied immediately.

## Acceptance criteria
- [ ] With the setting on, closing hides to tray and the hotkey service (later) stays alive.
- [ ] With it off, closing quits.
- [ ] Autostart toggles correctly and survives an update of the app path.

## Tests
- Unit test for the close handler logic.
- Manual check: sign out and in with autostart on.
