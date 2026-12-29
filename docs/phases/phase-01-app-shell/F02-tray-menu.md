---
id: P01-F02
title: Tray icon and menu
phase: "01"
status: done
depends: [P01-F01, P00-F04]
---

# P01-F02: Tray icon and menu

**Goal:** A tray icon with a menu that is the control center while the window is closed.

**See:** SPEC 5

## Tasks
- Tray icon (light and dark variants) with a status tooltip: Running or Paused.
- Menu: Open Kothon, Start listening (disabled until P03), Mode submenu (disabled until P05), Pause/Resume hotkey, Settings, Quit.
- Double-click opens the main window. The menu has no Clear or debug items.

## Acceptance criteria
- [x] The tray shows the correct icon for the current system theme.
- [x] Every menu item that is enabled does what it says.
- [x] Quit is the only way to exit the app.

## Tests
- Unit test for menu construction from app state.

## Notes
- No packages added. `src/main/tray.ts`. `isPaused()` is there for the hotkey service (P02).
- Start listening and Mode stay disabled until P03 and P05.
- The default application menu is removed (except in `npm run dev`), so its Exit item is gone.
- Manual check by the user, 2026-12-29: icon visible, double-click, menu items and Quit worked.
