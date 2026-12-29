---
id: P08-F01
title: Automation safety layer
phase: "08"
status: todo
depends: [P06-F02, P06-F03]
evals: [EV-07]
---

# P08-F01: Automation safety layer

**Goal:** Shared guards that all file and input tools use.

**See:** `.claude/rules/security.md`

## Tasks
- Allowed folders setting and a path guard (normalize, resolve symlinks, reject traversal, blocked locations).
- Dry-run support in `preview`. Undo records where possible.
- Rate limit on repeated destructive requests.

## Acceptance criteria
- [ ] Paths outside allowed folders are refused.
- [ ] Credential files and key storage are always blocked.

## Tests
- Path guard tests with traversal and symlink fixtures.

## AI evals
Add cases and suite for EV-07, run `/ai-eval`. Not done until every hard gate passes.
