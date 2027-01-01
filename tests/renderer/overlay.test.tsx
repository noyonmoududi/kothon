// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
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

describe('overlay buttons', () => {
  it('offers Cancel while processing and Retry after a failure', () => {
    const overlayAction = vi.fn()
    Object.assign(window.kothon, { overlayAction })
    render(<Overlay />)

    act(() => send({ state: 'processing' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    act(() => send({ state: 'error', message: 'Failed.', retry: true, provider: 'Gemini' }))
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))

    expect(overlayAction.mock.calls).toEqual([['cancel'], ['retry'], ['cancel']])
    expect(screen.getByText('Gemini')).toBeTruthy()
    act(() => send({ state: 'done' }))
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows the active mode and switches it only while listening', () => {
    const overlayAction = vi.fn()
    Object.assign(window.kothon, { overlayAction })
    render(<Overlay />)

    act(() => send({ state: 'listening', mode: 'professional' }))
    fireEvent.click(screen.getByRole('button', { name: /^Mode: Professional/ }))
    expect(overlayAction).toHaveBeenCalledExactlyOnceWith('next-mode')

    act(() => send({ state: 'done', mode: 'translate' }))
    expect(screen.getByText('Translate')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('overlay listening controls', () => {
  it('shows the time and pauses, resumes and stops the recording', () => {
    const overlayAction = vi.fn()
    Object.assign(window.kothon, { overlayAction })
    render(<Overlay />)

    act(() => send({ state: 'listening', clock: { elapsedMs: 65_000, since: null } }))
    expect(screen.getByRole('timer').textContent).toBe('1:05')
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }))

    act(() => send({ state: 'listening', clock: { elapsedMs: 65_000, since: Date.now() } }))
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }))

    expect(overlayAction.mock.calls).toEqual([['resume'], ['pause'], ['stop']])
  })
})
