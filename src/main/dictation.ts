export type DictationState = 'idle' | 'listening' | 'processing'

export interface DictationEffects {
  start: () => void
  stop: () => void
  cancel: () => void
}

/** One dictation at a time. Presses that do not fit the state are ignored. */
export function createDictation(effects: DictationEffects) {
  let state: DictationState = 'idle'

  return {
    state: () => state,

    press(): void {
      if (state === 'idle') {
        state = 'listening'
        effects.start()
      } else if (state === 'listening') {
        state = 'processing'
        effects.stop()
      }
    },

    /** The recording has been handled. */
    finish(): void {
      if (state === 'processing') state = 'idle'
    },

    cancel(): void {
      if (state === 'idle') return
      state = 'idle'
      effects.cancel()
    },
  }
}
