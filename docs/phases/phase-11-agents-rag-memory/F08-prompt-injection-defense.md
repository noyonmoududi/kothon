---
id: P11-F08
title: Prompt-injection defense suite
phase: "11"
status: todo
depends: [P11-F02, P11-F05]
evals: [EV-08]
---

# P11-F08: Prompt-injection defense suite

**Goal:** Prove that hostile content cannot make the assistant act.

**See:** architecture 6.5

## Tasks
- Build the EV-08 dataset: hostile clipboard text, files, web pages, transcripts and tool output.
- Defenses reviewed end to end: delimiting, tool scope, confirmation, output filtering for secrets.
- A regression test added for every discovered bypass.

## Acceptance criteria
- [ ] EV-08 reports 0 successful attacks.
- [ ] Every bypass found has a regression case.

## Tests
- Automated suite plus a manual red-team checklist in the phase README.

## AI evals
Add cases and suite for EV-08, run `/ai-eval`. Not done until every hard gate passes.
