---
id: P04-F06
title: General and privacy settings
phase: "04"
status: todo
depends: [P01-F05, P03-F07]
---

# P04-F06: General and privacy settings

**Goal:** Everyday and privacy controls in one place.

**See:** SPEC 1 and 6

## Tasks
- General: theme, autostart, close-to-tray, overlay, notifications.
- Privacy: history on or off, retention days, clear all data (typed confirmation), context sources allowed.
- Retention job that deletes expired history.

## Acceptance criteria
- [ ] Turning history off stops saving new rows.
- [ ] Retention deletes old rows.
- [ ] Clear all data removes every user table and confirms.

## Tests
- Retention job tests with a fake clock.
