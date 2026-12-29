import { AUDIO_SAMPLE_RATE } from '@shared/wav'
import workletUrl from './pcm-worklet.js?url'

export interface Capture {
  analyser: AnalyserNode
  /** Ends the recording and returns everything heard. */
  stop(): Promise<Float32Array[]>
  close(): void
}

/** Opens the microphone. `onLost` fires if the device disappears while recording. */
export async function openCapture(onLost: () => void): Promise<Capture> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true },
  })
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
    let flushed = () => {}
    worklet.port.onmessage = ({ data }: MessageEvent<Float32Array | null>) => {
      if (data) chunks.push(data)
      else flushed()
    }
    stream.getAudioTracks().forEach((track) => track.addEventListener('ended', onLost))

    return {
      analyser,
      close,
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
