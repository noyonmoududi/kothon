import type { Capture } from '../../overlay/capture'
import { MIC_TEST_MS } from '@shared/constants'
import { AUDIO_SAMPLE_RATE } from '@shared/wav'

export type MicrophoneTestState = 'idle' | 'starting' | 'recording' | 'playing'

export interface MicrophoneTestDeps {
  open: (onLost: () => void) => Promise<Capture>
  onState: (state: MicrophoneTestState) => void
  /** 0 to 100. */
  onLevel: (level: number) => void
  onUsedDefault: () => void
  onFailed: (error: unknown) => void
}

/** The loudness of a block of samples as 0 to 100, on a decibel scale from -60 dB. */
export function meterLevel(samples: Float32Array): number {
  const power = samples.reduce((sum, sample) => sum + sample * sample, 0) / (samples.length || 1)
  const decibels = 10 * Math.log10(power)
  return Math.round(Math.min(Math.max((decibels + 60) / 60, 0), 1) * 100)
}

/** Plays the test recording once. Returns how to cut it short. */
function play(chunks: Float32Array[], onEnd: () => void): () => void {
  const length = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  if (length === 0) {
    onEnd()
    return () => {}
  }
  const context = new AudioContext()
  const buffer = context.createBuffer(1, length, AUDIO_SAMPLE_RATE)
  let offset = 0
  for (const chunk of chunks) {
    buffer.getChannelData(0).set(chunk, offset)
    offset += chunk.length
  }
  const source = context.createBufferSource()
  source.buffer = buffer
  source.connect(context.destination)
  const close = () => void context.close()
  source.onended = () => {
    close()
    onEnd()
  }
  source.start()
  return () => {
    source.onended = null
    close()
  }
}

/** One test: listen while the meter moves, then play it back. The audio stays in memory. */
export function startMicrophoneTest(deps: MicrophoneTestDeps) {
  let capture: Capture | undefined
  let frame = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopPlayback: (() => void) | undefined
  /** Set once the test is given up, after which nothing is reported. */
  let over = false

  function release(): void {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    capture?.close()
    capture = undefined
  }

  function finish(): void {
    release()
    over = true
    deps.onLevel(0)
    deps.onState('idle')
  }

  function fail(error: unknown): void {
    if (over) return
    finish()
    deps.onFailed(error)
  }

  async function stop(): Promise<void> {
    const recorded = capture
    if (over || !recorded) return
    capture = undefined
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    deps.onLevel(0)
    deps.onState('playing')
    try {
      const chunks = await recorded.stop()
      if (!over) stopPlayback = play(chunks, finish)
    } catch (error) {
      recorded.close()
      fail(error)
    }
  }

  async function run(): Promise<void> {
    deps.onState('starting')
    try {
      const opened = await deps.open(() =>
        fail(new DOMException('Microphone removed', 'DeviceLostError')),
      )
      if (over) return opened.close()
      capture = opened
      if (opened.usedDefault) deps.onUsedDefault()
      deps.onState('recording')
      timer = setTimeout(() => void stop(), MIC_TEST_MS)
      const samples = new Float32Array(opened.analyser.fftSize)
      const meter = () => {
        opened.analyser.getFloatTimeDomainData(samples)
        deps.onLevel(meterLevel(samples))
        frame = requestAnimationFrame(meter)
      }
      meter()
    } catch (error) {
      fail(error)
    }
  }

  void run()

  return {
    stop: () => void stop(),
    cancel(): void {
      over = true
      release()
      stopPlayback?.()
    },
  }
}
