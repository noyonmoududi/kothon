---
id: P08-F06
title: File search
phase: "08"
status: todo
depends: [P08-F01]
---

# P08-F06: File search

**Goal:** Find files by name or content in allowed folders.

## Tasks
- Tool `find_files` (`read`): name, extension, modified date, simple content search.
- Result limit and a cancel. Never searches outside allowed folders.
- Results list with Open and Reveal actions.

## Acceptance criteria
- [ ] Search finds a known fixture file in under 2 seconds.
- [ ] Blocked folders return nothing.

## Tests
- Search tests on a fixture tree.
