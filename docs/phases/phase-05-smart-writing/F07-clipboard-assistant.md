---
id: P05-F07
title: Clipboard assistant
phase: "05"
status: todo
depends: [P05-F01]
---

# P05-F07: Clipboard assistant

**Goal:** Act on whatever is in the clipboard by voice.

**See:** architecture 6.5

## Tasks
- Clipboard actions: explain, summarize, translate, rewrite, fix grammar.
- Triggered from a command hotkey and the Dictate page. Reads the clipboard only on demand (no watching).
- Treat clipboard content as untrusted data.

## Acceptance criteria
- [ ] The clipboard is only read when the user asks.
- [ ] Hostile clipboard text does not change behavior (checked in EV-08 later).

## Tests
- Tests that no clipboard polling exists.
