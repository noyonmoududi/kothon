---
id: P04-F03
title: Model selection
phase: "04"
status: in-progress
depends: [P04-F02]
---

# P04-F03: Model selection

**Goal:** Choose the model per task (speech, text AI, Live, embeddings) without code changes.

**See:** SPEC 8

## Tasks
- Models settings group: for each task, provider and free-text model name with a sensible default list.
- The AI client and providers read the model from settings on every call.
- Validation message when a model name is rejected by the provider.

## Acceptance criteria
- [ ] Changing the text AI model is used by the next request.
- [x] An invalid model shows a clear error, not a crash.

## Tests
- Tests that providers read models from settings.

## Notes

- Defaults chosen by the user: text AI `gemini-3.5-flash-lite`, Live `gemini-live-1`, embeddings `gemini-embedding-2`.
- The first criterion is ticked by P05-F01, which builds the AI client and must read `textModel` on every call.
- The Models page warns on save only when the provider rejects the name. Deepgram and custom servers are not checked until a dictation. Text AI, Live and embeddings have no client yet, so they are not checked.
