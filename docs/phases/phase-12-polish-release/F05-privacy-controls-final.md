---
id: P12-F05
title: Privacy controls review
phase: "12"
status: todo
depends: [P04-F06, P12-F03]
---

# P12-F05: Privacy controls review

**Goal:** A final pass over everything stored and sent.

**See:** `.claude/rules/security.md`

## Tasks
- A "what is stored and where" screen listing every table and setting with delete buttons.
- Export all data and delete all data.
- Review of all logs and IPC for leaks. Fix findings.

## Acceptance criteria
- [ ] Delete all leaves no user data and no secrets.
- [ ] The review found and fixed no remaining leaks.

## Tests
- Data inventory test comparing the schema to the screen.
