---
id: P01-F05
title: Main window shell
phase: "01"
status: done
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
- [x] Home, History and Settings each open with a clean empty state in light and dark.
- [x] The theme persists and follows the OS in system mode.
- [x] A thrown render error shows the error boundary, not a blank window.

## Tests
- Renderer tests for nav and theme.
- E2E test that opens each page.

## Notes
- Added dev packages `jsdom` 31.3.0, `@testing-library/react` 16.3.3, `@testing-library/dom` 10.4.2. Renderer tests: `tests/renderer/`.
- Theme: main sets `nativeTheme.themeSource` from the stored setting, so renderers only follow `prefers-color-scheme`.
- Settings > General holds the theme control. The other settings tabs are empty states.
- Changed shadcn `command.tsx`: its dialog title sat outside the dialog, leaving a hidden heading on every page.
- Lean design (2027-01-01): this was built with eight nav items, a mode chip and a top bar hotkey button, and History is still named Library. The code does not match SPEC 5.1 yet.
