---
id: P04-F05
title: Hotkey, language and output settings
phase: "04"
status: done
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
- [x] A new hotkey works immediately without a restart.
- [x] Output and language settings change the next dictation.
- [x] Conflicts are reported.

## Tests
- Hotkey validation tests.
- E2E test changing output mode.

## Notes
- Only the dictation hotkey has a recorder: per-mode hotkeys come with P05-F01 and the command hotkey with P06-F04. `HotkeyRecorder` is reusable for both.
- The mixed-language policy waits for the open decision in SPEC section 8, needed by P05-F04.
- A key another app holds is refused before it is saved (`hotkey:set`), so the old hotkey keeps working. Ctrl+A, C, V, X, Y, Z and Alt+F4 are refused too.
- No package was added.
