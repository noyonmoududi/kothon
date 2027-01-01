import {
  DICTATION_MESSAGES,
  EDIT_MESSAGES as TEXT,
  INSERT_MESSAGES,
  MAX_RECORDING_MS,
  MIN_RECORDING_MS,
  RECORDING_MESSAGES,
  RECORDING_TIMEOUT_MS,
} from '@shared/constants'
import type { AudioInput } from '@shared/audio-input'
import type { EditAction, EditView } from '@shared/edit'
import type { OverlayView } from '@shared/overlay'
import type { RecorderCommand, RecordingFailure } from '@shared/recorder'
import { wavDurationMs } from '@shared/wav'
import type { EditPopup } from './edit-window'
import type { InsertResult } from './insert/insert'
import type { Selection } from './insert/selection'
import { ProviderError } from './providers/types'

export type SpokenPrompt = { ok: true; text: string } | { ok: false; message: string }

export interface EditDeps {
  popup: EditPopup
  rewrite: (instruction: string, selection: string, signal: AbortSignal) => Promise<string>
  transcribe: (audio: Buffer, signal: AbortSignal) => Promise<SpokenPrompt>
  /** Must not throw. */
  insert: (text: string, window: bigint) => Promise<InsertResult>
  copy: (text: string) => Promise<void>
  /** The recorder lives in the overlay and is shared with dictation. */
  record: (command: RecorderCommand) => void
  nextRecordingId: () => number
  audioInput: () => AudioInput
  /** Says something after the popup has closed. */
  notify: (view: NonNullable<OverlayView>) => void
  /** Whether a dictation is running. */
  isBusy: () => boolean
  log: { warn: (message: string, error?: unknown) => void }
}

/** One popup, from the hotkey until it closes. Work for an older one is ignored. */
interface Session {
  target: bigint
  view: EditView
  /** Aborts the speech or AI request that is running. */
  work?: AbortController
  recording?: { id: number; startedAt: number; listenedMs: number }
  /** The length limit while listening, then the wait for the audio. */
  timer?: ReturnType<typeof setTimeout>
  replacing?: boolean
}

/** Rewrites the selected text of any app as asked, and replaces it once the user confirms. */
export function createSelectionEdit(deps: EditDeps) {
  const { popup, log } = deps
  let session: Session | undefined

  /** Changes what is on screen. `message` is only kept when it is given again. */
  function update(current: Session, change: Partial<EditView>): void {
    current.view = { ...current.view, message: undefined, ...change }
    popup.show(current.view)
  }

  function close(): void {
    const closing = session
    if (!closing) return
    session = undefined
    clearTimeout(closing.timer)
    closing.work?.abort()
    if (closing.recording) deps.record({ type: 'cancel', id: closing.recording.id })
    popup.close()
  }

  function open(target: bigint, selection: Exclude<Selection, { kind: 'none' }>): void {
    close()
    const found = selection.kind === 'text'
    const view: EditView = {
      state: found ? 'ready' : 'unavailable',
      selection: found ? selection.text : '',
      instruction: '',
      spoken: 0,
      ...(!found && { message: TEXT.tooLong }),
    }
    session = { target, view }
    popup.open()
    popup.show(view)
  }

  async function run(current: Session, instruction: string): Promise<void> {
    const work = new AbortController()
    current.work = work
    update(current, { state: 'rewriting', instruction, result: undefined })
    try {
      const result = await deps.rewrite(instruction, current.view.selection, work.signal)
      if (session === current) update(current, { state: 'ready', result })
    } catch (error) {
      if (session !== current) return
      // The kind only: anything else could carry the text.
      const kind = error instanceof ProviderError ? error.kind : 'unknown'
      log.warn(`Editing selected text failed: ${kind}`)
      update(current, { state: 'ready', message: TEXT.failed[kind] })
    }
  }

  function startListening(current: Session): void {
    if (deps.isBusy()) return update(current, { message: DICTATION_MESSAGES.busy })
    const id = deps.nextRecordingId()
    current.recording = { id, startedAt: Date.now(), listenedMs: 0 }
    current.timer = setTimeout(() => stopListening(current), MAX_RECORDING_MS)
    update(current, { state: 'listening' })
    deps.record({ type: 'start', id, input: deps.audioInput() })
  }

  function stopListening(current: Session): void {
    const { recording } = current
    if (!recording) return
    clearTimeout(current.timer)
    recording.listenedMs = Date.now() - recording.startedAt
    current.timer = setTimeout(
      () => endListening(current, RECORDING_MESSAGES.noAudio),
      RECORDING_TIMEOUT_MS,
    )
    update(current, { state: 'transcribing' })
    deps.record({ type: 'stop', id: recording.id })
  }

  /** Back to where it was before the microphone was used. */
  function endListening(current: Session, message?: string): void {
    clearTimeout(current.timer)
    current.recording = undefined
    update(current, { state: 'ready', message })
  }

  async function useSpeech(current: Session, audio: Buffer): Promise<void> {
    const work = new AbortController()
    current.work = work
    const spoken = await deps.transcribe(audio, work.signal).catch((error: unknown) => {
      if (!work.signal.aborted) log.warn('A spoken prompt could not be transcribed', error)
      return { ok: false as const, message: DICTATION_MESSAGES.failed.unknown }
    })
    if (session !== current) return
    if (!spoken.ok) return update(current, { state: 'ready', message: spoken.message })
    current.view = { ...current.view, spoken: current.view.spoken + 1 }
    await run(current, spoken.text)
  }

  async function replace(current: Session, text: string): Promise<void> {
    current.replacing = true
    // Hidden, not closed: the text is still needed if it can be neither pasted nor copied.
    popup.hide()
    const inserted = await deps.insert(text, current.target)
    if (session !== current) return
    current.replacing = false
    if (!inserted.ok) return update(current, { message: TEXT.lost })
    close()
    if (inserted.method === 'copied' && inserted.reason) {
      const message = INSERT_MESSAGES[inserted.reason]
      deps.notify({ state: 'done', message, notice: true, urgent: true })
    }
  }

  async function copy(current: Session, text: string): Promise<void> {
    const message = await deps.copy(text).then(
      () => TEXT.copied,
      () => TEXT.lost,
    )
    // A new prompt may be running by now.
    if (session === current && current.view.result === text) update(current, { message })
  }

  function toggleListening(current: Session): void {
    if (current.view.state === 'ready') startListening(current)
    else if (current.view.state === 'listening') stopListening(current)
  }

  return {
    open,

    /** The hotkey while the popup has the keyboard: its microphone button. */
    press(): void {
      if (session && !session.replacing) toggleListening(session)
    },

    isFocused: () => session !== undefined && popup.isFocused(),

    /** Something was done in the popup. What does not fit the state is ignored. */
    action(request: EditAction): void {
      const current = session
      if (!current || current.replacing) return
      if (request.action === 'cancel') return close()
      if (request.action === 'listen') return toggleListening(current)
      const { state, result } = current.view
      if (state !== 'ready') return
      if (request.action === 'run') void run(current, request.instruction)
      else if (result === undefined) return
      else if (request.action === 'copy') void copy(current, result)
      else void replace(current, result)
    },

    /** Finished audio from the overlay. Ignored unless this asked for it. */
    complete(id: number, audio: ArrayBuffer): void {
      const current = session
      const recording = current?.recording
      if (!current || recording?.id !== id || current.view.state !== 'transcribing') return
      const duration = wavDurationMs(audio)
      if (duration === null) return endListening(current, RECORDING_MESSAGES.noAudio)
      // An accidental press.
      if (duration === 0 || recording.listenedMs < MIN_RECORDING_MS) return endListening(current)
      clearTimeout(current.timer)
      current.recording = undefined
      void useSpeech(current, Buffer.from(audio))
    },

    /** The overlay could not record. */
    failed(id: number, reason: RecordingFailure): void {
      if (session?.recording?.id === id) endListening(session, RECORDING_MESSAGES[reason])
    },

    /** Whether the microphone is in use here, so that no dictation may take it. */
    isListening: () => session?.recording !== undefined,
    close,
  }
}

export type SelectionEdit = ReturnType<typeof createSelectionEdit>
