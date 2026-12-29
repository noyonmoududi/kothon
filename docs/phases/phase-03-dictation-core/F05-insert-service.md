---
id: P03-F05
title: Insert service (paste, type, clipboard)
phase: "03"
status: todo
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
- [ ] Bangla and emoji text pastes correctly in Notepad, Word, Chrome, VS Code and Teams or Slack.
- [ ] The old clipboard is restored in paste mode.
- [ ] An elevated window gets the clipboard fallback and a message.

## Tests
- Insert service tests with a fake clipboard and fake `SendInput`.
- Bangla and emoji round trip.
