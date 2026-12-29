---
id: P06-F01
title: Tool registry and risk policy
phase: "06"
status: todo
depends: [P05-F01]
---

# P06-F01: Tool registry and risk policy

**Goal:** One registry for everything the assistant can do, with a risk level on every tool.

**See:** architecture 6.3

## Tasks
- `ToolDefinition` with Zod input schema, description, `preview(args)`, risk level and scopes.
- Registry API: register, list, get, run. All execution goes through `run`.
- Policy function mapping risk to behavior as in architecture 6.3, including `blocked`.

## Acceptance criteria
- [ ] A tool without a risk level cannot register.
- [ ] `blocked` tools never run.
- [ ] Invalid arguments are rejected before any execution.

## Tests
- Registry and policy unit tests.
