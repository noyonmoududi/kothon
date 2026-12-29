---
id: P08-F08
title: Context awareness
phase: "08"
status: todo
depends: [P08-F01, P04-F06]
---

# P08-F08: Context awareness

**Goal:** Let commands use the active app, selection and clipboard when the user allows it.

**See:** architecture 6.5

## Tasks
- Read the active window title and process on demand only.
- Context sources are individually enabled in privacy settings. Everything is passed as delimited untrusted data.
- Show in the overlay which context was used.

## Acceptance criteria
- [ ] Disabled sources are never read.
- [ ] Used context is visible to the user.

## Tests
- Context gate tests.
