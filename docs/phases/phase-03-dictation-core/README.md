---
phase: "03"
title: Dictation core
milestone: M1
gate: passed
---

# Phase 03: Dictation core

Milestone: M1 · Depends on: 02

**Goal:** Speak, and the transcript appears at the cursor. Provider fallback, language detection, history and usage recording work.

## Features

<!-- features:start -->
- [x] [P03-F01 STT provider interface and fallback runner](F01-stt-fallback-runner.md) · 3/3
- [x] [P03-F02 Gemini speech provider](F02-gemini-provider.md) · 3/3
- [x] [P03-F03 Deepgram and OpenAI providers](F03-deepgram-openai-providers.md) · 2/2
- [x] [P03-F04 Language detection (English and Bangla)](F04-language-detection.md) · 3/3
- [x] [P03-F05 Insert service (paste, type, clipboard)](F05-insert-service.md) · 3/3
- [x] [P03-F06 Dictation pipeline](F06-dictation-pipeline.md) · 3/3
- [x] [P03-F07 Dictation history and page](F07-dictation-history.md) · 3/3
- [x] [P03-F08 Usage recording](F08-usage-recording.md) · 2/2
<!-- features:end -->

## Phase is done when
- English and Bangla text lands correctly in Notepad, Word, Chrome, VS Code and Teams or Slack.
- Breaking the first provider makes the next one answer and the overlay names it.
- All providers down shows a clear error and Retry works.
- History survives restarts and search is instant for 5,000 rows.

## Manual checks (run at the phase gate)
- Run the real flow in five apps, an elevated Command Prompt, a long dictation, no internet.
- P03-F06, real speech (confirmed by the user on 2026-12-30; needs a key in `.env`, run `npm run dev`):
  1. Put the cursor in Notepad, press Ctrl+Shift+Space, say a sentence, press it again. The text appears within a few seconds and the overlay names the provider and language.
  2. Choose Start listening in the tray, click into Notepad, speak, press Ctrl+Shift+Space. The text appears in Notepad.
  3. Turn the internet off and dictate. Click Retry after turning it on again: the text appears in Notepad and Notepad keeps the keyboard. Dictate again and click Cancel while it says Processing: nothing is typed.
- P03-F02, recorded sentences and EV-01 (deferred by the user at the gate on 2026-12-30, still to do, the feature was marked done without it):
  1. Put `GEMINI_API_KEY=<your key>` in `.env` at the repo root.
  2. Create the folder `evals/audio`, open `evals/record.html` in Chrome or Edge, choose `evals/datasets/ev-01.jsonl` and that folder, and record all 80 sentences.
  3. Run `/ai-eval EV-01`. Read the failed cases: one English and one Bangla sentence, at least, must come back correct.
- P03-F03, live clip and EV-01 (deferred by the user at the gate on 2026-12-30, needs the recordings above):
  1. Add `DEEPGRAM_API_KEY=<your key>` and `OPENAI_API_KEY=<your key>` to `.env`.
  2. Run `/ai-eval EV-01` once with `EV01_PROVIDER=deepgram` and once with `EV01_PROVIDER=openai` set.
  3. Both return correct English text for a clean clip, and Deepgram also returns correct Bangla. This is the check behind the first box in F03.
- P03-F05, five apps and an elevated window (confirmed by the user on 2026-12-30):
  1. Dictate a Bangla sentence into Notepad, Word, Chrome, VS Code and Teams or Slack. The text must be complete, with correct conjuncts. For emoji, dictate or use a text that contains one.
  2. Copy a picture first, dictate, then press Ctrl+V in Paint: the picture must still be there.
  3. Open Command Prompt with "Run as administrator" and dictate into it. Nothing is typed, the overlay says the text is copied, and Ctrl+V pastes it.
