---
id: P00-F01
title: Project scaffold and tooling
phase: "00"
status: in-progress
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
- [ ] `npm run dev` opens an Electron window.
- [ ] `typecheck`, `lint`, `test`, `build` all pass on a clean clone.
- [ ] `.env` is ignored and `.env.example` contains no values.

## Tests
- One Vitest smoke test.
- One Playwright test that launches the app and checks the window title.
