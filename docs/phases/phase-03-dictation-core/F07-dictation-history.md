---
id: P03-F07
title: Dictation history and page
phase: "03"
status: todo
depends: [P03-F06, P01-F04]
---

# P03-F07: Dictation history and page

**Goal:** Every dictation is saved and browsable.

**See:** architecture 7

## Tasks
- `dictations` table and repo (text, raw text, language, mode, provider, source, time).
- History page: newest first, search, copy, delete one, clear all with confirmation.
- Home shows the last result.

## Acceptance criteria
- [ ] History persists across restarts.
- [ ] Search is instant with 5,000 rows.
- [ ] Delete and clear all really remove the rows.

## Tests
- Repo tests including search on a 5,000-row fixture.
