import { OVERLAY_DONE_MS } from '@shared/constants'
import type { BrowserWindow } from 'electron'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createOverlay, overlayBounds, type OverlayDeps } from '../../src/main/overlay'
import { createRecording } from '../../src/main/recording'

const left = { x: 0, y: 0, width: 1920, height: 1040 }
const right = { x: 1920, y: 0, width: 2560, height: 1400 }

function setup() {
  let visible = false
  let cursor = { x: 10, y: 10 }
  const window = {
    isDestroyed: () => false,
    isVisible: () => visible,
    setBounds: vi.fn(),
    showInactive: vi.fn(() => (visible = true)),
    show: vi.fn(),
    focus: vi.fn(),
    hide: vi.fn(() => (visible = false)),
    destroy: vi.fn(),
    webContents: { send: vi.fn(), isCrashed: () => false },
  }
  const overlay = createOverlay({
    createWindow: () => window as unknown as BrowserWindow,
    screen: {
      getCursorScreenPoint: () => cursor,
      getDisplayNearestPoint: (point) =>
        ({ workArea: point.x < 1920 ? left : right }) as ReturnType<
          OverlayDeps['screen']['getDisplayNearestPoint']
        >,
    },
  })
  return { window, overlay, moveCursor: (x: number) => (cursor = { x, y: 10 }) }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('overlay', () => {
  it('sits at the bottom center of a display', () => {
    expect(overlayBounds(right)).toEqual({ x: 2970, y: 1264, width: 460, height: 112 })
  })

  it('shows without taking focus', () => {
    const { window, overlay } = setup()

    overlay.show({ state: 'listening' })

    expect(window.showInactive).toHaveBeenCalledOnce()
    expect(window.show).not.toHaveBeenCalled()
    expect(window.focus).not.toHaveBeenCalled()
  })

  it('follows the cursor to the other display the next time it shows', () => {
    const { window, overlay, moveCursor } = setup()
    overlay.show({ state: 'listening' })
    expect(window.setBounds).toHaveBeenLastCalledWith(overlayBounds(left))

    overlay.hide()
    moveCursor(3000)
    overlay.show({ state: 'listening' })

    expect(window.setBounds).toHaveBeenLastCalledWith(overlayBounds(right))
  })

  it('hides a finished result after a moment, unless a new one starts', () => {
    const { window, overlay } = setup()

    overlay.show({ state: 'done' })
    overlay.show({ state: 'listening' })
    vi.advanceTimersByTime(OVERLAY_DONE_MS)
    expect(window.hide).not.toHaveBeenCalled()

    overlay.show({ state: 'done' })
    vi.advanceTimersByTime(OVERLAY_DONE_MS)
    expect(window.hide).toHaveBeenCalledOnce()
    expect(window.webContents.send).toHaveBeenLastCalledWith('overlay:state', null)
  })
})

describe('recording', () => {
  it('remembers the foreground window and shows each step', async () => {
    const overlay = { show: vi.fn(), hide: vi.fn(), record: vi.fn() }
    const recording = createRecording({ overlay, foregroundWindow: () => 42n })

    recording.dictation.press()
    expect(recording.targetWindow()).toBe(42n)
    recording.dictation.press()
    await Promise.resolve()

    expect(overlay.show.mock.calls.map(([view]) => view.state)).toEqual([
      'listening',
      'processing',
      'done',
    ])
    expect(overlay.record.mock.calls.map(([command]) => command)).toEqual([
      { type: 'start', id: 1 },
      { type: 'stop', id: 1 },
    ])
  })

  it('cancels the capture and hides when the dictation is cancelled', () => {
    const overlay = { show: vi.fn(), hide: vi.fn(), record: vi.fn() }
    const recording = createRecording({ overlay, foregroundWindow: () => 1n })

    recording.dictation.press()
    recording.dictation.cancel()

    expect(overlay.record).toHaveBeenLastCalledWith({ type: 'cancel', id: 1 })
    expect(overlay.hide).toHaveBeenCalled()
  })
})
