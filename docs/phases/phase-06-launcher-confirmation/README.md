---
phase: "06"
title: Launcher and confirmation system
milestone: M1
gate: pending
---

# Phase 06: Launcher and confirmation system

Milestone: M1 · Depends on: 05

**Goal:** Voice commands can run safe tools, and anything with side effects goes through the registry, the confirm window and the audit log.

## Features

<!-- features:start -->
- [ ] [P06-F01 Tool registry and risk policy](F01-tool-registry-risk.md) · 0/3
- [ ] [P06-F02 Confirmation service and confirm window](F02-confirmation-service.md) · 0/3
- [ ] [P06-F03 Audit log](F03-audit-log.md) · 0/2
- [ ] [P06-F04 Command mode and intent router](F04-command-intent-router.md) · 0/2
- [ ] [P06-F05 Application launcher](F05-app-launcher.md) · 0/2
- [ ] [P06-F06 Quick web search](F06-quick-web-search.md) · 0/2
- [ ] [P06-F07 Kill switch](F07-kill-switch.md) · 0/2
<!-- features:end -->

## Phase is done when
- Opening an app and a web search work by voice.
- Any write or destructive tool shows the confirm window with the exact action, and every run is audited.
- The kill switch stops everything immediately.

## Manual checks (run at the phase gate)
- Say "open Notepad", "search the web for ...", "open something unknown", and try to approve a destructive test action by voice (must be refused).

## Milestone gate
**M1 Core MVP gate.** Before starting phase 07, all phases 00 to 06 must be done and gated, `docs/BUGS.md` must have no open S1 or S2, and a human has used dictation for a full day.
