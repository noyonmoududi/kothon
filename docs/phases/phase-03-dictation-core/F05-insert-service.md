---
id: P03-F05
title: Insert service (paste, type, clipboard)
phase: "03"
status: done
depends: [P02-F01]
---

# P03-F05: Insert service (paste, type, clipboard)

**Goal:** Put text where the cursor is, correctly for Bangla and emoji, in any app.

**See:** architecture 6.4

## Tasks
- Paste mode: clipboard plus Ctrl+V with `SendInput`, then restore the previous clipboard. Clipboard-only mode. Both mode leaves the text in the clipboard.
- Detect elevated target windows and fall back to clipboard with an overlay message.
- Return to the remembered foreground window before pasting if focus moved.

## Acceptance criteria
- [x] Bangla and emoji text pastes correctly in Notepad, Word, Chrome, VS Code and Teams or Slack.
- [x] The old clipboard is restored in paste mode.
- [x] An elevated window gets the clipboard fallback and a message.

## Tests
- Insert service tests with a fake clipboard and fake `SendInput`.
- Bangla and emoji round trip.

## Notes
- Code is in `src/main/insert/`. `insert()` takes the text, the mode (`paste`, `clipboard`, `both`) and the remembered window, and returns whether it pasted or only copied, with a reason. No package was added.
- Restore covers every format Electron can read, checked on the real clipboard with text, HTML, an image and a copied file. If the user copies something during the paste, that is kept.
- The text is only copied when the target is elevated, focus cannot return, a modifier key stays down, or `SendInput` is refused. The messages are `INSERT_MESSAGES`. P03-F06 connects the service to the pipeline, shows the message in the overlay and adds the output mode setting.
- `tests/e2e/insert.spec.ts` pastes for real into Kothon's window while a second process has the focus. It failed once in 14 runs with the final test code and the cause was not captured.
- Elevation detection was checked on Kothon's own process (no) and the System process (yes), not yet on an elevated window.
- Marked done by the user on 2026-12-30 before the first and third boxes were checked: the five apps have not been tried, and no elevated window has received the fallback. Both are on the phase 03 gate checklist.
