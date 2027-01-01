import type { AudioInput } from '@shared/audio-input'
import type { RecorderCommand, RecordingFailure } from '@shared/recorder'
import { encodeWav } from '@shared/wav'
import type { Capture } from './capture'

/** Turns what `getUserMedia` threw into a reason main has a message for. */
export function failureReason(error: unknown): RecordingFailure {
  const name = (error as { name?: unknown } | null)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'permission-denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no-device'
  if (name === 'DeviceLostError') return 'device-lost'
  return 'unknown'
}

export interface RecorderDeps {
  open: (onLost: () => void, input?: AudioInput) => Promise<Capture>
  onRecorded: (id: number, wav: ArrayBuffer, usedDefault: boolean) => void
  onFailed: (id: number, error: unknown) => void
  /** The source of the waveform, unset when nothing is being recorded. */
  onAnalyser: (analyser: AnalyserNode | undefined) => void
}

interface Session {
  id: number
  capture: Promise<Capture | undefined>
}

/** Runs one recording at a time, and copes with a stop that arrives before the microphone opens. */
export function createRecorder(deps: RecorderDeps) {
  let current: Session | undefined

  function discard(): void {
    const session = current
    current = undefined
    deps.onAnalyser(undefined)
    void session?.capture.then((capture) => capture?.close())
  }

  function fail(session: Session, error: unknown): void {
    if (current !== session) return
    discard()
    deps.onFailed(session.id, error)
  }

  function start(id: number, input?: AudioInput): void {
    discard()
    const session: Session = { id, capture: Promise.resolve(undefined) }
    current = session
    session.capture = deps
      .open(() => fail(session, new DOMException('Microphone removed', 'DeviceLostError')), input)
      .then(
        (capture) => {
          // Cancelled while opening: `discard` closes it through the same promise.
          if (current === session) deps.onAnalyser(capture.analyser)
          return capture
        },
        (error: unknown) => {
          fail(session, error)
          return undefined
        },
      )
  }

  async function stop(id: number): Promise<void> {
    const session = current
    if (session?.id !== id) return
    const capture = await session.capture
    if (current !== session || !capture) return
    try {
      const chunks = await capture.stop()
      if (current !== session) return
      discard()
      deps.onRecorded(id, encodeWav(chunks), capture.usedDefault ?? false)
    } catch (error) {
      fail(session, error)
    }
  }

  return {
    handle({ type, id, input }: RecorderCommand): void {
      if (type === 'start') start(id, input)
      else if (type === 'stop') void stop(id)
      else if (type === 'pause' || type === 'resume') {
        const session = current
        if (session?.id === id)
          void session.capture.then((capture) => capture?.setPaused(type === 'pause'))
      } else if (current?.id === id) discard()
    },
  }
}
