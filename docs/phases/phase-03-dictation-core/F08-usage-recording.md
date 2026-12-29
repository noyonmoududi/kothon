---
id: P03-F08
title: Usage recording
phase: "03"
status: todo
depends: [P03-F01]
---

# P03-F08: Usage recording

**Goal:** Every provider call is recorded without content so statistics and quotas can be built later.

**See:** architecture 6.1 and 7

## Tasks
- One shared wrapper around provider and AI calls writing `usage_events` (provider, model, kind, tokens or seconds, ok, latency).
- Never store audio, text or keys.
- A repo with aggregate queries by day and provider for later phases.

## Acceptance criteria
- [ ] Every dictation produces usage rows with the right provider and result.
- [ ] No content is stored in `usage_events`.

## Tests
- Wrapper tests including the failure path.
