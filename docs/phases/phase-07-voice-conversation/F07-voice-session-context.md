---
id: P07-F07
title: Voice selection and session context
phase: "07"
status: todo
depends: [P07-F04]
---

# P07-F07: Voice selection and session context

**Goal:** Choose the reply voice and give the session optional context.

**See:** architecture 6.5

## Tasks
- Voice list and preview from the model's available voices. Stored in settings.
- Optional context sources the user allows (current selection, clipboard, project) added to the session as delimited data.
- Memory proposals hook for P11 (placeholder).

## Acceptance criteria
- [ ] A new voice is used in the next session.
- [ ] Context is only added when allowed and is delimited.

## Tests
- Context builder tests.
