---
id: P03-F04
title: Language detection (English and Bangla)
phase: "03"
status: done
depends: [P03-F02]
evals: [EV-02]
---

# P03-F04: Language detection (English and Bangla)

**Goal:** Know whether the user spoke English, Bangla or a mix, and show it.

**See:** SPEC 6

## Tasks
- Use the provider's detection if it has one. Otherwise read it from the script of the transcript.
- Limit candidates to `en` and `bn`, plus a `mixed` flag.
- The overlay shows "Detected: Bangla" or "Detected: English". Respect fixed language when auto-detect is off.

## Acceptance criteria
- [x] English and Bangla sentences are detected correctly.
- [x] Fixed language setting overrides detection.
- [x] Mixed speech sets the mixed flag.

## Tests
- Detection tests, and provider language parsing tests (valid, malformed).

## AI evals
Add cases and suite for EV-02, run `/ai-eval`. Not done until every hard gate passes.

## Notes
- Script detection replaces the planned structured-output model call (user, 2026-12-30): instant, offline and free. Weak spot: English words written in Bangla letters count as Bangla.
- Logic is in `src/shared/language.ts`, the setting is `language` (`auto`, `en`, `bn`). Gemini's per-segment `language_code` and Deepgram's answer win over the script for the main language.
- The pipeline that calls it is P03-F06: it passes `languageHint` to the fallback runner and shows `detectedLabel` in the overlay. The settings control is P04-F05.
- Detection is proven on text only. Gemini's language code has not been checked against a real clip.
