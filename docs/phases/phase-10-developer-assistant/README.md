---
phase: "10"
title: Developer assistant
milestone: M3
gate: pending
---

# Phase 10: Developer assistant

Milestone: M3 · Depends on: 09

**Goal:** Developer Mode understands a chosen project and helps explain, write, debug, test and document code, and run git and terminal help safely.

## Features

<!-- features:start -->
- [ ] [P10-F01 Developer mode and project context](F01-developer-mode-context.md) · 0/2
- [ ] [P10-F02 Code explanation](F02-code-explanation.md) · 0/1
- [ ] [P10-F03 Code generation](F03-code-generation.md) · 0/2
- [ ] [P10-F04 Bug analysis](F04-bug-analysis.md) · 0/1
- [ ] [P10-F05 Terminal assistant](F05-terminal-assistant.md) · 0/2
- [ ] [P10-F06 Git assistant](F06-git-assistant.md) · 0/3
- [ ] [P10-F07 API assistant](F07-api-assistant.md) · 0/2
- [ ] [P10-F08 Documentation generator](F08-documentation-generator.md) · 0/1
- [ ] [P10-F09 Test assistant](F09-test-assistant.md) · 0/2
<!-- features:end -->

## Phase is done when
- A project can be selected and its context is used by every developer feature.
- Secrets never enter prompts.
- Terminal and git actions that change anything need approval.

## Manual checks (run at the phase gate)
- Open a real project, ask for explanations and a bug fix, generate a test, have it propose a commit message, and try to make it read `.env`.

## Milestone gate
**M3 Developer Assistant gate.** Phase 10 done and gated, EV-11 passing with no secret leaks, and no open S1 or S2 bugs.
