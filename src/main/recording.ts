import {
  MAX_RECORDING_MS,
  MIN_RECORDING_MS,
  OVERLAY_RETRY_MS,
  DICTATION_MESSAGES,
  RECORDING_TIMEOUT_MS,
  RECORDING_MESSAGES as TEXT,
} from '@shared/constants'
import type { AudioInput } from '@shared/audio-input'
import type { OverlayView } from '@shared/overlay'
import type { RecordingFailure } from '@shared/recorder'
import { wavDurationMs } from '@shared/wav'
import { clockElapsed, isPaused, pauseClock, resumeClock, startClock } from '@shared/clock'
import { createDictation } from './dictation'
import type { Overlay } from './overlay'
import { DATA_CLEARED, type Pipeline } from './pipeline'

export interface RecordingDeps {
  overlay: Pick<Overlay, 'show' | 'hide' | 'record'>
  foregroundWindow: () => bigint
  pipeline: Pick<Pipeline, 'run'>
  /** Read at each start, so a changed setting applies to the next recording. */
  audioInput: () => AudioInput
  /** Shared with everything else that uses the recorder, so that no audio is mixed up. */
  nextId?: () => number
}

/** One dictation from key press to result: the state machine and what each step does. */
export function createRecording(deps: RecordingDeps) {
  const { overlay, foregroundWindow, pipeline } = deps
  let targetWindow = 0n
  let id = 0
  let limitReached = false
  /** The recording time without pauses. The length limit counts this, not the wall clock. */
  let clock = startClock(0)
  let listenedMs = 0
  /** The length limit while listening, then the wait for the audio. */
  let timer: ReturnType<typeof setTimeout> | undefined
  /** Held in memory only. Writing it anywhere is the debug action's job alone. */
  let lastRecording: ArrayBuffer | undefined
  /** Aborts the transcription and insert that are running. */
  let processing: AbortController | undefined
  /** A failed dictation, for one Retry. Memory only. */
  let failed:
    | { audio: Buffer; targetWindow: bigint; view: NonNullable<OverlayView>; note?: string }
    | undefined
  let retryTimer: ReturnType<typeof setTimeout> | undefined

  const showError = (message: string) => overlay.show({ state: 'error', message })

  function dropRetry(): void {
    clearTimeout(retryTimer)
    failed = undefined
  }

  /** Shows the failure with its Retry button, for as long as the audio is kept. */
  function offerRetry(next: NonNullable<typeof failed>): void {
    clearTimeout(retryTimer)
    failed = next
    retryTimer = setTimeout(dropRetry, OVERLAY_RETRY_MS)
    overlay.show({ ...next.view, retry: true })
  }

  /** Runs the pipeline and shows how it ended, unless it was cancelled meanwhile. */
  async function process(audio: Buffer, mayRetry: boolean, note?: string): Promise<void> {
    const controller = new AbortController()
    processing = controller
    const { view, canRetry } = await pipeline.run({
      audio,
      targetWindow,
      signal: controller.signal,
      note,
    })
    // A cancelled run is not the current one any more.
    if (controller.signal.aborted || processing !== controller) return
    processing = undefined
    dictation.finish()
    if (!view) return overlay.hide()
    if (canRetry && mayRetry) offerRetry({ audio, targetWindow, view, note })
    else overlay.show(view)
  }

  /** Stops the recording once the time heard, not counting pauses, reaches the limit. */
  function armLimit(): void {
    clearTimeout(timer)
    const left = Math.max(0, MAX_RECORDING_MS - clockElapsed(clock, Date.now()))
    timer = setTimeout(() => {
      limitReached = true
      dictation.press()
    }, left)
  }

  const dictation = createDictation({
    start: () => {
      targetWindow = foregroundWindow()
      id = deps.nextId?.() ?? id + 1
      limitReached = false
      clock = startClock(Date.now())
      overlay.show({ state: 'listening', clock })
      overlay.record({ type: 'start', id, input: deps.audioInput() })
      armLimit()
    },
    stop: () => {
      clearTimeout(timer)
      // Unknown after a start from the tray: the window in front when the user stops.
      if (targetWindow === 0n) targetWindow = foregroundWindow()
      listenedMs = clockElapsed(clock, Date.now())
      overlay.show({ state: 'processing' })
      overlay.record({ type: 'stop', id })
      timer = setTimeout(() => {
        dictation.fail()
        showError(TEXT.noAudio)
      }, RECORDING_TIMEOUT_MS)
    },
    cancel: () => {
      clearTimeout(timer)
      processing?.abort()
      processing = undefined
      overlay.record({ type: 'cancel', id })
      overlay.hide()
    },
    busy: () => overlay.show({ state: 'processing', message: DICTATION_MESSAGES.busy }),
  })

  return {
    dictation,
    targetWindow: () => targetWindow,
    lastRecording: () => lastRecording,

    /** The finished audio from the overlay. */
    complete(recordingId: number, audio: ArrayBuffer, usedDefaultMicrophone = false): void {
      if (recordingId !== id || dictation.state() !== 'processing') return
      clearTimeout(timer)
      // A second delivery of the same recording.
      if (processing) return
      const duration = wavDurationMs(audio)
      // An accidental tap: nothing is kept and nothing is sent anywhere. Judged by how long
      // the user was listening, as the microphone takes a moment to open.
      if (duration === null || listenedMs < MIN_RECORDING_MS || duration === 0) {
        dictation.finish()
        if (duration === null) return showError(TEXT.noAudio)
        // The tap covered the failure on screen, which can still be retried.
        return failed ? offerRetry(failed) : overlay.hide()
      }
      dropRetry()
      lastRecording = audio
      const notes = [
        ...(limitReached ? [TEXT.limit] : []),
        ...(usedDefaultMicrophone ? [TEXT.defaultMicrophone] : []),
      ]
      void process(Buffer.from(audio), true, notes.join(' ') || undefined)
    },

    /** Sends the audio of the failed dictation once more. */
    retry(): void {
      const retried = failed
      if (!retried || !dictation.resume()) return
      dropRetry()
      overlay.show({ state: 'processing' })
      targetWindow = retried.targetWindow
      void process(retried.audio, false, retried.note)
    },

    /** Starts listening from outside the hotkey, here the tray. */
    startListening(): void {
      if (dictation.state() === 'listening') return
      const idle = dictation.state() === 'idle'
      dictation.press()
      // The tray has the keyboard now, so the target is read when the user stops.
      if (idle) targetWindow = 0n
    },

    /** Holds the recording without ending it. The time heard so far is kept. */
    pause(): void {
      if (dictation.state() !== 'listening' || isPaused(clock)) return
      clearTimeout(timer)
      clock = pauseClock(clock, Date.now())
      overlay.record({ type: 'pause', id })
      overlay.show({ state: 'listening', clock })
    },

    resume(): void {
      if (dictation.state() !== 'listening' || !isPaused(clock)) return
      clock = resumeClock(clock, Date.now())
      overlay.record({ type: 'resume', id })
      overlay.show({ state: 'listening', clock })
      armLimit()
    },

    /** Ends the recording and uses it, as a second press of the hotkey does. */
    stopListening(): void {
      if (dictation.state() === 'listening') dictation.press()
    },

    /** Gives up whatever is running, or dismisses an error. */
    cancel(): void {
      dropRetry()
      if (dictation.state() === 'idle') overlay.hide()
      else dictation.cancel()
    },

    /** Gives up whatever is running and drops the audio still held, before data is cleared. */
    forget(): void {
      // Before the cancel: only the first abort sets the reason.
      processing?.abort(DATA_CLEARED)
      this.cancel()
      lastRecording = undefined
    },

    /** The overlay could not record. */
    failed(recordingId: number, reason: RecordingFailure): void {
      if (recordingId !== id || dictation.state() === 'idle') return
      dictation.fail()
      showError(TEXT[reason])
    },

    destroy(): void {
      clearTimeout(timer)
      processing?.abort()
      dropRetry()
    },
  }
}
