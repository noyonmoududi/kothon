---
id: P00-F02
title: Secure window and typed IPC
phase: "00"
status: todo
depends: [P00-F01]
---

# P00-F02: Secure window and typed IPC

**Goal:** Every window is created securely and all main/renderer communication goes through one typed, validated IPC layer.

**See:** architecture 3 and 8, `.claude/rules/electron.md`

## Tasks
- A window factory with the required security flags, strict CSP, blocked navigation and `window.open`.
- Preload exposing a small typed API with `contextBridge`.
- `src/shared/ipc.ts` helper: channel name, Zod request and response schemas, typed wrapper, typed errors.
- Add an `app:ping` channel as the pattern for later channels.

## Acceptance criteria
- [ ] A test asserts every security flag from `.claude/rules/electron.md`.
- [ ] The renderer cannot reach `require`, `process` or Node APIs.
- [ ] An invalid `app:ping` payload is rejected with a typed error.

## Tests
- Unit test for the IPC helper (valid, invalid, handler throws).
- E2E test that the renderer has no Node access.
