---
paths:
  - "src/main/**"
  - "src/preload/**"
  - "src/shared/**"
---

# Electron rules

- Every `BrowserWindow` uses `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` (unless a documented dependency forces otherwise), `webSecurity: true`, and a strict CSP. No remote content. Block navigation and `window.open` except to an allow-list.
- The preload exposes a small typed API through `contextBridge`. It never exposes `ipcRenderer`, Node modules, file paths or secrets.
- IPC channel names are defined once in `src/shared/ipc.ts`. Each channel has a Zod schema for its request and response. Handlers validate input and return typed errors.
- The overlay window must never take focus: `focusable: false`, `show` through `showInactive()`, always on top, transparent. Do not call `focus()` on it.
- Long work (audio, ffmpeg, whisper, indexing, custom tools) runs off the main thread or in child processes. The main process must stay responsive.
- Every timer, stream, listener and child process has an owner that cleans it up. Use `AbortController` for cancellable work and for timeouts.
- Windows specifics: `globalShortcut` has no key-up, so use `uiohook-napi` for hold-to-talk. Input into elevated windows is blocked by Windows, so detect and fall back to the clipboard.
- Settings and database changes go through numbered migrations. Never edit an applied migration.
