---
id: P12-F08
title: Performance budget
phase: "12"
status: todo
depends: [P03-F06]
---

# P12-F08: Performance budget

**Goal:** Meet the targets in SPEC 7 and keep them.

**See:** SPEC 7

## Tasks
- Measure overlay show time, hotkey to first audio, idle memory and CPU, startup time.
- Fix regressions: lazy-load pages and services, remove polling.
- Add a repeatable measure script and record results in Notes.

## Acceptance criteria
- [ ] Overlay shows within 150 ms.
- [ ] Idle memory is under 200 MB and idle CPU near zero.

## Tests
- Measure script run recorded in Notes.
