---
id: P06-F05
title: Application launcher
phase: "06"
status: todo
depends: [P06-F04]
---

# P06-F05: Application launcher

**Goal:** Open installed apps by voice.

**See:** architecture 6.3

## Tasks
- Discover installed apps (Start menu shortcuts, `PowerShell Get-StartApps`) and cache them.
- Tool `open_app` (risk `write`, preview shows the resolved app). Fuzzy name matching including common Bangla and English names.
- Refresh the cache on demand.

## Acceptance criteria
- [ ] "Open Notepad" opens Notepad after confirmation.
- [ ] An ambiguous name asks which one.

## Tests
- Matching tests on a fixture app list.
