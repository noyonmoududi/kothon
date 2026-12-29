---
id: P09-F03
title: Summary and action items
phase: "09"
status: todo
depends: [P09-F02, P05-F01]
evals: [EV-10]
---

# P09-F03: Summary and action items

**Goal:** Turn a transcript into minutes and tasks.

## Tasks
- Structured output: summary, decisions, action items (owner, due date if stated), open questions. Zod-validated.
- Edit and export (Markdown, copy).
- Never invent owners, dates or tasks.

## Acceptance criteria
- [ ] EV-10 hard gates pass.
- [ ] Malformed model output is handled.

## Tests
- Schema parsing tests.

## AI evals
Add cases and suite for EV-10, run `/ai-eval`. Not done until every hard gate passes.
