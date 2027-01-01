# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Kothon is a Windows-only Electron voice assistant (TypeScript, React, Tailwind v4, shadcn/ui). Press a global hotkey in any app, speak Bangla or English, and the transcript, optionally rewritten by an AI mode, is pasted at the cursor. Dictation, history, settings and providers work today; most other sidebar pages are placeholders (`src/renderer/pages/empty-pages.tsx`).

## Commands

```
npm run dev                                    # app with hot reload
npm run typecheck                              # node config, then web config
npm run lint                                   # eslint and prettier --check
npm test                                       # all Vitest tests
npx vitest run tests/unit/pipeline.test.ts     # one file
npx vitest run tests/unit -t "part of a name"  # one test
npm run test:e2e                               # builds with --mode e2e, then Playwright
npx playwright test tests/e2e/shell.spec.ts    # one spec, against the existing e2e build
npm run dist                                   # NSIS installer
npm run icons                                  # regenerate icons from resources/logo.svg
```

- Run Vitest from the repo root, or it will not find its config.
- Playwright tests whatever is in `out/`. After changing source, run `npx electron-vite build --mode e2e` before running a single spec. E2E needs `Ctrl+F9` free, so quit any running Kothon first.
- `evals/` and `docs/` have been removed, but some things still depend on them. Until that is cleaned up, `npm run eval` fails, `npm run status` reports 0 features, `npm run typecheck` fails on missing `evals/` modules, and four unit test files fail: `error-rate`, `eval-checkers`, `eval-results` and `eval-runner`. Comments that cite SPEC or architecture sections refer to those removed docs (see git history).

## Architecture

The **main process** holds all logic, secrets and network calls. Three sandboxed **renderer windows** are UI only: the main window (`index.html`), the overlay pill (`overlay.html`), which also captures the microphone, and the edit popup (`edit.html`), which exists only while selected text is being edited. Path aliases: `@shared/*` is `src/shared`, `@/*` is `src/renderer` (renderer only).

### Dictation flow

1. `hotkey.ts` uses `globalShortcut`, plus `key-hook.ts` (`uiohook-napi`) where key release matters. With no text selected, `hotkey-router.ts` passes the key on to the `dictation.ts` state machine (`idle`, `listening`, `processing`).
2. `recording.ts` gives the state machine its effects. It remembers the foreground window, tells the overlay to record, enforces time limits and holds failed audio in memory for one Retry.
3. The overlay records and returns a WAV over IPC. Each recording has an `id`, so late deliveries are ignored.
4. `pipeline.ts` runs the speech provider chain, light punctuation, the active mode's AI prompt, insertion, and the history save. It never throws; it returns the next overlay view.
5. `insert/` pastes through the clipboard and Ctrl+V (typing key by key breaks Bangla and emoji), then restores the clipboard. If the target is elevated or cannot be focused, the text stays on the clipboard.

If the AI step fails, the raw transcript is inserted instead. Keep that property: a provider or AI failure must never lose what the user said.

### Editing selected text

There is one hotkey. `hotkey-router.ts` decides what a press does: with text selected it opens the edit popup, otherwise it dictates, and while the popup has the keyboard it is the popup's microphone button. `insert/selection.ts` reads the selection with Ctrl+Insert, never Ctrl+C, which would stop a program in a terminal, and restores the clipboard. Editors that copy the current line when nothing is selected are recognized in `insert/line-copy.ts` and `LINE_COPY_PROGRAMS`.

`edit-selection.ts` owns one edit at a time. The popup (`edit-window.ts`) takes a typed, spoken or ready-made prompt (`EDIT_PRESETS`), `ai/edit.ts` rewrites the text, and only the `replace` action pastes it. Speech uses the overlay's recorder, with ids shared with dictation (`nextRecordingId`), and the two never record at once. Selections, prompts and results are not saved or logged.

### Composition

`src/main/index.ts` is the composition root. Other modules are mostly `createX(deps)` factories that take Electron objects, clocks and services as arguments, which is how the unit tests fake them. Settings, keys and models are passed as getters and read at call time, so changes apply without a restart. After a settings change, `applySettings` brings hotkeys, tray, overlay, theme and windows into line.

### IPC

`src/shared/ipc.ts` is the only place channels and events are defined, each with strict Zod schemas. To add a channel: define it in `channels`, add the method to `KothonApi`, expose it in `src/preload/index.ts`, and handle it in `src/main/ipc-handlers.ts`, restricting the sender window where that matters, and stub it in `tests/renderer/setup-dom.ts`. Calls return `{ ok, data } | { ok, error }` and never throw; error messages are fixed text so that payloads cannot leak.

### Providers and AI

- **Speech to text:** one file per provider in `src/main/providers/`, implementing `STTProvider` and throwing `ProviderError` with a typed `kind`. `speech.ts` builds the chain in the user's order, and `fallback.ts` skips unusable providers and moves on when one fails. Custom providers have a user-supplied endpoint.
- **Text AI:** always goes through `src/main/ai/client.ts` (Gemini), which adds the timeout, structured output and usage recording. It uses the Gemini speech provider's key.
- **Modes:** ids are in `src/shared/modes.ts`, and `src/main/ai/modes.ts` maps each to a prompt in `ai/prompts/`. Bump a prompt's `VERSION` when you change it. The transcript goes only in the user turn, inside `transcriptBlock()`, and is treated as data, never as instructions.
- All provider and AI calls are wrapped by `trackUsage` / `withUsage`.
- When running from source, `.env` supplies fallback keys (`GEMINI_API_KEY`, `DEEPGRAM_API_KEY`, `OPENAI_API_KEY`). A key saved in the app wins, and packaged builds never read the file.

### Data

SQLite (`better-sqlite3`) in `userData/kothon.db`, with one repo per table in `src/main/db/repos/`.

- Migrations are numbered `.sql` files in `db/migrations/`, applied in order and counted by `user_version`. Never edit an applied one; add a new file.
- A new setting needs an entry in both `settingsSchema` and `DEFAULT_SETTINGS` (`src/shared/schemas.ts`). Renaming a stored setting or changing its shape also needs an entry in `settingsMigrations` (`db/repos/settings.ts`). An invalid stored value falls back to its default.

### E2E builds

`import.meta.env.MODE === 'e2e'` swaps in mock speech providers, disables the text AI, only pastes into Kothon's own windows, and exposes `globalThis.kothonTest`. Each test launches on a temporary profile with a fake microphone (`tests/e2e/electron-app.ts`).

## Project rules

- **Secrets:** API keys are encrypted with `safeStorage` and never leave main; renderers only see `hasKey` and `last4`. Do not read `.env`.
- **Logging:** use the redacting logger in `src/main/logger.ts` (`no-console` is an error in `src/`). Never put keys, audio, transcripts or clipboard text in logs or error messages.
- **Windows:** create every window through `createSecureWindow` (`src/main/windows.ts`). The overlay must never take focus.
- **CSP:** it comes from `src/shared/csp.ts` and blocks inline styles injected at runtime and `data:` fonts, so bundle such assets.
- **Model names, limits and timeouts** are settings or constants in `src/shared/constants.ts`, not literals in logic.
- **Cancellation:** long operations take an `AbortSignal`, and every timer or listener has an owner that cleans it up.
- **Renderer styling:** use token classes only. Color values live in `globals.css`; `renderer-colors.test.ts` fails on hex values, color functions and Tailwind palette classes elsewhere. Add UI primitives with the shadcn CLI, and use `lucide-react` icons.
- **Dependencies** are pinned to exact versions.
- **Tests** never use the network, real keys or real recordings. Unit tests are in `tests/unit`; component tests are in `tests/renderer` and use jsdom with the `window.kothon` stub from `setup-dom.ts`. Bug fixes start with a regression test named after the bug (`BUG-012 ...`).
