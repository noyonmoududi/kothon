---
name: add-provider
description: Add a new speech-to-text or AI provider to Kothon (usage /add-provider <name>). Reads the provider's current docs first, implements it behind the shared interface, and adds tests.
argument-hint: <provider name>
---

Add provider: $ARGUMENTS

1. Read the provider's current official docs: endpoint, auth, audio formats and size limits, **Bangla and English support**, language detection, streaming support, model names, pricing units.
2. Create `src/main/providers/<name>.ts` implementing the interface in `src/main/providers/types.ts` (`transcribe`, `test`, and the AI client interface if it offers an LLM). The model name comes from settings. Use the `AbortSignal` passed in.
3. Register it in `registry.ts` and add it to the "Add provider" list in `src/shared/`. Mark the languages it supports so the fallback runner can skip it.
4. Record a `usage_events` row for every call through the shared wrapper, not by hand.
5. Tests with a mocked HTTP layer: success, 401, 429, 5xx, timeout, unsupported language. No real keys in tests.
6. Follow `.claude/rules/security.md`: the key is read only through `secrets.ts` in the main process and never logged.
7. Add the provider to the EV-01 dataset run and record the result with `/ai-eval EV-01`.
8. Tell the user which languages it supports and anything that behaves differently from the other providers.
