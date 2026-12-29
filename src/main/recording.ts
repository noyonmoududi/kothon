import { createDictation } from './dictation'
import type { Overlay } from './overlay'

export interface RecordingDeps {
  overlay: Pick<Overlay, 'show' | 'hide'>
  foregroundWindow: () => bigint
}

/** One dictation from key press to result: the state machine and what each step does. */
export function createRecording({ overlay, foregroundWindow }: RecordingDeps) {
  let targetWindow = 0n

  const dictation = createDictation({
    start: () => {
      targetWindow = foregroundWindow()
      overlay.show({ state: 'listening' })
    },
    stop: () => {
      overlay.show({ state: 'processing' })
      // TODO(P02-F04): nothing is recorded yet, so there is nothing to wait for.
      queueMicrotask(() => {
        dictation.finish()
        overlay.show({ state: 'done' })
      })
    },
    cancel: overlay.hide,
  })

  return { dictation, targetWindow: () => targetWindow }
}
