---
phase: "08"
title: Commands and automation
milestone: M2
gate: pending
---

# Phase 08: Commands and automation

Milestone: M2 · Depends on: 07

**Goal:** Custom voice commands and Windows automation tools, all behind the safety layer.

## Features

<!-- features:start -->
- [ ] [P08-F01 Automation safety layer](F01-automation-safety-layer.md) · 0/2
- [ ] [P08-F02 Custom voice commands](F02-custom-voice-commands.md) · 0/3
- [ ] [P08-F03 Window management](F03-window-management.md) · 0/2
- [ ] [P08-F04 Keyboard shortcut automation](F04-keyboard-shortcuts.md) · 0/2
- [ ] [P08-F05 Mouse automation](F05-mouse-automation.md) · 0/2
- [ ] [P08-F06 File search](F06-file-search.md) · 0/2
- [ ] [P08-F07 File operations with approval](F07-file-operations.md) · 0/3
- [ ] [P08-F08 Context awareness](F08-context-awareness.md) · 0/2
<!-- features:end -->

## Phase is done when
- Every automation tool has a risk level, preview and tests.
- Destructive actions are impossible without a click approval.
- A user-defined voice command runs end to end.

## Manual checks (run at the phase gate)
- Create a custom command, move a window, search files, rename a file with approval, try to rename outside the allowed folder (must be refused).
