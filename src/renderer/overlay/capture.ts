import { findMicrophone, listMicrophones, type AudioInput } from '@shared/audio-input'
import { AUDIO_SAMPLE_RATE } from '@shared/wav'
import workletUrl from './pcm-worklet.js?url'

export interface Capture {
  analyser: AnalyserNode
  /** The chosen microphone was not there, so this is the default one. */
  usedDefault?: boolean
  /** While paused, what is heard is not kept. */
  setPaused(paused: boolean): void
  /** Ends the recording and returns everything heard. */
  stop(): Promise<Float32Array[]>
  close(): void
}

const DEFAULT_INPUT: AudioInput = { microphone: null, echoCancellation: true }

async function openStream({ microphone, echoCancellation }: AudioInput) {
  const media = navigator.mediaDevices
  const audio = { channelCount: 1, echoCancellation }
  if (microphone) {
    const found = findMicrophone(listMicrophones(await media.enumerateDevices()), microphone)
    if (found) {
      try {
        const deviceId = { exact: found.id }
        const stream = await media.getUserMedia({ audio: { ...audio, deviceId } })
        return { stream, usedDefault: false }
      } catch (error) {
        // Unplugged since it was listed. Anything else would fail on the default too.
        const name = (error as { name?: unknown } | null)?.name
        if (name !== 'OverconstrainedError' && name !== 'NotFoundError') throw error
      }
    }
  }
  return { stream: await media.getUserMedia({ audio }), usedDefault: microphone !== null }
}

/** Opens the microphone. `onLost` fires if the device disappears while recording. */
export async function openCapture(onLost: () => void, input = DEFAULT_INPUT): Promise<Capture> {
  const { stream, usedDefault } = await openStream(input)
  let context: AudioContext | undefined
  let closed = false
  const close = () => {
    if (closed) return
    closed = true
    stream.getTracks().forEach((track) => track.stop())
    void context?.close()
  }

  try {
    context = new AudioContext({ sampleRate: AUDIO_SAMPLE_RATE })
    await context.audioWorklet.addModule(workletUrl)
    const source = context.createMediaStreamSource(stream)
    const analyser = context.createAnalyser()
    analyser.fftSize = 1024
    const worklet = new AudioWorkletNode(context, 'pcm-capture', { numberOfOutputs: 0 })
    source.connect(analyser)
    source.connect(worklet)

    const chunks: Float32Array[] = []
    let paused = false
    let flushed = () => {}
    worklet.port.onmessage = ({ data }: MessageEvent<Float32Array | null>) => {
      if (data) {
        if (!paused) chunks.push(data)
      } else flushed()
    }
    stream.getAudioTracks().forEach((track) => track.addEventListener('ended', onLost))

    return {
      analyser,
      usedDefault,
      close,
      setPaused(value) {
        paused = value
      },
      async stop() {
        // Blocks still on their way arrive before the marker does.
        await new Promise<void>((resolve) => {
          flushed = resolve
          worklet.port.postMessage(null)
        })
        close()
        return chunks
      },
    }
  } catch (error) {
    close()
    throw error
  }
}
