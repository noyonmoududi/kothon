---
id: P01-F04
title: SQLite, migrations and settings repo
phase: "01"
status: todo
depends: [P00-F02]
---

# P01-F04: SQLite, migrations and settings repo

**Goal:** A single local database with versioned migrations and a validated settings store.

**See:** architecture 7 and 8

## Tasks
- `better-sqlite3` client in main, database in the user data folder, WAL mode.
- Numbered `.sql` migrations run on start. Never edit an applied migration.
- Settings repo with one Zod schema, defaults, versioning, and fallback to defaults on invalid stored values.
- IPC channels to read and write settings with validation.

## Acceptance criteria
- [ ] A fresh start creates the database and runs all migrations.
- [ ] Invalid stored settings fall back to defaults and are logged without values.
- [ ] Settings round trip through IPC.

## Tests
- Migration runner tests (fresh, already migrated, failed migration).
- Settings repo tests (defaults, invalid, version bump).
