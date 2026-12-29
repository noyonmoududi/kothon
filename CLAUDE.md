# Kothon

Windows desktop AI voice assistant (Electron, TypeScript, React, shadcn/ui). Each fact lives in one file, link to it instead of copying.

## Work flow

- **`/go`** builds the next feature, or says when a phase gate or your input is needed. This is the normal command.
- `/task P03-F02` builds one specific feature. `/phase-gate NN` finishes a phase. `/ai-eval <suite>` runs AI evals. `/add-provider`, `/add-tool` are shortcuts.
- Status in 5 lines: `node scripts/sync-progress.mjs --status` (also `npm run status` after P00-F01).

A feature is done only when tests pass, its acceptance boxes are ticked and its evals (if any) pass. Never edit text between `<!-- x:start -->` and `<!-- x:end -->` markers: `node scripts/sync-progress.mjs` generates it, and `--check` must pass before every commit.

## Where things are (read only what you need, not everything)

| Need | File |
|---|---|
| What to build | `docs/phases/phase-NN-*/F*.md` (phase goal and gate: its `README.md`) |
| Product, UI design, settings, open decisions | `docs/SPEC.md` |
| Stack, processes, code layout, data model | `docs/architecture.md` |
| AI quality gates | `docs/ai-eval.md` |
| Status (generated), decisions, open questions | `PROGRESS.md` |
| Bugs | `docs/BUGS.md` |

## Rules

- Do only the feature given. No extra features. If something is unclear or a decision is open (SPEC section 8), ask with short options, do not guess. Do not start the next feature unasked.
- Check current docs before using an API or package. Model names are settings.
- No new documentation files. Keep changes small.
- Save tokens: read only what the task needs, search with grep before opening files, stop when the feature is done. The user should run `/clear` between features.
- Always-on rules are in `.claude/rules/` (coding-standards, security, electron, frontend, ai). Subagents: `code-reviewer` (read-only), `qa-tester` (edits only `tests/`, `evals/datasets/`, `docs/BUGS.md`).
