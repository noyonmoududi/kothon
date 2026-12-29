---
id: P05-F08
title: Email and message assistant
phase: "05"
status: todo
depends: [P05-F03]
evals: [EV-03]
---

# P05-F08: Email and message assistant

**Goal:** Draft emails, replies and chat messages from a short spoken idea.

## Tasks
- Templates: email, reply (uses selected text as the original), short chat message.
- Tone and length options. Output goes through the normal insert service.
- Never sends anything. Drafts only.

## Acceptance criteria
- [ ] A spoken idea becomes a complete draft.
- [ ] Reply uses the selected message as context.
- [ ] Nothing is sent by the app.

## Tests
- Prompt builder tests.

## AI evals
Add cases and suite for EV-03, run `/ai-eval`. Not done until every hard gate passes.
