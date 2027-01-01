// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DEFAULT_SETTINGS } from '@shared/schemas'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AudioSettings } from '@/pages/settings/AudioSettings'
import { meterLevel, startMicrophoneTest } from '@/pages/settings/mic-test'
import { stubBrowser } from './setup-dom'

stubBrowser()

const usb = { kind: 'audioinput', deviceId: 'usb', label: 'USB mic' }

/** Fake devices that can be plugged and unplugged. */
function fakeDevices(connected: (typeof usb)[]) {
  const media = Object.assign(new EventTarget(), { enumerateDevices: async () => connected })
  Object.defineProperty(navigator, 'mediaDevices', { value: media, configurable: true })
  return async (next: (typeof usb)[]) => {
    connected = next
    await act(async () => void media.dispatchEvent(new Event('devicechange')))
  }
}

afterEach(cleanup)

describe('audio settings', () => {
  it('says so when the chosen microphone is unplugged, and recovers', async () => {
    const plug = fakeDevices([usb])
    const settings = { ...DEFAULT_SETTINGS, microphone: { id: 'usb', label: 'USB mic' } }
    await act(async () => void render(<AudioSettings settings={settings} onChange={() => {}} />))
    expect(screen.queryByText(/is not connected/)).toBeNull()

    await plug([])
    expect(
      screen.getByText(/USB mic is not connected. Kothon uses the system default/),
    ).toBeTruthy()

    await plug([usb])
    expect(screen.queryByText(/is not connected/)).toBeNull()
  })

  it('saves the echo cancellation toggle', async () => {
    fakeDevices([usb])
    const onChange = vi.fn()
    await act(
      async () => void render(<AudioSettings settings={DEFAULT_SETTINGS} onChange={onChange} />),
    )

    fireEvent.click(screen.getByRole('switch', { name: 'Echo cancellation' }))

    expect(onChange).toHaveBeenCalledWith({ echoCancellation: false })
  })
})

describe('microphone test', () => {
  it('gives the level meter a value for screen readers', async () => {
    fakeDevices([usb])
    await act(
      async () => void render(<AudioSettings settings={DEFAULT_SETTINGS} onChange={() => {}} />),
    )

    const meter = screen.getByRole('progressbar', { name: 'Microphone level' })
    expect(meter.getAttribute('aria-valuenow')).toBe('0')
  })

  it('measures silence as nothing and full scale as full', () => {
    expect(meterLevel(new Float32Array(8))).toBe(0)
    expect(meterLevel(new Float32Array(8).fill(1))).toBe(100)
  })

  it('closes a microphone that opens after the test was given up', async () => {
    const capture = {
      analyser: {} as AnalyserNode,
      stop: vi.fn(),
      close: vi.fn(),
      setPaused: vi.fn(),
    }
    const onState = vi.fn()
    const test = startMicrophoneTest({
      open: async () => capture,
      onState,
      onLevel: vi.fn(),
      onUsedDefault: vi.fn(),
      onFailed: vi.fn(),
    })

    test.cancel()
    await Promise.resolve()

    expect(capture.close).toHaveBeenCalled()
    expect(onState).not.toHaveBeenCalledWith('recording')
  })
})
