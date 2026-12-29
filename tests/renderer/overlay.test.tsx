// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import type { OverlayView } from '@shared/overlay'
import { afterEach, describe, expect, it, vi } from 'vitest'

let send: (view: OverlayView) => void = () => {}
vi.stubGlobal('kothon', {
  onRecorderCommand: () => () => {},
  onOverlayState: (listener: (view: OverlayView) => void) => {
    send = listener
    return () => {}
  },
})

const { Overlay } = await import('../../src/renderer/overlay/Overlay')

afterEach(cleanup)

describe('overlay status', () => {
  it('announces each state through one live region that stays mounted', () => {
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
})
