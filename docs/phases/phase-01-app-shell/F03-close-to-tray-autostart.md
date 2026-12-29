---
id: P01-F03
title: Close to tray and autostart
phase: "01"
status: in-progress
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
- [x] With the setting on, closing hides to tray and the hotkey service (later) stays alive.
- [x] With it off, closing quits.
- [ ] Autostart toggles correctly and survives an update of the app path.

## Tests
- Unit test for the close handler logic.
- Manual check: sign out and in with autostart on.

## Notes
- No packages added. Defaults: keep running in tray on, start with Windows off. Both switches are in Settings > General.
- The login item is written only by a packaged app, and again on every start so it follows the executable path.
- `package.json` sets `npmRebuild: false`: `better-sqlite3` ships N-API prebuilds. `npm run dist` builds and the packaged app starts.
- Still open: the autostart criterion needs the manual check in the phase README.
