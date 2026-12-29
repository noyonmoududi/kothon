---
id: P03-F03
title: Deepgram and OpenAI providers
phase: "03"
status: todo
depends: [P03-F01]
evals: [EV-01]
---

# P03-F03: Deepgram and OpenAI providers

**Goal:** Two more providers behind the same interface so fallback is real.

**See:** `.claude/skills/add-provider/SKILL.md`

## Tasks
- Read each provider's current docs: audio formats, size limits, language support, detection.
- Implement both with model names from settings and the supported-language flags.
- Mark Bangla support truthfully so the runner skips providers that lack it.

## Acceptance criteria
- [ ] Both providers transcribe a test clip.
- [ ] A provider without Bangla is skipped for Bangla audio.

## Tests
- Mocked-HTTP tests for each: success, 401, 429, 5xx, timeout, unsupported language.

## AI evals
Add cases and suite for EV-01, run `/ai-eval`. Not done until every hard gate passes.
