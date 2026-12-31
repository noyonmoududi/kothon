---
id: P05-F01
title: Mode engine and AI client
phase: "05"
status: todo
depends: [P03-F06, P04-F03]
---

# P05-F01: Mode engine and AI client

**Goal:** One place that turns a transcript into final text by mode, with safe failure.

**See:** architecture 6.2, `.claude/rules/ai.md`

## Tasks
- `src/main/ai/client.ts` wrapping Gemini text calls with timeouts, structured output and usage recording.
- Mode registry (id, prompt file, input type) and the pipeline hook after STT.
- On AI failure, insert the raw text and tell the overlay. Prompts live in versioned files.
- Mode switcher in tray, overlay chip, top bar and Home. Per-mode hotkeys.

## Acceptance criteria
- [ ] Switching mode changes the next dictation.
- [ ] A forced AI failure inserts the raw transcript.
- [ ] Prompts are in files with a version string.
- [ ] Changing the text AI model is used by the next request.

## Tests
- Pipeline tests with a fake AI client: success, timeout, malformed output.
