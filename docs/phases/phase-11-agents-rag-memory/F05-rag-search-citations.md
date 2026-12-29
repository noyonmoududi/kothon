---
id: P11-F05
title: RAG search and citations
phase: "11"
status: todo
depends: [P11-F04]
evals: [EV-12]
---

# P11-F05: RAG search and citations

**Goal:** Answer from the knowledge base with citations.

## Tasks
- Vector search plus keyword fallback, top-k retrieval.
- Answer prompt that must cite chunks and say "not found" when evidence is missing.
- Citations open the source file.

## Acceptance criteria
- [ ] EV-12 hard gate: no uncited claims.
- [ ] Unknown questions produce a refusal to guess.

## Tests
- Retrieval tests on a fixture corpus.

## AI evals
Add cases and suite for EV-12, run `/ai-eval`. Not done until every hard gate passes.
