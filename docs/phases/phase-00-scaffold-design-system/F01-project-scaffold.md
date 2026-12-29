---
id: P00-F01
title: Project scaffold and tooling
phase: "00"
status: done
depends: []
---

# P00-F01: Project scaffold and tooling

**Goal:** A TypeScript Electron + React project that builds, lints and tests from one set of npm scripts.

**See:** architecture 2 and 4

## Tasks
- Initialize with electron-vite (React, TypeScript strict). Add ESLint, Prettier, Vitest and Playwright for Electron.
- Path aliases `@/` and `@shared/`.
- npm scripts: `dev`, `typecheck`, `lint`, `test`, `test:e2e`, `build`, `dist`, `icons`, `eval`, and `status` (runs `node scripts/sync-progress.mjs --status`).
- Add `.gitignore` (including `.env`, `evals/results/`) and `.env.example` with variable names only.

## Acceptance criteria
- [x] `npm run dev` opens an Electron window.
- [x] `typecheck`, `lint`, `test`, `build` all pass on a clean clone.
- [x] `.env` is ignored and `.env.example` contains no values.

## Tests
- One Vitest smoke test.
- One Playwright test that launches the app and checks the window title.

## Notes
- 2026-12-29 checks: `npm run dev` opened a window titled Kothon. `typecheck`, `lint`, `test`, `build` passed on a fresh clone after `npm ci`. `test:e2e` passed. `dist` built an unsigned installer (not installed or run). `git check-ignore` confirms `.env` is ignored.
- 2026-12-29 manual check: the user created `.env.example` and confirmed every value is empty (Claude cannot read it: `Read(./.env.*)` deny rule).
- `icons` and `eval` scripts exit with an error until P00-F04 and P00-F05. There is no preload until P00-F02, so electron-vite warns about it.
- Packages added (dev): electron, electron-vite, vite, @vitejs/plugin-react, react, react-dom, typescript, vitest, @playwright/test, eslint, @eslint/js, typescript-eslint, eslint-plugin-react-hooks, eslint-config-prettier, globals, prettier, electron-builder, @types/node, @types/react, @types/react-dom.
