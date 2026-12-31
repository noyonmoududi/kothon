import { findMicrophone, listMicrophones } from '@shared/audio-input'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { openCapture } from '../../src/renderer/overlay/capture'

const device = (deviceId: string, label: string, kind = 'audioinput') => ({ deviceId, label, kind })
const usb = { id: 'usb', label: 'USB mic' }
const input = { microphone: usb, echoCancellation: false }

describe('microphone selection', () => {
  it('lists real inputs only', () => {
    const devices = [
      device('default', 'Default - USB mic'),
      device('communications', 'Communications - USB mic'),
      device('usb', 'USB mic'),
      device('speaker', 'Speaker', 'audiooutput'),
      device('', ''),
    ]

    expect(listMicrophones(devices)).toEqual([usb])
  })

  it('finds the chosen one by id, then by name, and never guesses', () => {
    const builtIn = { id: 'built-in', label: 'Built-in' }

    expect(findMicrophone([builtIn, usb], usb)).toBe(usb)
    expect(findMicrophone([{ id: 'new-id', label: 'USB mic' }], usb)?.id).toBe('new-id')
    expect(findMicrophone([builtIn], usb)).toBeUndefined()
    expect(findMicrophone([{ id: 'x', label: '' }], { id: 'usb', label: '' })).toBeUndefined()
  })
})

describe('opening the microphone', () => {
  afterEach(() => vi.unstubAllGlobals())

  /** Fake devices. Opening stops at the audio context, after the constraints are recorded. */
  function fakeMedia(connected: ReturnType<typeof device>[], refuse?: string) {
    const getUserMedia = vi.fn(async ({ audio }: { audio: { deviceId?: unknown } }) => {
      if (refuse && audio.deviceId) throw new DOMException('x', refuse)
      return { getTracks: () => [] }
    })
    vi.stubGlobal('navigator', {
      mediaDevices: { getUserMedia, enumerateDevices: async () => connected },
    })
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor() {
          throw new Error('stop here')
        }
      },
    )
    return () => getUserMedia.mock.calls.map(([constraints]) => constraints.audio)
  }

  const open = (chosen = input) => openCapture(() => {}, chosen).catch(() => {})
  const base = { channelCount: 1, echoCancellation: false }

  it('opens the chosen device with the chosen echo cancellation', async () => {
    const opened = fakeMedia([device('usb', 'USB mic')])

    await open()

    expect(opened()).toEqual([{ ...base, deviceId: { exact: 'usb' } }])
  })

  it('opens the default when the chosen device is unplugged', async () => {
    const opened = fakeMedia([device('built-in', 'Built-in')])

    await open()

    expect(opened()).toEqual([base])
  })

  it('opens the default when the device goes away after it was listed', async () => {
    const opened = fakeMedia([device('usb', 'USB mic')], 'OverconstrainedError')

    await open()

    expect(opened()).toEqual([{ ...base, deviceId: { exact: 'usb' } }, base])
  })

  it('does not retry when access is refused', async () => {
    const opened = fakeMedia([device('usb', 'USB mic')], 'NotAllowedError')

    await expect(openCapture(() => {}, input)).rejects.toThrow('x')

    expect(opened()).toHaveLength(1)
  })
})
