---
phase: "07"
title: Voice conversation
milestone: M2
gate: pending
---

# Phase 07: Voice conversation

Milestone: M2 · Depends on: 06

**Goal:** Real-time voice chat with Gemini Live: natural turn taking, interruption, modes and saved conversations.

## Features

<!-- features:start -->
- [ ] [P07-F01 Gemini Live session service](F01-live-session.md) · 0/3
- [ ] [P07-F02 Realtime audio capture and playback](F02-realtime-audio-io.md) · 0/2
- [ ] [P07-F03 Interrupt (barge-in)](F03-interrupt-support.md) · 0/2
- [ ] [P07-F04 Assistant, Translator, Developer and Dictation modes](F04-conversation-modes.md) · 0/2
- [ ] [P07-F05 Converse page and assistant panel](F05-converse-page-panel.md) · 0/2
- [ ] [P07-F06 Conversation history](F06-conversation-history.md) · 0/3
- [ ] [P07-F07 Voice selection and session context](F07-voice-session-context.md) · 0/2
<!-- features:end -->

## Phase is done when
- A spoken conversation works end to end with audio replies and interrupt.
- Conversations are saved and can be deleted.
- Latency and interrupt gates in EV-09 pass.

## Manual checks (run at the phase gate)
- Hold a 5 minute conversation, interrupt mid-sentence, switch modes, lose the network and recover.
