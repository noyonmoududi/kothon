---
id: P08-F02
title: Custom voice commands
phase: "08"
status: todo
depends: [P08-F01, P06-F04]
evals: [EV-06]
---

# P08-F02: Custom voice commands

**Goal:** Users define their own spoken commands.

## Tasks
- `voice_commands` table: name, trigger phrases (English and Bangla), steps (Zod-validated tool calls).
- Editor UI in Commands page and a test-run button.
- Each step still goes through the registry and confirmation.

## Acceptance criteria
- [ ] A custom command runs its steps in order.
- [ ] Steps needing approval ask for it.
- [ ] Invalid steps are rejected on save.

## Tests
- Schema and runner tests.

## AI evals
Add cases and suite for EV-06, run `/ai-eval`. Not done until every hard gate passes.
