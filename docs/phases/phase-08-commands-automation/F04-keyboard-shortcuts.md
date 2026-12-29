---
id: P08-F04
title: Keyboard shortcut automation
phase: "08"
status: todo
depends: [P08-F01]
---

# P08-F04: Keyboard shortcut automation

**Goal:** Send keyboard shortcuts to the active app.

## Tasks
- Tool `press_keys` (risk `destructive`: always confirmed with the exact keys shown).
- Allow-list of safe key combos for the "don't ask again" exception (none by default).
- Cannot target elevated windows.

## Acceptance criteria
- [ ] Every use shows the exact keys before running.
- [ ] Blocked combos (for example Alt+F4 on the app itself) are refused.

## Tests
- Key parser tests.
