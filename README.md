# Kothon

A voice assistant for Windows. Press a hotkey in any app, speak Bangla or English, and your words are typed at the cursor, polished by AI if you like.

Built with Electron, TypeScript, React and Gemini. Nothing is sent anywhere except to Google's Gemini API, with your own key.

## What it does

### Dictation

Press the hotkey (default `Ctrl+F9`), speak, press it again. The text appears where your cursor is, in any app.

| Mode              | What you get                                   |
| ----------------- | ---------------------------------------------- |
| Dictation         | Exactly what you said, with punctuation        |
| Smart English     | Grammar and wording fixed as you speak         |
| Professional      | Polite, clear tone for work messages           |
| Bangla to English | Speak Bangla, get natural English              |
| Translate         | What you said, in the language you choose      |

- **Recording modes:** press to start and stop, hold while speaking, or both.
- **Listening bar:** shows the time, and lets you pause, resume or stop.
- **Retry:** if a request fails, the audio is kept in memory for one retry. If the AI step fails, your raw transcript is pasted instead, so you never lose what you said.
- **Output:** type at the cursor, copy to the clipboard, or both.

### Edit selected text

Select text in any app and press the same hotkey. A small window opens where you type or speak what should change (for example "make it shorter"). Check the new text, then replace the selection or copy it.

- **Quick prompts** sit under the prompt box: Fix grammar, Improve, Professional, Shorter, Summarize, To English, To Bangla. Add, remove and reorder them in Settings.
- Selected text, prompts and results are never saved or logged.

### Library

Every dictation is saved on your computer. Search it, copy it again, or delete it. You choose how long history is kept, or turn it off.

### Settings

General, Voice (hotkeys, language, microphone), AI (API key, models), Quick prompts and Privacy.

## Getting started

You need Windows 10 or 11, Node.js 22.12 or newer, and a [Gemini API key](https://aistudio.google.com/apikey).

```
npm install
npm run dev
```

Open **Settings → AI**, paste your Gemini API key, and test the connection. The key is encrypted with Windows `safeStorage` and never leaves the main process.

## Commands

| Command                | What it does                                       |
| ---------------------- | -------------------------------------------------- |
| `npm run dev`          | Run the app with hot reload                        |
| `npm run typecheck`    | Type-check the main and renderer code              |
| `npm run lint`         | ESLint and Prettier check                          |
| `npm test`             | Unit and component tests (Vitest)                  |
| `npm run test:e2e`     | Build in e2e mode, then run Playwright             |
| `npm run dist`         | Build the Windows installer (NSIS)                 |
| `npm run icons`        | Regenerate icons from `resources/logo.svg`         |

Run Vitest from the repository root. End-to-end tests need `Ctrl+F9` to be free, so quit any running Kothon first.

## How it works

The **main process** holds all logic, secrets and network calls. Three sandboxed **renderer windows** only draw the UI:

- the main window (Home, Library, Settings),
- the overlay pill, which also records the microphone,
- the edit popup, which exists only while selected text is being edited.

```
hotkey → recording → speech to text (Gemini) → punctuation → AI mode → paste at cursor → history
```

| Folder               | Contents                                              |
| -------------------- | ----------------------------------------------------- |
| `src/main`           | Hotkeys, recording, pipeline, AI, database, windows   |
| `src/renderer`       | React UI for the three windows                        |
| `src/preload`        | The small, typed bridge between main and renderers    |
| `src/shared`         | IPC channels and Zod schemas, settings, constants     |
| `tests/unit`         | Main-process and shared logic                         |
| `tests/renderer`     | Component tests with jsdom                            |
| `tests/e2e`          | Playwright tests against a built app                  |

Pasting goes through the clipboard and `Ctrl+V`, because typing key by key breaks Bangla and emoji. The clipboard is restored afterwards. If the target app is elevated or cannot be focused, the text stays on the clipboard.

More detail for contributors is in [`CLAUDE.md`](CLAUDE.md).

## Privacy

- Your API key is encrypted on disk and never reaches a renderer; the UI only sees whether a key exists and its last four characters.
- Audio, transcripts and clipboard text are never written to logs.
- Data is stored locally in `kothon.db` (SQLite) in the app's user data folder. **Settings → Privacy** can clear it.
- The only network traffic is to the Gemini API.

## Tech

Electron, TypeScript, React 19, Tailwind CSS v4, shadcn/ui, `lucide-react`, SQLite (`better-sqlite3`), Zod, Vitest and Playwright. Dependencies are pinned to exact versions.

## Status

Version 0.1.0, work in progress. Windows only.
