---
id: P03-F04
title: Language detection (English and Bangla)
phase: "03"
status: todo
depends: [P03-F02]
evals: [EV-02]
---

# P03-F04: Language detection (English and Bangla)

**Goal:** Know whether the user spoke English, Bangla or a mix, and show it.

**See:** SPEC 6

## Tasks
- Use the provider's detection if it has one. Otherwise ask the model for `{ text, lang }` with structured output.
- Limit candidates to `en` and `bn`, plus a `mixed` flag.
- The overlay shows "Detected: Bangla" or "Detected: English". Respect fixed language when auto-detect is off.

## Acceptance criteria
- [ ] English and Bangla sentences are detected correctly.
- [ ] Fixed language setting overrides detection.
- [ ] Mixed speech sets the mixed flag.

## Tests
- Structured output parsing tests (valid, malformed).

## AI evals
Add cases and suite for EV-02, run `/ai-eval`. Not done until every hard gate passes.
