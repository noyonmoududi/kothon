import { OVERLAY_DONE_MS } from '@shared/constants'
import type { ModeId } from '@shared/modes'
import type { BrowserWindow } from 'electron'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createOverlay, overlayBounds, type OverlayDeps } from '../../src/main/overlay'

const left = { x: 0, y: 0, width: 1920, height: 1040 }
const right = { x: 1920, y: 0, width: 2560, height: 1400 }

function setup(getMode?: () => ModeId) {
  let visible = false
  let finishLoading = () => {}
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
    webContents: {
      send: vi.fn(),
      isCrashed: () => false,
      once: vi.fn((_event: string, listener: () => void) => (finishLoading = listener)),
    },
  }
  let enabled = true
  const overlay = createOverlay({
    isEnabled: () => enabled,
    getMode,
    createWindow: () => window as unknown as BrowserWindow,
    screen: {
      getCursorScreenPoint: () => cursor,
      getDisplayNearestPoint: (point) =>
        ({ workArea: point.x < 1920 ? left : right }) as ReturnType<
          OverlayDeps['screen']['getDisplayNearestPoint']
        >,
    },
  })
  return {
    window,
    overlay,
    load: () => finishLoading(),
    turnOff: () => (enabled = false),
    moveCursor: (x: number) => (cursor = { x, y: 10 }),
  }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('overlay', () => {
  it('holds messages until the page has loaded, then sends them in order', () => {
    const { window, overlay, load } = setup()

    overlay.show({ state: 'listening' })
    overlay.record({ type: 'start', id: 1 })
    expect(window.webContents.send).not.toHaveBeenCalled()

    load()
    overlay.record({ type: 'stop', id: 1 })

    expect(window.webContents.send.mock.calls.map(([channel]) => channel)).toEqual([
      'overlay:state',
      'recorder:command',
      'recorder:command',
    ])
  })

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
    const { window, overlay, load } = setup()
    overlay.prepare()
    load()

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

describe('overlay turned off', () => {
  it('stays hidden while all is well, and records all the same', () => {
    const { window, overlay, turnOff } = setup()
    turnOff()

    overlay.show({ state: 'listening' })
    overlay.show({ state: 'done', message: 'Hello.' })
    overlay.record({ type: 'start', id: 1 })

    expect(window.showInactive).not.toHaveBeenCalled()
  })

  it.each([
    [{ state: 'error', message: 'No microphone found.' }],
    [{ state: 'done', message: 'Press Ctrl+V.', notice: true, urgent: true }],
  ] as const)('still shows what went wrong: %o', (view) => {
    const { window, overlay, turnOff } = setup()
    turnOff()

    overlay.show(view)

    expect(window.showInactive).toHaveBeenCalledOnce()
  })
})

describe('overlay mode', () => {
  it('sends the active mode, and again when it changes while showing', () => {
    let mode: ModeId = 'dictation'
    const { window, overlay, load } = setup(() => mode)
    overlay.prepare()
    load()
    overlay.refresh()
    expect(window.webContents.send).not.toHaveBeenCalled()

    overlay.show({ state: 'listening' })
    mode = 'translate'
    overlay.refresh()

    expect(window.webContents.send.mock.calls.map(([, view]) => view)).toEqual([
      { state: 'listening', mode: 'dictation' },
      { state: 'listening', mode: 'translate' },
    ])
  })
})
