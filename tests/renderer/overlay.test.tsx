// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import type { OverlayView } from '@shared/overlay'
import { afterEach, describe, expect, it, vi } from 'vitest'

let send: (view: OverlayView) => void = () => {}
vi.stubGlobal('kothon', {
  onOverlayState: (listener: (view: OverlayView) => void) => {
    send = listener
    return () => {}
  },
})

let analyser: AnalyserNode | undefined
vi.mock('../../src/renderer/overlay/recorder-store', () => ({ useAnalyser: () => analyser }))
// jsdom has no canvas.
vi.mock('../../src/renderer/overlay/Waveform', () => ({ Waveform: () => null }))

const { Overlay } = await import('../../src/renderer/overlay/Overlay')

afterEach(() => {
  cleanup()
  analyser = undefined
})

describe('overlay status', () => {
  it('announces each state through one live region that stays mounted', () => {
    analyser = {} as AnalyserNode
    render(<Overlay />)
    const status = screen.getByRole('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.textContent).toBe('')

    for (const [view, text] of [
      [{ state: 'listening' }, 'Listening'],
      [{ state: 'processing' }, 'Processing'],
      [{ state: 'done' }, 'Done'],
      [{ state: 'error', message: 'No microphone found.' }, 'Error. No microphone found.'],
      [null, ''],
    ] as const) {
      act(() => send(view))
      expect(status.textContent).toBe(text)
    }
    expect(screen.getByRole('status')).toBe(status)
  })

  it('says Listening only once the microphone is open', () => {
    const { rerender } = render(<Overlay />)
    act(() => send({ state: 'listening' }))
    expect(screen.getByRole('status').textContent).toBe('Starting microphone')

    analyser = {} as AnalyserNode
    rerender(<Overlay />)
    expect(screen.getByRole('status').textContent).toBe('Listening')
  })
})
