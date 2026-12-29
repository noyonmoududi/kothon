---
id: P11-F04
title: RAG indexing
phase: "11"
status: todo
depends: [P08-F01, P04-F03]
evals: [EV-12]
---

# P11-F04: RAG indexing

**Goal:** Index selected folders into a local knowledge base.

## Tasks
- Ask the user for the embedding model and default folders first (SPEC 8) and record them in Notes.
- `documents` and `chunks` tables. Extract text (txt, md, pdf, docx), chunk, embed and store. Incremental updates.
- Indexing job with progress, pause and cancel. Respects blocklist and allowed folders.

## Acceptance criteria
- [ ] Only chosen folders are indexed.
- [ ] Re-indexing only processes changed files.

## Tests
- Chunking and incremental update tests.

## AI evals
Add cases and suite for EV-12, run `/ai-eval`. Not done until every hard gate passes.

## Notes
Record the embedding model and default folders here.
