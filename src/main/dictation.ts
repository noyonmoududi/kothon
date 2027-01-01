import { HOLD_THRESHOLD_MS } from '@shared/constants'
import type { RecordingMode } from '@shared/schemas'

export type DictationState = 'idle' | 'listening' | 'processing'

export interface DictationEffects {
  start: () => void
  stop: () => void
  cancel: () => void
  /** A new dictation was asked for while the last one is still processing. */
  busy: () => void
}

/** One dictation at a time. Events that do not fit the state are ignored. */
export function createDictation(effects: DictationEffects, now: () => number = Date.now) {
  let state: DictationState = 'idle'
  let keyHeld = false
  /** When the held key started the recording; unset if it did not. */
  let startedAt: number | undefined

  function start(): void {
    state = 'listening'
    effects.start()
  }

  function stop(): void {
    state = 'processing'
    effects.stop()
  }

  /** Toggle behavior: one press starts, the next one stops. */
  function press(): void {
    if (state === 'idle') start()
    else if (state === 'listening') stop()
    else effects.busy()
  }

  function end(): void {
    if (state === 'idle') return
    state = 'idle'
    effects.cancel()
  }

  return {
    state: () => state,
    press,

    keyDown(mode: RecordingMode): void {
      // A held key repeats. Only the first event counts.
      if (keyHeld) return
      keyHeld = true
      startedAt = state === 'idle' && mode !== 'toggle' ? now() : undefined
      if (mode === 'hold') {
        if (state === 'idle') start()
        else if (state === 'processing') effects.busy()
      } else press()
    },

    keyUp(mode: RecordingMode): void {
      if (!keyHeld) return
      keyHeld = false
      if (state !== 'listening') return
      if (mode === 'hold') stop()
      // In `both`, a short tap leaves the recording running until the next tap.
      else if (mode === 'both' && startedAt !== undefined && now() - startedAt > HOLD_THRESHOLD_MS)
        stop()
    },

    /** Processing again without a recording, for Retry. False if something else is running. */
    resume(): boolean {
      if (state !== 'idle') return false
      state = 'processing'
      return true
    },

    /** The recording has been handled. */
    finish(): void {
      if (state === 'processing') state = 'idle'
    },

    /** The user gave up, or the hotkey was taken away, so a key release may never come. */
    cancel(): void {
      keyHeld = false
      end()
    },

    /** Recording broke. A key still held stays held, or its repeats would start over. */
    fail: end,
  }
}

export type Dictation = ReturnType<typeof createDictation>
