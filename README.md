# Kothon

<img src="resources/logo.svg" alt="Kothon logo" width="72" align="right">

**Kothon** (কথন) is a voice-controlled AI workspace for Windows. Press a hotkey in any app, speak in Bangla or English, and Kothon writes, rewrites, opens apps, answers, and gets things done, always asking before it changes anything.

Status: planning complete, implementation not started. Live status is in `PROGRESS.md`.

## What it will do

Voice dictation anywhere · smart English and professional writing · Bangla to English · rewrite and summarize selected text · clipboard assistant · app launcher · real-time voice conversation · custom voice commands and desktop automation with approvals · meeting transcripts, summaries and action items · notes and reminders · developer assistant · agents, document search (RAG), personal memory and custom tools · Local-only mode.

Full details: `docs/SPEC.md`. Design: `docs/architecture.md`.

## Tech

Electron, TypeScript, React, Tailwind, shadcn/ui, Node.js, Google Gemini API and Gemini Live, Whisper (offline), LangGraph, SQLite, Zod.

## Quick start

```
mkdir kothon && cd kothon     # extract the zip here (keep the .claude folder)
git init && git add -A && git commit -m "planning files"
claude
```

Then type `/go`. Claude builds one small feature, tests it, ticks it off and commits. Type `/clear` and `/go` again for the next one. Check progress any time with `node scripts/sync-progress.mjs --status`.

- **Day 1 goal: phases 00 to 03 only** (scaffold to working dictation). Everything after is optional until those work.
- When a phase is complete, `/go` tells you to run `/phase-gate NN`. You test by hand, then the phase is marked passed.
- Cost tip: `/go` uses Sonnet. Switch to a stronger model only for a hard feature, with `/task <ID>`.
- Other skills: `/ai-eval`, `/add-provider <name>`, `/add-tool <description>`. Details: `CLAUDE.md`.

## Project files

| Path | Purpose |
|---|---|
| `CLAUDE.md` | Rules and workflow Claude Code follows every session |
| `PROGRESS.md` | Generated status: features, phases, milestones, bugs. Plus decisions and open questions |
| `docs/SPEC.md` | Product, brand, roadmap, feature coverage, UI design system, settings, open decisions |
| `docs/architecture.md` | Stack, processes, code layout, core designs, data model |
| `docs/ai-eval.md` | AI evaluation suites, hard gates, results log |
| `docs/phases/phase-NN-*/` | `README.md` (goal, gate, manual checks) and one `F0X-*.md` per feature |
| `docs/BUGS.md` | Bug tracker kept by the QA agent |
| `scripts/sync-progress.mjs` | Keeps PROGRESS.md, phase READMEs and BUGS.md in sync. `--check`, `--next` |
| `.claude/rules/` | `coding-standards`, `security`, `electron`, `frontend`, `ai` |
| `.claude/agents/` | `code-reviewer`, `qa-tester` |
| `.claude/skills/` | `/go`, `/task`, `/phase-gate`, `/ai-eval`, `/add-provider`, `/add-tool` |
| `resources/logo.svg` | Logo, the source for all app and tray icons |

## Privacy

Keys are encrypted with Windows DPAPI, there is no telemetry, audio stays in memory, and every action that changes something needs your approval.
