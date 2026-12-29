---
id: P10-F01
title: Developer mode and project context
phase: "10"
status: todo
depends: [P08-F01]
evals: [EV-11]
---

# P10-F01: Developer mode and project context

**Goal:** Choose a project folder and build safe context from it.

**See:** `.claude/rules/security.md`

## Tasks
- `projects` table and a project picker (allowed folder).
- Context builder: file tree, selected file, `package.json`-style metadata, size-limited. Respect `.gitignore` and a hard blocklist (`.env`, keys, credentials).
- Secret scanner that redacts key-like strings before any prompt.

## Acceptance criteria
- [ ] `.env` and key files are never included.
- [ ] Key-like strings are redacted.

## Tests
- Context and scanner tests with seeded secrets.

## AI evals
Add cases and suite for EV-11, run `/ai-eval`. Not done until every hard gate passes.
