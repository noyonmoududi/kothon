---
id: P06-F03
title: Audit log
phase: "06"
status: todo
depends: [P06-F01, P01-F04]
---

# P06-F03: Audit log

**Goal:** Every tool run is recorded and viewable.

**See:** architecture 7

## Tasks
- `tool_audit` table and repo (tool, redacted args, risk, decision, result, time).
- Written for approved, denied and failed runs.
- Viewer in Commands page with filter and export. Retention follows privacy settings.

## Acceptance criteria
- [ ] Every run leaves one row.
- [ ] Arguments with secrets are redacted.

## Tests
- Repo tests and a redaction test.
