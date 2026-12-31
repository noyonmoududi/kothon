---
id: P05-F01
title: Mode engine and AI client
phase: "05"
status: done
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
- [x] Switching mode changes the next dictation.
- [x] A forced AI failure inserts the raw transcript.
- [x] Prompts are in files with a version string.
- [x] Changing the text AI model is used by the next request.

## Tests
- Pipeline tests with a fake AI client: success, timeout, malformed output.

## Notes
- Modes after this feature: Dictation, Smart English, Professional, Bangla to English and Translate (user choice). Their prompts are starters (version 1) without evals; F02, F03 and F04 tune and evaluate them. Rewrite and Summarize arrive with F05 and F06.
- One request per dictation, 15 s timeout, no retry, answer checked as JSON `{ text }`. `temperature` is not sent: current Gemini models ignore it.
- After a failure the transcript is inserted with the light punctuation of Dictation mode, the history says `dictation`, and the overlay says so even when it is turned off.
- The mode is read when the recording ends, so it can still be changed while listening. The overlay chip goes to the next mode on a click (the window takes no focus, so no menu).
- The text AI uses the key of the Gemini speech provider. Per-mode hotkeys are unset by default and pause with the main hotkey.
- No packages were added.
