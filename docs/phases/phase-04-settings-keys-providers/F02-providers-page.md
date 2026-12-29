---
id: P04-F02
title: Providers and keys page
phase: "04"
status: todo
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
- [ ] A wrong key shows an auth error. A correct key shows a success.
- [ ] Reordering changes which provider answers first.
- [ ] The key input never shows a saved key.

## Tests
- Renderer tests for the dialog and reorder.
- E2E test with the mock provider.
