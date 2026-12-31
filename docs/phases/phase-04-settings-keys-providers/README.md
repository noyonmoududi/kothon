---
phase: "04"
title: Settings, keys and providers
milestone: M1
gate: pending
---

# Phase 04: Settings, keys and providers

Milestone: M1 · Depends on: 03

**Goal:** Users add and order API keys safely, choose models and devices, and control dictation and privacy settings from the app.

## Features

<!-- features:start -->
- [x] [P04-F01 Secrets service](F01-secrets-service.md) · 3/3
- [x] [P04-F02 Providers and keys page](F02-providers-page.md) · 3/3
- [x] [P04-F03 Model selection](F03-model-selection.md) · 1/1
- [x] [P04-F04 Audio settings (microphone)](F04-audio-settings.md) · 2/2
- [x] [P04-F05 Hotkey, language and output settings](F05-dictation-language-settings.md) · 3/3
- [x] [P04-F06 General and privacy settings](F06-general-privacy-settings.md) · 3/3
<!-- features:end -->

## Phase is done when
- Keys are encrypted at rest and never reach a renderer.
- Provider order, models, microphone, hotkey, language and output mode are all editable and take effect without a restart.

## Manual checks (run at the phase gate)
- Add a bad key and a good key, reorder providers, rename the hotkey, switch microphone while the app runs, inspect the database file for plaintext keys.
- Audio (P04-F04): choose a USB or Bluetooth microphone, unplug it with the Audio page open (it says the default is used), dictate (the result says so), plug it back (the message goes).
