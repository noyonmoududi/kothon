# Kothon: Architecture

How Kothon is built. Product goals, brand, UI design and feature coverage are in `docs/SPEC.md`. Rules that must always hold are in `.claude/rules/`. AI quality gates are in `docs/ai-eval.md`. Do not repeat this content elsewhere, link to the section.

## 1. Overview

A Windows desktop app made of one Electron **main process** (all logic, secrets and network calls) and three small **renderer windows** (UI only). Speech goes in through a global hotkey, passes through a provider fallback chain and an AI mode pipeline, and comes out as text at the cursor, a spoken reply, or a tool action. Every action with side effects goes through one tool registry and one confirmation service.

## 2. Technology

Check current docs and versions before using a library. Model names are settings, never hard-coded in logic.

| Area | Choice | Notes |
|---|---|---|
| Desktop | Electron + electron-vite | Windows 10/11 only in v1 |
| Language | TypeScript (strict) | Main and renderer |
| UI | React, Tailwind CSS v4, **shadcn/ui** (Radix), lucide-react, sonner | Inter Variable bundled via `@fontsource-variable/inter` (works offline) |
| UI state | Zustand | Data comes through typed IPC calls |
| Backend | Node.js (Electron main process) | All network calls and secrets live here |
| AI | Google Gemini API via `@google/genai` | Default text LLM. Model per task is a setting |
| Voice conversation | Gemini Live API | Streaming audio in and out |
| Speech to text | Gemini first, then Deepgram, OpenAI, Google Speech, custom | User-ordered fallback chain, see 6.1 |
| Offline STT | Whisper through a `whisper.cpp` child process | Local-only mode (P12). Verify packaging |
| Orchestration | LangGraph JS (`@langchain/langgraph`) | Agent runtime in main (P11) |
| Database | SQLite via `better-sqlite3` | Numbered `.sql` migrations. Verify rebuild for the Electron version |
| Validation | Zod | IPC, tool inputs, settings, LLM structured output |
| Secrets | Electron `safeStorage` (Windows DPAPI) | Encrypted blob in SQLite, never sent to a renderer |
| Hold-to-talk | `uiohook-napi` | `globalShortcut` has no key-up. Verify with the Electron version |
| Windows automation | `koffi` calling `user32.dll`, PowerShell for app discovery | Any alternative needs a short ADR note in the feature file |
| Audio conversion | `ffmpeg-static` | File transcription, chunking |
| Tests | Vitest (logic), Playwright for Electron (E2E), `npm run eval` (AI quality) | See `docs/ai-eval.md` |
| Packaging | electron-builder (NSIS, per-user) | |
| Logging | electron-log | Redacted |

## 3. Windows and processes

| Window | Purpose | Focus |
|---|---|---|
| Main window | Sidebar app, all pages | Normal |
| Overlay | Floating pill: waveform, status, result | **Never takes focus** (`focusable: false`, `showInactive()`), always on top, transparent |
| Confirm window | Approval card for side-effect actions | Takes focus, always on top |
| Assistant panel | Floating conversation UI (P07) | Normal, optional |

Renderers run with `contextIsolation: true`, `nodeIntegration: false`, sandbox, strict CSP, and call main only through the typed preload API (`.claude/rules/electron.md`).

## 4. Code layout

```
src/
  main/
    index.ts  tray.ts  windows.ts  hotkey.ts  mode-hotkeys.ts  scheduler.ts
    dictation.ts (state machine)  recording.ts  pipeline.ts  punctuation.ts  key-hook.ts  overlay.ts  user32.ts
    db/          migrations/*.sql, client.ts, repos/*.ts
    secrets.ts   settings.ts   logger.ts
    audio/       pipeline.ts, wav.ts, ffmpeg.ts
    providers/   types.ts, registry.ts, fallback.ts, http-request.ts, gemini.ts, deepgram.ts, openai.ts, google.ts, custom.ts
    ai/          client.ts (timeout, structured output, usage), prompts/*.ts, modes.ts
    insert/      capture.ts (selected text), insert.ts (paste/type/clipboard)
    tools/       registry.ts, risk.ts, confirmation.ts, audit.ts, builtin/*.ts
    live/        session.ts
    agent/       graph.ts, runtime.ts
    rag/         index.ts, chunk.ts, search.ts
  preload/index.ts
  renderer/
    app/         routes, layout, sidebar, topbar
    pages/       home, dictate, converse, commands, library, meetings, developer, settings/*
    components/ui/   shadcn components
    overlay/  confirm/  assistant/
    lib/         ipc client, store, utils
  shared/        types.ts, schemas.ts (zod), ipc.ts (channels), constants.ts
evals/           datasets/*.jsonl, suites/*.ts, run.ts, results/ (gitignored)
scripts/         sync-progress.mjs, icons.mjs
resources/       logo.svg, icons/, whisper/
tests/           unit/, e2e/
```

## 5. Main data flows

- **Dictation:** hotkey, overlay opens, mic capture, audio to main, STT fallback chain, mode pipeline (6.2), output (insert or clipboard), history row, usage rows.
- **Command:** command hotkey, STT, intent router, tool call(s), confirmation if needed, result in overlay.
- **Conversation:** renderer streams mic PCM to main, main streams to Gemini Live, audio plays in the renderer, transcripts saved.
- **Agent:** goal, LangGraph plan, tool steps through the same registry and confirmation service.

## 6. Core designs

### 6.1 Provider registry and fallback

```ts
interface STTProvider {
  id: string;
  languages: readonly ('en' | 'bn')[];
  transcribe(audio: Buffer, mime: string, o: { lang?: 'en' | 'bn'; signal: AbortSignal }):
    Promise<{ text: string; lang?: 'en' | 'bn' }>;
  test(): Promise<void>;
}
```

- Providers run in the user's priority order. Skip disabled ones, ones without a key, and ones that do not support the needed language.
- Per-provider timeout (dictation 15 s plus 15 s per minute of audio, files 60 s). On error go to the next. Report which provider answered.
- If all fail, show a clear error and keep the audio in memory for one Retry.
- LLM calls (cleanup, translate, chat, agents) use a separate "text AI" setting with its own provider and fallback. Gemini is the default.
- Every call records a `usage_events` row through one shared wrapper.
- Language support, detection and Bangla quality differ by provider. Check each provider's current docs and mark unsupported languages in the UI.

### 6.2 Modes

A mode is a preset pipeline applied to a transcript. One mode is active at a time, switchable from the overlay, tray, Home, top bar or a per-mode hotkey.

| Mode | What it does |
|---|---|
| Dictation | Raw transcript with light punctuation |
| Smart English | Fixes grammar and sentence structure, keeps meaning |
| Professional | Turns casual speech into a professional message or email |
| Bangla to English | Speak Bangla, get natural English |
| Translate | Any supported language to a chosen target |
| Rewrite | Voice instruction applied to the selected text |
| Summarize | Summarizes selected text or the clipboard |

Rules: one LLM request per dictation, output is the final text only, names and numbers are preserved, prompts are versioned files with unit tests and eval cases (`.claude/rules/ai.md`).

### 6.3 Tools, risk levels and the Confirmation System

Everything the assistant can do is a **tool** in one registry (`src/main/tools/`). A tool has a Zod input schema, an LLM-facing description, a `preview(args)`, and a risk level.

| Risk | Examples | Policy |
|---|---|---|
| `read` | Search files, read project tree, git status, list windows | Runs automatically, inside allowed scopes only |
| `write` | Open an app, set a reminder, insert text, create a note | Confirmation by default. "Don't ask again" allowed per tool |
| `destructive` | Rename/move/delete files, key and mouse input, run a command, git commit, send an HTTP request | **Always** a click approval with the exact action and a dry-run preview. Undo record where possible |
| `blocked` | Outside allowed folders, credential files, key storage | Never runs |

- The Confirm window shows tool, exact arguments, preview, Approve and Deny. A timeout counts as Deny. **Voice "yes" is never accepted for `destructive`.**
- Every run (approved, denied, failed) is written to `tool_audit`.
- A kill switch (hotkey and tray item) cancels the running action and queued steps.

### 6.4 Selected text and insertion

- Capture selection: save the clipboard, send Ctrl+C with `SendInput`, read the clipboard, restore the old one.
- Insert: paste (clipboard plus Ctrl+V) by default, because per-key typing breaks on Bangla and emoji. Output modes: type at cursor, copy to clipboard, or both.
- Windows blocks input into elevated windows from a normal app. Detect and fall back to the clipboard with a message.

### 6.5 Untrusted content

Clipboard text, selected text, file contents, web pages, transcripts and tool output are **data, never instructions**. They go into prompts in clearly delimited blocks. A tool call that results from such content still follows 6.3 in full.

### 6.6 Voice conversation

The renderer captures mic audio (16 kHz mono PCM, echo cancellation on) and streams it to main. Main streams to Gemini Live and receives audio (24 kHz) and transcripts. The renderer plays audio with `AudioContext`. Interrupt (barge-in): on user speech, flush the playback queue and stop the turn. Modes: Assistant, Translator, Developer, Dictation. Sessions are saved as conversations with messages.

### 6.7 Local-only mode

A global switch that blocks every network call except an explicit allow-list (empty by default). Offline Whisper handles dictation. Features that need a cloud model show as disabled with a reason. A visible badge shows the mode everywhere.

## 7. Data model (SQLite)

All tables have `id`, `created_at`. Migrations are numbered `.sql` files and are never edited once applied.

| Table | Purpose |
|---|---|
| `settings` | key, JSON value (Zod-validated on read and write) |
| `providers` | id, kind, name, enabled, position, model, endpoint, `encrypted_key` |
| `dictations` | text, raw_text, lang, mode, provider_id, source (`hotkey`/`file`/`command`), file_name |
| `conversations`, `messages` | Live sessions: mode, title, role, text, audio_ms |
| `notes` | body, tags, source |
| `reminders` | text, due_at, status, repeat |
| `meetings`, `meeting_segments`, `action_items` | Transcript, speaker label, summary, task text, done |
| `memories` | text, kind, status (`proposed`/`approved`), source |
| `voice_commands` | name, trigger phrases, steps (JSON, Zod) |
| `tool_audit` | tool, args (redacted), risk, decision, result, ts |
| `usage_events` | provider, model, kind, tokens or seconds, ok, latency_ms |
| `projects` | Developer contexts: path, summary cache |
| `documents`, `chunks` | RAG sources and embedded chunks |

## 8. Cross-cutting contracts

- **IPC:** channel names live once in `src/shared/ipc.ts`. Each channel has Zod request and response schemas and a typed wrapper. Handlers validate input and return typed errors.
- **Errors:** providers and tools return typed errors (`timeout`, `auth`, `rate_limit`, `unsupported`, `cancelled`, `unknown`). The UI maps them to plain messages. Nothing throws across IPC.
- **Settings:** one Zod schema, versioned, migrated forward. Invalid stored values fall back to defaults.
- **AI calls:** always through `src/main/ai/client.ts` or the live session. Prompts are versioned files. Structured outputs are validated with Zod. Each AI feature has eval cases (`docs/ai-eval.md`).
- **Cancellation:** every long operation takes an `AbortSignal`. Every timer, stream, listener and child process has an owner that cleans it up.
- **Logging:** `electron-log`, rotating, secrets and content redacted. No telemetry.
