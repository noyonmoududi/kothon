---
phase: "01"
title: App shell
milestone: M1
gate: pending
---

# Phase 01: App shell

Milestone: M1 · Depends on: 00

**Goal:** Kothon lives in the tray, survives closing the window, and has the real navigation, theme and database foundation.

## Features

<!-- features:start -->
- [x] [P01-F01 Single instance and app lifecycle](F01-single-instance-lifecycle.md) · 3/3
- [x] [P01-F02 Tray icon and menu](F02-tray-menu.md) · 3/3
- [x] [P01-F03 Close to tray and autostart](F03-close-to-tray-autostart.md) · 3/3
- [x] [P01-F04 SQLite, migrations and settings repo](F04-sqlite-settings.md) · 3/3
- [x] [P01-F05 Main window shell](F05-main-window-shell.md) · 3/3
- [x] [P01-F06 Logging and redaction](F06-logging.md) · 2/2
<!-- features:end -->

## Phase is done when
- The app starts hidden on login when autostart is on, stays alive with the window closed, and quits only from the tray.
- Settings persist across restarts and invalid stored values fall back to defaults.
- Every nav page opens a clean empty state in both themes.

## Manual checks (run at the phase gate)
- Sign out and in with autostart on, close and reopen from the tray, change theme, restart.
- P01-F03 (autostart): run `npm run dist` and install `dist/Kothon Setup 0.1.0.exe`. In Settings > General turn on "Start with Windows". Sign out and in: Kothon is in the tray with no window. Task Manager > Startup apps lists Kothon once. Turn the switch off, sign out and in: Kothon does not start. (Confirmed by the user 2026-12-29.)
