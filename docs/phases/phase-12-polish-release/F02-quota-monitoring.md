---
id: P12-F02
title: API quota monitoring
phase: "12"
status: todo
depends: [P12-F01]
---

# P12-F02: API quota monitoring

**Goal:** Warn before limits are hit.

## Tasks
- Per-provider limits set by the user (calls or cost per day or month).
- Warnings at 80% and 100% (toast and Home). Optional hard stop or fallback to the next provider.
- Use provider rate-limit errors as a signal.

## Acceptance criteria
- [ ] Reaching a limit warns and applies the chosen behavior.

## Tests
- Limit logic tests with a fake clock.
