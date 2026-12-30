---
id: P03-F07
title: Dictation history and page
phase: "03"
status: in-progress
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
- [x] History persists across restarts.
- [x] Search is instant with 5,000 rows.
- [x] Delete and clear all really remove the rows.

## Tests
- Repo tests including search on a 5,000-row fixture.

## Notes
- The History page is the Library page. Home shows the newest result. No new packages.
- Migration `002_dictations.sql`, repo in `db/repos/dictations.ts`, schemas in `shared/history.ts`.
- Search matches the text, case ignored for English letters. The list shows 50 and offers "Show more". Copying goes through main.
- History is always on. The on/off and retention settings are P04-F06.
- All boxes are proven by tests. Set `status: done` once P03-F06 is done: the sync script requires that.
