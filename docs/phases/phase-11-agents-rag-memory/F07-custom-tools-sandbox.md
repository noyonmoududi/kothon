---
id: P11-F07
title: Custom tools and sandbox
phase: "11"
status: todo
depends: [P06-F01, P11-F01]
evals: [EV-07]
---

# P11-F07: Custom tools and sandbox

**Goal:** Users add their own tools safely.

## Tasks
- Tool definition files (JSON with schema and an HTTP or command action) validated by Zod.
- Custom tools default to `destructive` unless the user marks them lower and the action type allows it.
- Sandboxed execution: allowed hosts or commands only, timeouts, no access to secrets.

## Acceptance criteria
- [ ] An invalid tool definition is rejected.
- [ ] A custom tool cannot read keys or leave allowed hosts.

## Tests
- Validation and sandbox tests.

## AI evals
Add cases and suite for EV-07, run `/ai-eval`. Not done until every hard gate passes.
