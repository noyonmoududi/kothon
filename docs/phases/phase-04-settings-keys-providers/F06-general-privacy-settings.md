---
id: P04-F06
title: General and privacy settings
phase: "04"
status: done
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
- [x] Turning history off stops saving new rows.
- [x] Retention deletes old rows.
- [x] Clear all data removes every user table and confirms.

## Tests
- Retention job tests with a fake clock.

## Notes
- User decisions (2026-12-31): with the overlay off, failures still show. The notifications switch is saved but nothing sends one yet. The context source switches exist now, all off.
- Retention runs at startup, hourly and when the period changes. Shortening it asks first. 0 keeps history for good, which is the default.
- Clear all data drops every table, migrates again and rewrites the file, so keys, custom providers, usage and settings go too. The log file stays (it holds no text or keys).
