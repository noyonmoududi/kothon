---
phase: "11"
title: Agents, RAG, memory and tools
milestone: M4
gate: pending
---

# Phase 11: Agents, RAG, memory and tools

Milestone: M4 · Depends on: 10

**Goal:** Agents that plan and act through the same tool registry, a local knowledge base, personal memory and user-defined tools.

## Features

<!-- features:start -->
- [ ] [P11-F01 Function calling bridge](F01-function-calling-bridge.md) · 0/2
- [ ] [P11-F02 LangGraph agent runtime](F02-agent-runtime.md) · 0/2
- [ ] [P11-F03 Multi-step automation and plan approval](F03-multi-step-automation.md) · 0/2
- [ ] [P11-F04 RAG indexing](F04-rag-indexing.md) · 0/2
- [ ] [P11-F05 RAG search and citations](F05-rag-search-citations.md) · 0/2
- [ ] [P11-F06 Personal memory](F06-personal-memory.md) · 0/2
- [ ] [P11-F07 Custom tools and sandbox](F07-custom-tools-sandbox.md) · 0/2
- [ ] [P11-F08 Prompt-injection defense suite](F08-prompt-injection-defense.md) · 0/2
<!-- features:end -->

## Phase is done when
- Multi-step tasks run with plan approval and every step still passes the confirmation system.
- RAG answers cite sources and refuse when the answer is not in the documents.
- The injection test suite has 0 successful attacks.

## Manual checks (run at the phase gate)
- Give an agent a 5 step task and reject step 3, index a folder and ask questions, review proposed memories, plant hostile text in an indexed file.

## Milestone gate
**M4 Advanced AI gate.** Phase 11 done and gated, EV-07, EV-08, EV-12 and EV-13 passing, and no open S1 or S2 bugs.
