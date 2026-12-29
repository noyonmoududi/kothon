---
phase: "12"
title: Polish and release
milestone: Release
gate: pending
---

# Phase 12: Polish and release

Milestone: Release · Depends on: 11

**Goal:** Usage and quota, Local-only mode with offline Whisper, privacy controls, onboarding, accessibility, performance and the installer.

## Features

<!-- features:start -->
- [ ] [P12-F01 Usage statistics](F01-usage-statistics.md) · 0/1
- [ ] [P12-F02 API quota monitoring](F02-quota-monitoring.md) · 0/1
- [ ] [P12-F03 Local-only mode and network guard](F03-local-only-mode.md) · 0/2
- [ ] [P12-F04 Offline Whisper](F04-offline-whisper.md) · 0/2
- [ ] [P12-F05 Privacy controls review](F05-privacy-controls-final.md) · 0/2
- [ ] [P12-F06 First-run onboarding](F06-onboarding.md) · 0/2
- [ ] [P12-F07 Error states and accessibility](F07-errors-accessibility.md) · 0/2
- [ ] [P12-F08 Performance budget](F08-performance-budget.md) · 0/2
- [ ] [P12-F09 Installer and release](F09-installer-release.md) · 0/2
<!-- features:end -->

## Phase is done when
- Local-only mode makes zero network requests (verified by test).
- Performance budgets are met.
- A signed installer installs, upgrades and uninstalls cleanly on a fresh Windows machine.

## Manual checks (run at the phase gate)
- Fresh Windows VM: install, first-run onboarding, dictate with no internet in Local-only mode, upgrade over a previous version, uninstall.

## Milestone gate
**Release gate.** All phases done and gated, no open S1 to S3 bugs, every eval suite passing, and the clean-VM test recorded.
