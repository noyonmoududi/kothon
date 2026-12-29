---
id: P12-F07
title: Error states and accessibility
phase: "12"
status: todo
depends: [P01-F05]
---

# P12-F07: Error states and accessibility

**Goal:** The app is usable and understandable when things go wrong, for everyone.

**See:** `.claude/rules/frontend.md`

## Tasks
- Audit every error message for plain wording and a next step.
- Keyboard navigation, focus order, visible focus, ARIA, contrast in both themes, reduced motion.
- Screen reader pass on the main window and the confirm window.

## Acceptance criteria
- [ ] The whole app works by keyboard alone.
- [ ] Contrast checks pass in both themes.

## Tests
- Automated accessibility checks in E2E tests.
