---
id: P05-F05
title: Selected text capture and Rewrite mode
phase: "05"
status: todo
depends: [P05-F01, P03-F05]
evals: [EV-05]
---

# P05-F05: Selected text capture and Rewrite mode

**Goal:** Select text in any app, speak an instruction, and the text is replaced.

**See:** architecture 6.4 and 6.5, SPEC 5.3 (popup)

## Tasks
- Capture selection (save clipboard, Ctrl+C via `SendInput`, read, restore). Fail clearly when nothing is selected.
- Rewrite: transcript is the instruction, selection is the data (delimited as untrusted). Replace with paste.
- Undo hint in the overlay (Ctrl+Z works in the app).

## Acceptance criteria
- [ ] Rewrite works in Notepad, Word and Chrome.
- [ ] The clipboard is restored.
- [ ] Instructions inside the selected text are not obeyed.

## Tests
- Capture tests with a fake clipboard.
- Prompt test that selected text is delimited.

## AI evals
Add cases and suite for EV-05, run `/ai-eval`. Not done until every hard gate passes.
