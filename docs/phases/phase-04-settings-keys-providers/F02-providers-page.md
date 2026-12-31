---
id: P04-F02
title: Providers and keys page
phase: "04"
status: done
depends: [P04-F01, P03-F01, P01-F05]
---

# P04-F02: Providers and keys page

**Goal:** Add, order, enable, test and remove providers from the UI.

**See:** SPEC 6

## Tasks
- Providers list with drag reorder (priority), enable switch, status badge and per-provider test button.
- Add provider dialog (built-in kinds and a custom OpenAI-compatible endpoint). Key input is masked and cleared after save.
- Test shows a clear result and error type. Order changes apply to the next dictation.

## Acceptance criteria
- [x] A wrong key shows an auth error. A correct key shows a success.
- [x] Reordering changes which provider answers first.
- [x] The key input never shows a saved key.

## Tests
- Renderer tests for the dialog and reorder.
- E2E test with the mock provider.

## Notes
- No new packages. Reorder uses native drag and drop, plus Move up and Move down buttons for the keyboard.
- Migration 006 seeds Gemini, Deepgram and OpenAI. A removed one can be added again, one of each. Custom providers can be added any number of times.
- A custom provider needs HTTPS (HTTP only for localhost), follows no redirects, is tested with `GET /models`, and is offered both languages because its support is unknown. To change its address or model, remove it and add it again.
- Built-in model names stay in settings until P04-F03.
- The tests use fake services. A bad and a good real key are on the phase 04 manual checks.
