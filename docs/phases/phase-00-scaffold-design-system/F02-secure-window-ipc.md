---
id: P00-F02
title: Secure window and typed IPC
phase: "00"
status: done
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
- [x] A test asserts every security flag from `.claude/rules/electron.md`.
- [x] The renderer cannot reach `require`, `process` or Node APIs.
- [x] An invalid `app:ping` payload is rejected with a typed error.

## Tests
- Unit test for the IPC helper (valid, invalid, handler throws).
- E2E test that the renderer has no Node access.

## Notes
- Package added: zod 4.6.7 (runtime).
- The preload is bundled as CommonJS (`out/preload/index.cjs`) because a sandboxed preload cannot be ESM or require packages.
- CSP is in `src/shared/csp.ts`, injected into the page by the plugin in `electron.vite.config.ts`. Only the dev server gets `'unsafe-inline'` and a localhost websocket. F03 must check shadcn components against the strict `style-src`.
- 2026-12-29 checks: `typecheck`, `lint`, `test` (16), `test:e2e` (2) passed. `npm run dev` rendered with no CSP errors and `app:ping` answered.
