---
name: go
description: The one command for Kothon. Builds the next feature, or tells you when a phase gate or your input is needed. Usage /go
disable-model-invocation: true
model: sonnet
---

1. Run `node scripts/sync-progress.mjs --next`. Do not read `PROGRESS.md` or any other doc yet.
2. If the output starts with `GATE`: tell the user to run `/phase-gate NN` and stop.
3. If it starts with `BLOCKED` or `DONE`: say so in one line and stop.
4. Otherwise follow the `/task` skill for the printed feature ID, exactly.
