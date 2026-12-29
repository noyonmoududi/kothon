/** The recording format: mono 16-bit PCM at 16 kHz, which every speech provider accepts. */
export const AUDIO_SAMPLE_RATE = 16_000
export const WAV_HEADER_BYTES = 44
const BYTES_PER_SAMPLE = 2

export function encodeWav(chunks: Float32Array[], sampleRate = AUDIO_SAMPLE_RATE): ArrayBuffer {
  const samples = chunks.reduce((total, chunk) => total + chunk.length, 0)
  const dataBytes = samples * BYTES_PER_SAMPLE
  const buffer = new ArrayBuffer(WAV_HEADER_BYTES + dataBytes)
  const view = new DataView(buffer)
  const text = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index++) {
      view.setUint8(offset + index, value.charCodeAt(index))
    }
  }

  text(0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  view.setUint32(16, 16, true) // size of this block
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // channels
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * BYTES_PER_SAMPLE, true)
  view.setUint16(32, BYTES_PER_SAMPLE, true)
  view.setUint16(34, 16, true) // bits per sample
  text(36, 'data')
  view.setUint32(40, dataBytes, true)

  let offset = WAV_HEADER_BYTES
  for (const chunk of chunks) {
    for (const sample of chunk) {
      const clamped = Math.max(-1, Math.min(1, sample))
      view.setInt16(offset, clamped * (clamped < 0 ? 0x8000 : 0x7fff), true)
      offset += BYTES_PER_SAMPLE
    }
  }
  return buffer
}

/** The length of a recording made by `encodeWav`, or `null` if it is not one. */
export function wavDurationMs(wav: ArrayBuffer): number | null {
  if (wav.byteLength < WAV_HEADER_BYTES) return null
  const view = new DataView(wav)
  const text = (offset: number) => String.fromCharCode(...new Uint8Array(wav, offset, 4))
  const dataBytes = wav.byteLength - WAV_HEADER_BYTES
  const valid =
    text(0) === 'RIFF' &&
    text(8) === 'WAVE' &&
    view.getUint32(24, true) === AUDIO_SAMPLE_RATE &&
    view.getUint32(40, true) === dataBytes &&
    dataBytes % BYTES_PER_SAMPLE === 0
  return valid ? (dataBytes / BYTES_PER_SAMPLE / AUDIO_SAMPLE_RATE) * 1000 : null
}
