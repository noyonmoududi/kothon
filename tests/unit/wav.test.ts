import { encodeWav, WAV_HEADER_BYTES } from '@shared/wav'
import { describe, expect, it } from 'vitest'

describe('encodeWav', () => {
  it('writes a mono 16 kHz 16-bit header and the samples of a known input', () => {
    const wav = encodeWav([new Float32Array([0, 1]), new Float32Array([-1, 0.5, 2])])
    const view = new DataView(wav)
    const text = (offset: number) => String.fromCharCode(...new Uint8Array(wav, offset, 4))

    expect([text(0), text(8), text(12), text(36)]).toEqual(['RIFF', 'WAVE', 'fmt ', 'data'])
    expect(view.getUint32(4, true)).toBe(wav.byteLength - 8)
    expect(view.getUint16(20, true)).toBe(1)
    expect(view.getUint16(22, true)).toBe(1)
    expect(view.getUint32(24, true)).toBe(16_000)
    expect(view.getUint32(28, true)).toBe(32_000)
    expect(view.getUint16(34, true)).toBe(16)
    expect(view.getUint32(40, true)).toBe(10)
    const samples = [0, 1, 2, 3, 4].map((i) => view.getInt16(WAV_HEADER_BYTES + i * 2, true))
    // Out-of-range input is clamped.
    expect(samples).toEqual([0, 32767, -32768, 16383, 32767])
  })
})
