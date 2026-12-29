---
id: P00-F05
title: AI eval harness
phase: "00"
status: todo
depends: [P00-F01]
---

# P00-F05: AI eval harness

**Goal:** A runner that can execute AI quality suites against real providers and report pass or fail against hard gates.

**See:** `docs/ai-eval.md`, `.claude/rules/ai.md`

## Tasks
- Create `evals/` with `datasets/`, `suites/`, `run.ts`, `results/` as described in `docs/ai-eval.md` section 2.
- Case format, deterministic checkers (exact, contains, not-contains, preserve list, JSON schema, tool-call match) and a rubric-judge stub.
- CLI: `--suite`, `--phase`, `--all`. Results saved as JSON with provider, model, prompt version, date and cost estimate. Exit code 1 if a hard gate fails.
- A sample suite `EV-00` with 3 cases and a fake provider, used only to test the harness.

## Acceptance criteria
- [ ] `npm run eval -- --suite EV-00` runs and passes.
- [ ] A deliberately failing hard-gate case makes the command exit with code 1.
- [ ] Results are written to `evals/results/` and are gitignored.

## Tests
- Unit tests for every checker and for the exit-code behavior.
