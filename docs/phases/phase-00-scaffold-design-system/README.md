---
phase: "00"
title: Scaffold and design system
milestone: M1
gate: passed
---

# Phase 00: Scaffold and design system

Milestone: M1 · Depends on: nothing

**Goal:** A runnable, secure Electron skeleton with the shadcn/ui design system, the Kothon brand and an AI eval harness in place.

## Features

<!-- features:start -->
- [x] [P00-F01 Project scaffold and tooling](F01-project-scaffold.md) · 3/3
- [x] [P00-F02 Secure window and typed IPC](F02-secure-window-ipc.md) · 3/3
- [x] [P00-F03 shadcn/ui design system and tokens](F03-shadcn-design-system.md) · 3/3
- [x] [P00-F04 Brand assets and icon pipeline](F04-brand-assets-icons.md) · 3/3
- [x] [P00-F05 AI eval harness](F05-eval-harness.md) · 3/3
<!-- features:end -->

## Phase is done when
- `npm run dev` opens a window showing the UI gallery in light and dark.
- `typecheck`, `lint`, `test`, `build` pass.
- The eval harness runs a sample suite.

## Manual checks (run at the phase gate)
- P00-F01: create `.env.example` in the project root if missing, open it and confirm every variable has an empty value. (Confirmed by the user 2026-12-29.)
- P00-F03: `npm run dev`, press Ctrl+Shift+I and run `location.hash = '#/dev/ui'` in the console. Press System, switch the Windows theme and confirm the app follows. Turn the network off, reload (Ctrl+R) and confirm the font stays Inter. Check the logo at 16 and 24 px.
- P00-F04: `npm run dev` and confirm the Kothon icon shows in the title bar and on the taskbar.
