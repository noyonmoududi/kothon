---
id: P01-F02
title: Tray icon and menu
phase: "01"
status: todo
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
- [ ] The tray shows the correct icon for the current system theme.
- [ ] Every menu item that is enabled does what it says.
- [ ] Quit is the only way to exit the app.

## Tests
- Unit test for menu construction from app state.
