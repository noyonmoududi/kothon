---
id: P01-F06
title: Logging and redaction
phase: "01"
status: todo
depends: [P01-F01]
---

# P01-F06: Logging and redaction

**Goal:** Useful logs that can never leak secrets or content.

**See:** `.claude/rules/security.md`

## Tasks
- `electron-log` with rotation and levels. Log file in the user data folder.
- A redaction helper that removes API keys, bearer tokens and long free text. All logging goes through it.
- A debug flag (off by default) for extra detail, still redacted.

## Acceptance criteria
- [ ] Logs rotate and stay under the size cap.
- [ ] Keys, tokens and transcript-like text never appear in log output in tests.

## Tests
- Redaction unit tests with realistic key and token shapes.
