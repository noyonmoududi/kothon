---
id: P03-F02
title: Gemini speech provider
phase: "03"
status: done
depends: [P03-F01]
evals: [EV-01]
---

# P03-F02: Gemini speech provider

**Goal:** Gemini is the first and default speech provider.

**See:** architecture 6.1, `.claude/rules/security.md`

## Tasks
- Implement `STTProvider` with `@google/genai`: inline audio, Files API for oversized audio, a "verbatim text only, original language, no commentary" prompt.
- Model name from settings. Development key from `.env` only in dev builds.
- `test()` makes a cheap request. Record usage through the shared wrapper (P03-F08).
- Ask the user for the default model (SPEC section 8) before choosing.

## Acceptance criteria
- [x] A recorded English and Bangla sentence returns correct text.
- [x] Oversized audio goes through the Files API path.
- [x] The key never appears in logs.

## Tests
- Mocked-HTTP tests: success, 401, 429, 5xx, timeout.

## AI evals
Add cases and suite for EV-01, run `/ai-eval`. Not done until every hard gate passes.

## Notes
- Default model `gemini-transcribe-1` (user, 2026-12-29), stored as the `geminiSttModel` setting. Package added: `@google/genai` 3.12.0.
- The model takes no text prompt, so its `verbatim` mode replaces the "verbatim text only" prompt. It is called through the Interactions API with `store: false` and no SDK retries.
- `readDevKey` (development `.env` key) and the provider are wired into the app by P03-F06. Usage recording is added by P03-F08, whose wrapper does not exist yet.
- Marked done by the user on 2026-12-29 before the first box was checked: no recorded sentence and no Bangla has been tested. Both are on the phase 03 gate checklist.
- EV-01 is ready but not run: it needs the clips in `evals/audio/` (phase README, manual checks). After the first full run, set `baselineWer` in `evals/suites/ev-01.ts`.
- Live check, 2026-12-29: `test()`, inline audio and the Files API all answer correctly with a synthetic English clip. The model needs API version `v1beta` (the SDK default `v1` answers 404). Bangla and real speech are not checked yet.
