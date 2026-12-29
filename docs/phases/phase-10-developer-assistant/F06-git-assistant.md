---
id: P10-F06
title: Git assistant
phase: "10"
status: todo
depends: [P10-F01, P06-F02]
evals: [EV-11]
---

# P10-F06: Git assistant

**Goal:** Understand and prepare git work.

## Tasks
- `read` tools: status, diff, log. Commit message generation from the diff.
- `destructive` tools: commit. Push and reset are not provided in v1.
- Redact secrets from diffs before prompting.

## Acceptance criteria
- [ ] A commit message matches the diff.
- [ ] Commit needs approval.
- [ ] No push or reset tool exists.

## Tests
- Tests on a fixture repo.

## AI evals
Add cases and suite for EV-11, run `/ai-eval`. Not done until every hard gate passes.
