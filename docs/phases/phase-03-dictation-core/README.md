---
phase: "03"
title: Dictation core
milestone: M1
gate: pending
---

# Phase 03: Dictation core

Milestone: M1 · Depends on: 02

**Goal:** Speak, and the transcript appears at the cursor. Provider fallback, language detection, history and usage recording work.

## Features

<!-- features:start -->
- [x] [P03-F01 STT provider interface and fallback runner](F01-stt-fallback-runner.md) · 3/3
- [ ] [P03-F02 Gemini speech provider](F02-gemini-provider.md) · 0/3
- [ ] [P03-F03 Deepgram and OpenAI providers](F03-deepgram-openai-providers.md) · 0/2
- [ ] [P03-F04 Language detection (English and Bangla)](F04-language-detection.md) · 0/3
- [ ] [P03-F05 Insert service (paste, type, clipboard)](F05-insert-service.md) · 0/3
- [ ] [P03-F06 Dictation pipeline](F06-dictation-pipeline.md) · 0/3
- [ ] [P03-F07 Dictation history and page](F07-dictation-history.md) · 0/3
- [ ] [P03-F08 Usage recording](F08-usage-recording.md) · 0/2
<!-- features:end -->

## Phase is done when
- English and Bangla text lands correctly in Notepad, Word, Chrome, VS Code and Teams or Slack.
- Breaking the first provider makes the next one answer and the overlay names it.
- All providers down shows a clear error and Retry works.
- History survives restarts and search is instant for 5,000 rows.

## Manual checks (run at the phase gate)
- Run the real flow in five apps, an elevated Command Prompt, a long dictation, no internet.
