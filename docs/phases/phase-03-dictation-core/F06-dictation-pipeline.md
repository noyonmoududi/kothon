---
id: P03-F06
title: Dictation pipeline
phase: "03"
status: done
depends: [P03-F01, P03-F02, P03-F04, P03-F05]
---

# P03-F06: Dictation pipeline

**Goal:** Hotkey to text at the cursor, end to end, in Dictation mode.

**See:** architecture 5

## Tasks
- Orchestrator: capture, STT chain, light punctuation, output mode, history, usage, overlay states.
- Failure: all providers failed shows an error and keeps the audio for one Retry action.
- Cancel while processing. One dictation at a time (a second hotkey press during processing is ignored with a hint).
- Enable "Start listening" in the tray.

- Apply `src/shared/language.ts`: pass `languageHint` to the providers and show `detectedLabel` in the overlay (from P03-F04).

## Acceptance criteria
- [x] Speaking in any app inserts text within a few seconds on a normal connection.
- [x] Retry works after a forced failure.
- [x] Cancel stops processing and inserts nothing.

## Tests
- Pipeline tests with mock providers and a fake insert service.
- E2E smoke test of the full flow with the mock provider.

## Notes
- `src/main/pipeline.ts` runs one dictation and never throws. `recording.ts` owns cancel, the single Retry and the start from the tray. No new packages.
- The overlay has Cancel while processing, and Retry and Dismiss after every provider failed. The audio is kept for 30 s.
- Keys come from `.env` when run from source (`providers/speech.ts`), in the order Gemini, Deepgram, OpenAI. An installed app has no key until P04.
- `outputMode` is a setting (default `paste`), with no control yet.
- E2E builds use a mock provider and paste only into Kothon's own windows.
- The first box was checked by hand with real speech, confirmed by the user on 2026-12-30.
