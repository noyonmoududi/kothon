import { afterEach, expect, it, vi } from 'vitest'
import { openCapture } from '../../src/renderer/overlay/capture'

afterEach(() => vi.unstubAllGlobals())

it('BUG-015 closes the microphone when the audio context cannot be created', async () => {
  const track = { stop: vi.fn() }
  vi.stubGlobal('navigator', {
    mediaDevices: { getUserMedia: async () => ({ getTracks: () => [track] }) },
  })
  vi.stubGlobal(
    'AudioContext',
    class {
      constructor() {
        throw new Error('no audio')
      }
    },
  )

  await expect(openCapture(() => {})).rejects.toThrow('no audio')

  expect(track.stop).toHaveBeenCalledOnce()
})
