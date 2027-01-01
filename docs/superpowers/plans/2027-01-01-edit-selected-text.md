# Edit selected text: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

> **Superseded in part:** the separate Ctrl+F10 hotkey and the terminal refusal were replaced. See "Changed after first use" in the spec.

**Goal:** Select text anywhere, press Ctrl+F10, type or say a change, check the result, and replace the selection on confirmation.

**Architecture:** A controller in main (`edit-selection.ts`) owns one edit session. It reads the selection with Ctrl+C, drives a separate focusable popup window over IPC, borrows the overlay's recorder for speech, and pastes with the existing inserter.

**Spec:** `docs/superpowers/specs/2027-01-01-edit-selected-text-design.md`

## Global constraints

- The overlay never takes focus. Every window comes from `createSecureWindow`.
- No selection, prompt, result or clipboard text in logs or error messages.
- Limits and timeouts live in `src/shared/constants.ts`. No new dependencies.
- The popup is created on demand and destroyed on close, so no text stays in a hidden window.
- No commits unless the user asks: the working tree has unrelated staged changes.

## Review focus

1. Enter held from running a prompt must not confirm the result. (Task 4)
2. Nothing selected: the clipboard is unchanged and the old clipboard text is never shown as the selection. (Task 1)
3. Cancel while the AI or speech provider is working: a late answer does nothing. (Task 3)
4. The clipboard cannot be written on Replace: the result comes back on screen and is not lost. (Task 3)
5. Whitespace and line breaks around the selection survive the rewrite. (Task 2)

## Task 1: Read the selection

**Files:** create `src/main/insert/selection.ts`; modify `src/main/user32.ts`, `src/main/insert/elevation.ts`, `src/main/insert/target.ts`, `src/shared/constants.ts`; test `tests/unit/selection.test.ts`.

**Produces:** `createSelectionReader({ clipboard, target, log, delay? }).read(window: bigint): Promise<SelectionResult>`, where `SelectionResult = { ok: true; text: string } | { ok: false; reason: SelectionFailure }` and `SelectionFailure = 'empty' | 'terminal' | 'elevated' | 'focus' | 'keys' | 'blocked' | 'too-long' | 'clipboard'`. `SelectionTarget` has `foregroundWindow`, `isElevated`, `isTerminal`, `modifierHeld`, `sendCopy`, `clipboardSequence`.

- [ ] Failing tests: text returned and every old format restored; unchanged sequence number gives `empty`; whitespace only gives `empty`; terminal and elevated windows refused with `sendCopy` never called; held modifier gives `keys`; over the limit gives `too-long`.
- [ ] Implement. The clipboard sequence number tells a copy from nothing selected, so the clipboard is not cleared first.

## Task 2: Rewrite prompt

**Files:** create `src/main/ai/prompts/edit.ts`, `src/main/ai/edit.ts`; modify `src/main/ai/client.ts` (optional `timeoutMs` per request); test `tests/unit/edit-prompt.test.ts`.

**Produces:** `runEdit(ai: AiClient, instruction: string, selection: string, signal: AbortSignal): Promise<string>`.

- [ ] Failing tests: selection and instruction only in the user turn, each in its own block; neither can close a block; surrounding whitespace is kept.
- [ ] Implement.

## Task 3: Session controller

**Files:** create `src/shared/edit.ts`, `src/main/edit-selection.ts`; modify `src/main/recording.ts` (optional `nextId`), `src/main/pipeline.ts` (export `timeoutFor`, `failureMessage`); test `tests/unit/edit-selection.test.ts`.

**Produces:** `EditView = { state: 'ready' | 'listening' | 'transcribing' | 'rewriting' | 'unavailable'; selection; instruction; spoken: number; result?; message? } | null`; `EditAction = run(instruction) | listen | copy | replace | cancel`; `createSelectionEdit(deps)` with `press`, `action`, `complete`, `failed`, `isListening`, `close`.

- [ ] Failing tests: typed flow to Replace; nothing pasted before Replace; replace twice pastes once; spoken flow runs the spoken words; speech failure keeps the result; AI failure shows a message; cancel aborts and ignores late answers; clipboard failure brings the result back; a paste fallback is reported; busy dictation blocks it; the hotkey outside the popup starts over.
- [ ] Implement.

## Task 4: Popup window and UI

**Files:** create `src/main/edit-window.ts`, `src/renderer/edit.html`, `src/renderer/edit/{main.tsx,EditPopup.tsx,view-store.ts,edit.css}`; modify `electron.vite.config.ts`, `src/main/windows.ts`, `src/shared/ipc.ts`, `src/preload/index.ts`, `src/main/ipc-handlers.ts`, `tests/renderer/setup-dom.ts`; tests `tests/unit/edit-window.test.ts`, `tests/renderer/edit-popup.test.tsx`, `tests/unit/ipc-handlers.test.ts`.

**Produces:** channel `edit:action` (popup only), event `edit:view`, `KothonApi.editAction`, `KothonApi.onEditView`, `popupBounds(point, area)`.

- [ ] Failing tests: bounds flip and clamp; Enter in the box runs; Replace needs its own key press; Esc cancels; unavailable disables the prompt; the channel refuses other windows; the popup cannot clear data.
- [ ] Implement.

## Task 5: Hotkey, settings and wiring

**Files:** modify `src/shared/schemas.ts` (`editHotkey: hotkeySchema.nullable()`, default `Control+F10`), `src/main/hotkey.ts` (`apply(undefined)`), `src/main/index.ts`, settings hook and pages, `CLAUDE.md`; tests `tests/unit/hotkey.test.ts`, `tests/renderer/settings.test.tsx`, `tests/e2e/edit-selection.spec.ts`, `tests/e2e/security.spec.ts`.

**Produces:** `activeEditHotkey(settings): string | null`, which is null when dictation or a mode already uses the key; `KothonApi.setEditHotkey(accelerator: string | null)`.

- [ ] Failing tests, then implement.
- [ ] E2E with real keys: select, Ctrl+F10, type, Enter, Replace; the text changes and the old clipboard returns. Esc leaves everything unchanged.
- [ ] Full unit, type, lint, format and E2E checks.
