---
id: P00-F04
title: Brand assets and icon pipeline
phase: "00"
status: todo
depends: [P00-F01]
---

# P00-F04: Brand assets and icon pipeline

**Goal:** App and tray icons are generated from `resources/logo.svg`, never edited by hand.

**See:** SPEC 2

## Tasks
- `scripts/icons.mjs` and `npm run icons`: produce `.ico`, PNG sizes 16 to 512, and light and dark tray icons.
- Wire the icons into the window, the tray (later phases) and the electron-builder config.
- Commit the generated icons so a clean clone does not need the script to run.

## Acceptance criteria
- [ ] `npm run icons` is repeatable and produces identical files.
- [ ] The icon is legible at 16 px on light and dark backgrounds.
- [ ] The app window and the installer config use the generated icons.

## Tests
- Test that every expected icon file exists and has the right dimensions.
