# Kothon: Product Spec

Kothon (কথন, "speech, conversation") is a voice-controlled AI workspace for Windows. It runs in the tray, understands the user's context, and gets things done across the computer by voice. Bangla and English are first-class, including mixed speech.

This file is the product definition: principles, brand, roadmap, feature coverage, UI design and settings. How it is built is in `docs/architecture.md`. What to build in each step is in `docs/phases/`. AI quality gates are in `docs/ai-eval.md`. Link to those files, do not repeat their content.

## 1. Principles

1. **Voice first, works in any app.** A global hotkey is the main entry point.
2. **The human stays in control.** Nothing with side effects runs without an explicit click approval (architecture 6.3).
3. **Private by default.** Keys encrypted on disk, no telemetry, audio kept in memory, a Local-only mode.
4. **Bangla and English equally.** Detection, cleanup, translation and UI text must work for both.
5. **Fail soft.** Provider fallback everywhere. If AI processing fails, the raw transcript is still inserted. A dictation is never lost.
6. **One small task at a time.** Every feature is its own spec file that can be built, tested and ticked off alone.

## 2. Brand

- Name **Kothon**. Package `kothon`, app id `app.kothon.desktop`. (`kothon` was free on npm on 2026-12-29. Re-check before publishing anything.)
- Logo `resources/logo.svg`: the Bangla letter ক (ka), the first letter of কথন, in rounded white strokes. Three rising sound bars form its left side and its stem is a marigold text caret (voice becomes text). P00-F04 generates the `.ico`, PNG sizes and light/dark tray icons from it.
- Colors: river teal `#0F766E` to deep teal `#134E4A` (logo gradient), accent marigold `#FBBF24`. On a light taskbar the tray icon uses teal with a darker marigold `#B45309`. The whole app uses this palette: teal for buttons, switches, focus rings and the active nav item, neutrals with a slight teal tint. Marigold is only for small highlights such as the mic icon in the orb, never for text on a light background.
- UI text: short, plain, friendly, sentence case.

## 3. Roadmap

Four milestones from the product idea, split into 13 phases. Each phase is a folder in `docs/phases/` with a `README.md` and one file per feature. Live status is in `PROGRESS.md`.

| Milestone | Phases | Outcome |
|---|---|---|
| **M1 Core MVP** | 00 Scaffold, 01 App shell, 02 Hotkey/overlay/audio, 03 Dictation core, 04 Settings, 05 Smart writing, 06 Launcher + confirmation | Dictate anywhere, smart English, professional writing, rewrite, clipboard assistant, open apps |
| **M2 AI Assistant** | 07 Voice conversation, 08 Commands + automation, 09 Meetings + productivity | Real-time voice chat, custom commands, file search, context, meetings, notes, reminders |
| **M3 Developer Assistant** | 10 Developer assistant | Project context, code explain, bugs, git, terminal, API, docs, tests |
| **M4 Advanced AI** | 11 Agents, RAG, memory, tools | Function calling, LangGraph agent, RAG, personal memory, custom tools |
| Release | 12 Polish and release | Usage and quota, Local-only mode (Whisper), onboarding, installer |

Out of scope for v1: macOS and Linux, mobile, accounts and cloud sync, wake word, screen monitoring, local LLMs.

## 4. Feature coverage

Every item from the product idea, mapped to the feature spec files that deliver it (`P03-F02` is `docs/phases/phase-03-*/F02-*.md`).

| Group | Feature | Feature IDs |
|---|---|---|
| Voice and dictation | Global voice dictation | P02-F01 to F05, P03-F06 |
| | Bangla to English | P05-F04 |
| | Smart dictation | P05-F02 |
| | Professional writing | P05-F03 |
| | Text rewrite | P05-F05 |
| | Text summarization | P05-F06 |
| | Multilingual (Bangla, English, mixed) | P03-F04, P05-F04 |
| | Custom voice commands | P08-F02 |
| AI voice conversation | Real-time conversation, voice response | P07-F01, F02, F05 |
| | Interrupt support | P07-F03 |
| | Conversation history | P07-F06 |
| | Context awareness | P07-F07 (session), P08-F08 (active app, selection, clipboard) |
| | Multiple AI modes | P07-F04 |
| Desktop automation | Application launcher | P06-F05 |
| | Quick search (web) | P06-F06 |
| | Window management | P08-F03 |
| | Keyboard shortcuts | P08-F04 |
| | Mouse automation | P08-F05 |
| | Clipboard assistant | P05-F07 |
| | File search | P08-F06 |
| | File operations (with approval) | P08-F07 |
| Developer assistant | Project context | P10-F01 |
| | Code explanation | P10-F02 |
| | Code generation | P10-F03 |
| | Bug analysis | P10-F04 |
| | Terminal assistant | P10-F05 |
| | Git assistant | P10-F06 |
| | API assistant | P10-F07 |
| | Documentation generator | P10-F08 |
| | Test assistant | P10-F09 |
| Meeting and productivity | Meeting transcription | P09-F01, F02 |
| | Meeting summary, action items | P09-F03 |
| | Email assistant, message assistant | P05-F08 |
| | Reminder | P09-F05 |
| | Quick notes | P09-F04 |
| | Daily summary | P09-F06 |
| AI intelligence | Confirmation system | P06-F01, F02, F03, F07 |
| | Function calling | P11-F01 |
| | Agent workflow | P11-F02 |
| | Multi-step automation | P11-F03 |
| | RAG | P11-F04, F05 |
| | Personal memory | P11-F06 |
| | Custom tools | P11-F07 |
| | Prompt-injection defense | P11-F08 |
| Settings | API key management | P04-F01, F02 |
| | AI model selection | P04-F03 |
| | Microphone selection | P04-F04 |
| | Global shortcut customization, language selection | P04-F05 |
| | Dark / light theme | P01-F05, P04-F06 |
| | Voice selection | P07-F07 |
| | Conversation history management | P07-F06 |
| | Usage statistics | P12-F01 (recorded from P03-F08) |
| | API quota monitoring | P12-F02 |
| | Local-only mode | P12-F03, F04 |
| | Privacy controls | P04-F06, P12-F05 |
| From the dictation demo | Tray, close-to-tray, autostart | P01-F02, F03 |
| | Overlay, hold/toggle/both hotkey | P02-F01 to F03 |
| | Output modes, provider fallback | P03-F05, P03-F01 |
| | History search, file transcription | P03-F07, P09-F02 |

## 5. UI and design system

Covers the lean MVP only: main window, overlay, selected-text popup and tray. A deferred feature gets its design here when it is picked up again.

**Library:** shadcn/ui on Tailwind v4, zinc base retinted to the brand teal (section 2). Add components with the shadcn CLI, never hand-copy. Expected components: Button, Card, Input, Textarea, Label, Select, Switch, Slider, Tabs, Badge, Progress, Separator, ScrollArea, Tooltip, Dialog, AlertDialog, Sheet, DropdownMenu, Command, Sidebar, Table, Skeleton, Sonner.

**Look:** modern, calm, dense but airy. 0.625rem radius, hairline borders, almost no shadows, 14 px body text, subtle 150 ms motion that respects `prefers-reduced-motion`. Light and dark follow the system with a manual override.

**Spacing:** 4 px grid. Page padding 24, gap between cards 16, card padding 16, gap between related controls 8. Controls are 36 px high, popup chips and buttons 32 px.

**Tokens:** shadcn CSS variables in `globals.css` plus `--brand`, `--brand-foreground`, `--brand-deep`, `--brand-accent`. Components use tokens only, see `.claude/rules/frontend.md`.

### 5.1 Main window

Left sidebar, 208 px: logo and name, then Home, History, Settings, with the status (Running or Paused, dot plus text) at the bottom. The content area has the page title and one left-aligned column, at most 720 px wide. No top bar controls.

| Page | Content | States |
|---|---|---|
| Home | Status card (ready, paused, or what is missing), current hotkeys (dictate, selected text), last result with Copy | No API key: "Add your Gemini API key" with a button to Settings. No result yet: "Press Ctrl+F9 and speak" (shows the current hotkey) |
| History | Search field, list newest first (text, time, language), Copy and Delete on each row. Delete asks first (AlertDialog) | Loading: skeleton rows. Empty: how to make the first dictation. No match: "Nothing found" with Clear search. Error: message with Retry |
| Settings | One scrolling page with three groups. **Gemini:** API key (save, replace, delete, test), model name. **Dictation:** microphone, language, dictate hotkey (default Ctrl+F9), selected-text hotkey (default Ctrl+F10). **App:** theme, start with Windows | Errors show under the field they belong to. Changes save at once; the API key has its own Save button |

### 5.2 Overlay pill

Shown while dictating, bottom center of the display with the cursor, 24 px above the taskbar. 360 x 56 px, full radius, 12 px side padding, 12 px gaps. It never takes focus, so it has no keyboard controls: the dictate hotkey stops the recording.

```
 ╭──────────────────────────────────────────────╮
 │ (mic)  ▂▅▇▃▆▂▅▃▁   Listening          [ EN ] │
 ╰──────────────────────────────────────────────╯
   orb    waveform    status text        language
```

| State | Orb | Waveform | Status text | Ends |
|---|---|---|---|---|
| Listening (only once the microphone is open) | `--brand` to `--brand-deep`, mic icon in `--brand-accent` | Live | Listening | Hotkey pressed or released |
| Processing | Spinner | Flat | Processing | Result or error |
| Done | Check icon | Hidden | Done | Hides after 1.5 s |
| Error | Alert icon, `--destructive` | Hidden | What happened and what to do, two lines at most | Hides after 5 s |

The language chip (EN, BN or Mixed) appears once the language is detected. Before that the space stays empty.

### 5.3 Selected-text popup

Opened by the selected-text hotkey, 420 px wide, 8 px below the cursor. It flips above or shifts sideways to stay on the display. 12 px padding, 12 px between rows, card radius, hairline border. Height follows the content: the result area is 96 to 240 px, then scrolls.

```
 ╭────────────────────────────────────────────────────╮
 │ [Summarize] [Fix grammar] [Write naturally]        │
 │ [Professional] [Shorter]                    (mic)  │
 │ ┌────────────────────────────────────────────────┐ │
 │ │ Result text                                    │ │
 │ │                                                │ │
 │ └────────────────────────────────────────────────┘ │
 │ [Cancel]          [Copy] [Generate again] [Replace]│
 ╰────────────────────────────────────────────────────╯
```

The selection is captured before the popup opens, because the popup takes focus for the keyboard. Replace closes the popup, returns focus to the source app and pastes over the selection. Cancel changes nothing.

| State | Result area | Buttons |
|---|---|---|
| Ready | "Choose a command or speak one" | Cancel |
| No selection | "No text selected. Select some text and press Ctrl+F10 again" (shows the current hotkey). Chips and mic are disabled | Cancel |
| Listening | Waveform and "Listening". The mic button stops it | Cancel |
| Loading | Skeleton lines. The chosen chip stays marked | Cancel (stops the request) |
| Result | The new text, read-only and selectable | All. Replace is primary (`--brand`) and has focus |
| Error | What happened and what to do next. The selection is unchanged | Generate again, Cancel |

Keyboard: Enter is Replace, but only in the Result state. On any other focused button or chip, Enter activates that control. Esc is Cancel in every state. Tab goes chips, mic, result, buttons; arrow keys move between chips. Buttons that do not apply are disabled, not hidden, so the layout does not jump.

### 5.4 Tray

The icon follows the taskbar theme (light or dark) and its tooltip says Running or Paused. Double-click opens the main window. Menu: **Open**, **Pause hotkeys** (Resume hotkeys while paused), **Settings**, **Quit**.

## 6. Settings catalogue

General (theme, autostart, close-to-tray, show overlay, notifications) · Providers and keys (order, enable, add, key save/replace/delete, test) · Models (STT, text AI, Live, embeddings: provider plus model name) · Audio (microphone, reply voice, echo cancellation) · Language (auto-detect or fixed, mixed-language policy) · Dictation (hotkey, command hotkey, per-mode hotkeys, hold/toggle/both, output mode) · Privacy (history on/off and retention, clear all data, context sources allowed, Local-only mode, audit log) · Usage (stats, quota limits and warnings).

## 7. Non-functional requirements

- Overlay visible within 150 ms of the hotkey. Idle memory under 200 MB, idle CPU near zero (no polling).
- A provider error never crashes the app. One dictation at a time.
- No telemetry. Logs never contain keys, audio or transcript text by default.
- Settings and database schemas are versioned and migrate forward.
- Meeting recording shows a persistent indicator and a consent reminder. Recording other people is the user's legal responsibility.

## 8. Open decisions

Ask the user before the feature that needs the answer and record it in `PROGRESS.md`.

| Decision | Needed by |
|---|---|
| Default Gemini models for text, STT and Live (check current docs and propose) | P03-F02, P05-F01, P07-F01 |
| Mixed Bangla and English output: Bangla script, English letters, or as spoken | P05-F04 |
| Mouse automation scope: coordinates only, or UI Automation element targeting | P08-F05 |
| Daily summary: which data sources are allowed | P09-F06 |
| RAG embedding model and default indexed folders | P11-F04 |
| Whisper model size and the Bangla quality target | P12-F04 |
| Code-signing certificate | P12-F09 |
