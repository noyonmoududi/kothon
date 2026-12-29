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

  const dictation = createDictation({
    start: () => {
      targetWindow = foregroundWindow()
      id += 1
      overlay.show({ state: 'listening' })
      overlay.record({ type: 'start', id })
    },
    stop: () => {
      overlay.show({ state: 'processing' })
      overlay.record({ type: 'stop', id })
      // TODO(P02-F05): wait for the audio.
      queueMicrotask(() => {
        dictation.finish()
        overlay.show({ state: 'done' })
      })
    },
    cancel: () => {
      overlay.record({ type: 'cancel', id })
      overlay.hide()
    },
  })

  return { dictation, targetWindow: () => targetWindow }
}
