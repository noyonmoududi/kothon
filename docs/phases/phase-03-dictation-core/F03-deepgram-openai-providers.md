---
id: P03-F03
title: Deepgram and OpenAI providers
phase: "03"
status: done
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
- [x] Both providers transcribe a test clip.
- [x] A provider without Bangla is skipped for Bangla audio.

## Tests
- Mocked-HTTP tests for each: success, 401, 429, 5xx, timeout, unsupported language.

## AI evals
Add cases and suite for EV-01, run `/ai-eval`. Not done until every hard gate passes.

## Notes
- No new packages: both providers call the REST API with `fetch`, through `providers/http-request.ts`.
- Deepgram `nova-3`: `en` and `bn`. Without a language hint it uses `language=multi`, because Deepgram's language detection has no Bengali. Other models are marked English only. Requests send `mip_opt_out=true`.
- OpenAI `gpt-transcribe`: marked English only. Its docs do not list Bengali (checked 2026-12-30). `gpt-4o-transcribe` and `whisper-1` are deprecated, shutdown 2027-02-26.
- EV-01 runs one provider at a time: `EV01_PROVIDER=gemini|deepgram|openai`.
- Marked done by the user on 2026-12-30 before the first box was checked: neither provider has been called with a real key or clip, and EV-01 has not run. Both are on the phase 03 gate checklist.
