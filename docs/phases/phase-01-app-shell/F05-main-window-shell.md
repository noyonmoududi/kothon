---
id: P01-F05
title: Main window shell
phase: "01"
status: todo
depends: [P01-F04, P00-F03]
---

# P01-F05: Main window shell

**Goal:** The real app frame: sidebar, top bar, theme, empty pages, command palette skeleton.

**See:** SPEC 5, `.claude/rules/frontend.md`

## Tasks
- Sidebar with logo, nav items for every page in SPEC section 5 (empty states), mode switcher placeholder and a status dot.
- Top bar with page title, mode chip placeholder, hotkey button placeholder.
- Theme: system, light, dark, stored in settings and applied without flash.
- Ctrl+K command palette skeleton (navigate to pages), error boundary, sonner toasts, window size and position persistence.

## Acceptance criteria
- [ ] Every nav page opens a clean empty state in light and dark.
- [ ] The theme persists and follows the OS in system mode.
- [ ] A thrown render error shows the error boundary, not a blank window.

## Tests
- Renderer tests for nav and theme.
- E2E test that opens each page.
