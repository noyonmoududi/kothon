---
id: P04-F03
title: Model selection
phase: "04"
status: todo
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
- [ ] An invalid model shows a clear error, not a crash.

## Tests
- Tests that providers read models from settings.
