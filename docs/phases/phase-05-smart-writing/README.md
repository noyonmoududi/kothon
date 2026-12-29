---
phase: "05"
title: Smart writing
milestone: M1
gate: pending
---

# Phase 05: Smart writing

Milestone: M1 · Depends on: 04

**Goal:** Dictation can be cleaned up, translated, rewritten or summarized by mode, and writing helpers work on selected text and the clipboard.

## Features

<!-- features:start -->
- [ ] [P05-F01 Mode engine and AI client](F01-mode-engine.md) · 0/3
- [ ] [P05-F02 Smart English mode](F02-smart-english.md) · 0/2
- [ ] [P05-F03 Professional mode](F03-professional-mode.md) · 0/2
- [ ] [P05-F04 Bangla to English and Translate modes](F04-bangla-english-translate.md) · 0/2
- [ ] [P05-F05 Selected text capture and Rewrite mode](F05-selection-capture-rewrite.md) · 0/3
- [ ] [P05-F06 Summarize mode](F06-summarize-mode.md) · 0/2
- [ ] [P05-F07 Clipboard assistant](F07-clipboard-assistant.md) · 0/2
- [ ] [P05-F08 Email and message assistant](F08-email-message-assistant.md) · 0/3
- [ ] [P05-F09 Dictate page](F09-dictate-page.md) · 0/2
<!-- features:end -->

## Phase is done when
- Each mode produces correct output on the eval suites with every hard gate passing.
- Rewrite and Summarize work on selected text in at least three apps.
- If AI processing fails the raw transcript is still inserted.

## Manual checks (run at the phase gate)
- Dictate real Bangla and English in each mode and read the output critically. Try Rewrite in Notepad, Word and Chrome.
