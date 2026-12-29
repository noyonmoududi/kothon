---
id: P06-F04
title: Command mode and intent router
phase: "06"
status: todo
depends: [P06-F01, P03-F06]
evals: [EV-06]
---

# P06-F04: Command mode and intent router

**Goal:** A command hotkey turns speech into a tool call.

## Tasks
- Command hotkey and pipeline: STT, router prompt with structured output (tool, args, confidence), registry run.
- Low confidence or unknown intent asks the user instead of guessing.
- English and Bangla utterances. Router never calls a tool that is not in the registry.

## Acceptance criteria
- [ ] EV-06 hard gates pass.
- [ ] Unknown commands produce a clarification, not an action.

## Tests
- Router parsing tests with malformed output.

## AI evals
Add cases and suite for EV-06, run `/ai-eval`. Not done until every hard gate passes.
