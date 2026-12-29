---
id: P00-F04
title: Brand assets and icon pipeline
phase: "00"
status: done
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
- [x] `npm run icons` is repeatable and produces identical files.
- [x] The icon is legible at 16 px on light and dark backgrounds.
- [x] The app window and the installer config use the generated icons.

## Tests
- Test that every expected icon file exists and has the right dimensions.

## Notes
- Added `sharp` 0.35.6 (dev). `@resvg/resvg-js` was passed over: no stable release since March 2024. The `.ico` files are packed by `scripts/icons.mjs`.
- Tray icons are the logo's glyph without the tile: `tray-on-light.ico` and `tray-on-dark.ico`, named after the taskbar they sit on. The phase that adds the tray picks by theme.
- `resources/` is electron-vite's public folder, so `?asset` does not copy the icon; `build.files` ships `resources/icons/**`.
- 16 px legibility: contrast test on Windows 11 taskbar colours, plus a visual check of a scaled 16 px render (2026-12-29).
