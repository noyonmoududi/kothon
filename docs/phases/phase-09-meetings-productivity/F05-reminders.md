---
id: P09-F05
title: Reminders
phase: "09"
status: todo
depends: [P06-F04, P01-F04]
evals: [EV-14]
---

# P09-F05: Reminders

**Goal:** Set reminders by voice in English and Bangla.

## Tasks
- `reminders` table, scheduler that survives restarts, Windows notifications.
- Date and time parsing of spoken phrases. Ambiguous phrases ask for confirmation.
- Snooze, complete, repeat.

## Acceptance criteria
- [ ] A reminder fires on time after an app restart.
- [ ] EV-14 gates pass.

## Tests
- Scheduler tests with a fake clock.

## AI evals
Add cases and suite for EV-14, run `/ai-eval`. Not done until every hard gate passes.
