---
id: P03-F01
title: STT provider interface and fallback runner
phase: "03"
status: done
depends: [P02-F05]
---

# P03-F01: STT provider interface and fallback runner

**Goal:** A provider-independent way to turn audio into text, with ordered fallback and typed errors.

**See:** architecture 6.1

## Tasks
- `STTProvider` interface, registry and fallback runner as in architecture 6.1.
- Per-provider timeout with `AbortController`. Typed errors (`timeout`, `auth`, `rate_limit`, `unsupported`, `cancelled`, `unknown`).
- Skip rules: disabled, no key, language unsupported.
- A mock provider for tests and development.

## Acceptance criteria
- [x] The runner tries providers in order and reports the one that answered.
- [x] Timeouts and errors move on to the next provider.
- [x] All failing returns a typed error with the audio kept for Retry.

## Tests
- Mock-provider tests: success, timeout, 401, 429, 5xx, all fail, unsupported language, cancel.
