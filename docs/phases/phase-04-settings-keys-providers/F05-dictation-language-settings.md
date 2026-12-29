---
id: P04-F05
title: Hotkey, language and output settings
phase: "04"
status: todo
depends: [P03-F06, P02-F02]
---

# P04-F05: Hotkey, language and output settings

**Goal:** Control how dictation is triggered, what language it expects and where text goes.

**See:** SPEC 6

## Tasks
- Hotkey recorder with conflict detection for the dictation, command and per-mode hotkeys.
- Hold, toggle or both. Output: type at cursor, clipboard, or both.
- Language: auto-detect or fixed (English, Bangla) and the mixed-language policy.

## Acceptance criteria
- [ ] A new hotkey works immediately without a restart.
- [ ] Output and language settings change the next dictation.
- [ ] Conflicts are reported.

## Tests
- Hotkey validation tests.
- E2E test changing output mode.
