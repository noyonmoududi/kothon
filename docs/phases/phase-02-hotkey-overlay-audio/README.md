---
phase: "02"
title: Hotkey, overlay and audio capture
milestone: M1
gate: pending
---

# Phase 02: Hotkey, overlay and audio capture

Milestone: M1 · Depends on: 01

**Goal:** Pressing the hotkey in any app shows the overlay without stealing focus and records the microphone.

## Features

<!-- features:start -->
- [x] [P02-F01 Global hotkey (toggle mode)](F01-hotkey-toggle.md) · 3/3
- [x] [P02-F02 Hold-to-talk and combined mode](F02-hold-to-talk.md) · 3/3
- [ ] [P02-F03 Overlay window](F03-overlay-window.md) · 2/3
- [ ] [P02-F04 Microphone capture and waveform](F04-audio-capture.md) · 2/3
- [ ] [P02-F05 Audio transport, limits and errors](F05-audio-transport-limits.md) · 3/3
<!-- features:end -->

## Phase is done when
- In Notepad, Chrome and VS Code the hotkey shows the overlay, focus stays in the app, and the waveform moves.
- Hold, toggle and both modes behave as described.
- A debug build can save the last recording to a WAV that plays back correctly.

## Manual checks (run at the phase gate)
- All three modes in three different apps, deny mic permission, unplug the mic, press the hotkey twice quickly.
- P02-F02: the mode has no settings screen until P04-F05. Run `npm run dev`, press Ctrl+Shift+I in the main window and run `await window.kothon.updateSettings({ recordingMode: 'hold' })` (then `'both'`, then `'toggle'`). Try each in Notepad, Chrome and VS Code: no space or command may reach the app.
- P02-F03: with two displays (ideally at different scaling), put the cursor on each in turn and press the hotkey. The overlay must appear bottom center of that display, at the same size, and typing must stay in the app.
- P02-F04: run `npm run dev`, press the hotkey and speak. The waveform must be nearly flat in silence and move with your voice, and the Windows microphone indicator must go off after the second press.
- P02-F05: run `npm run dev`, record a sentence, choose "Debug: save last recording" in the tray and play the WAV. Then turn off microphone access in Windows Settings, and separately unplug the microphone, and check the overlay message each time.
