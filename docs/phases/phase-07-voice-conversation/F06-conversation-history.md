---
id: P07-F06
title: Conversation history
phase: "07"
status: todo
depends: [P07-F01, P01-F04]
---

# P07-F06: Conversation history

**Goal:** Conversations are saved and manageable.

**See:** architecture 7

## Tasks
- `conversations` and `messages` tables and repos. Save transcript text, never audio.
- History list with search, open, delete and clear all. Honors history and retention settings.
- Export one conversation as text.

## Acceptance criteria
- [ ] A finished conversation appears in history.
- [ ] Deleting removes the rows.
- [ ] History off stores nothing.

## Tests
- Repo tests including retention.
