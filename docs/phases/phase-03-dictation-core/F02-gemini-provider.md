---
id: P03-F02
title: Gemini speech provider
phase: "03"
status: todo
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
- [ ] A recorded English and Bangla sentence returns correct text.
- [ ] Oversized audio goes through the Files API path.
- [ ] The key never appears in logs.

## Tests
- Mocked-HTTP tests: success, 401, 429, 5xx, timeout.

## AI evals
Add cases and suite for EV-01, run `/ai-eval`. Not done until every hard gate passes.
