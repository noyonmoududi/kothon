import {
  MAX_RECORDING_MS,
  MIN_RECORDING_MS,
  RECORDING_TIMEOUT_MS,
  RECORDING_MESSAGES as TEXT,
} from '@shared/constants'
import type { RecordingFailure } from '@shared/recorder'
import { wavDurationMs } from '@shared/wav'
import { createDictation } from './dictation'
import type { Overlay } from './overlay'

export interface RecordingDeps {
  overlay: Pick<Overlay, 'show' | 'hide' | 'record'>
  foregroundWindow: () => bigint
}

/** One dictation from key press to result: the state machine and what each step does. */
export function createRecording({ overlay, foregroundWindow }: RecordingDeps) {
  let targetWindow = 0n
  let id = 0
  let limitReached = false
  let startedAt = 0
  let listenedMs = 0
  /** The length limit while listening, then the wait for the audio. */
  let timer: ReturnType<typeof setTimeout> | undefined
  /** Held in memory only. Writing it anywhere is the debug action's job alone. */
  let lastRecording: ArrayBuffer | undefined

  const showError = (message: string) => overlay.show({ state: 'error', message })

  const dictation = createDictation({
    start: () => {
      targetWindow = foregroundWindow()
      id += 1
      limitReached = false
      startedAt = Date.now()
      overlay.show({ state: 'listening' })
      overlay.record({ type: 'start', id })
      timer = setTimeout(() => {
        limitReached = true
        dictation.press()
      }, MAX_RECORDING_MS)
    },
    stop: () => {
      clearTimeout(timer)
      listenedMs = Date.now() - startedAt
      overlay.show({ state: 'processing' })
      overlay.record({ type: 'stop', id })
      timer = setTimeout(() => {
        dictation.fail()
        showError(TEXT.noAudio)
      }, RECORDING_TIMEOUT_MS)
    },
    cancel: () => {
      clearTimeout(timer)
      overlay.record({ type: 'cancel', id })
      overlay.hide()
    },
  })

  return {
    dictation,
    targetWindow: () => targetWindow,
    lastRecording: () => lastRecording,

    /** The finished audio from the overlay. */
    complete(recordingId: number, audio: ArrayBuffer): void {
      if (recordingId !== id || dictation.state() !== 'processing') return
      clearTimeout(timer)
      dictation.finish()
      const duration = wavDurationMs(audio)
      if (duration === null) return showError(TEXT.noAudio)
      // An accidental tap: nothing is kept and nothing is sent anywhere. Judged by how long
      // the user was listening, as the microphone takes a moment to open.
      if (listenedMs < MIN_RECORDING_MS || duration === 0) return overlay.hide()
      lastRecording = audio
      // TODO(P03-F06): transcribe the audio.
      overlay.show({ state: 'done', ...(limitReached && { message: TEXT.limit }) })
    },

    /** The overlay could not record. */
    failed(recordingId: number, reason: RecordingFailure): void {
      if (recordingId !== id || dictation.state() === 'idle') return
      dictation.fail()
      showError(TEXT[reason])
    },

    destroy: () => clearTimeout(timer),
  }
}
