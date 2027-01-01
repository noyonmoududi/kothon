import { EDIT_POPUP_SIZE } from '@shared/constants'
import type { EditView } from '@shared/edit'
import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { createEditPopup, popupBounds } from '../../src/main/edit-window'

vi.mock('electron', () => ({ nativeTheme: {}, app: {}, screen: {}, BrowserWindow: class {} }))
vi.mock('../../resources/icons/icon.ico?asset', () => ({ default: 'icon.ico' }))

const AREA = { x: 0, y: 0, width: 1920, height: 1040 }
const { width, height } = EDIT_POPUP_SIZE
const VIEW: EditView = { state: 'ready', selection: 'a', instruction: '', spoken: 0 }

class FakeWindow extends EventEmitter {
  visible = false
  destroyed = false
  webContents = Object.assign(new EventEmitter(), { send: vi.fn() })
  setBounds = vi.fn()
  show = vi.fn(() => void (this.visible = true))
  hide = vi.fn(() => void (this.visible = false))
  isVisible = () => this.visible
  isDestroyed = () => this.destroyed
  isFocused = () => this.visible
  getNativeWindowHandle = () => Buffer.from([9, 0, 0, 0, 0, 0, 0, 0])
  destroy = vi.fn(() => {
    this.destroyed = true
    this.emit('closed')
  })
}

function setup() {
  const windows: FakeWindow[] = []
  const focusWindow = vi.fn()
  const onClosed = vi.fn()
  const popup = createEditPopup({
    createWindow: () => {
      windows.push(new FakeWindow())
      return windows.at(-1) as never
    },
    screen: {
      getCursorScreenPoint: () => ({ x: 100, y: 100 }),
      getDisplayNearestPoint: () => ({ workArea: AREA }) as never,
    },
    focusWindow,
    onClosed,
  })
  return { popup, windows, focusWindow, onClosed }
}

describe('popupBounds', () => {
  it('opens just below the pointer', () => {
    expect(popupBounds({ x: 100, y: 100 }, AREA)).toEqual({ x: 100, y: 108, width, height })
  })

  it('flips above the pointer and stays on the display', () => {
    expect(popupBounds({ x: 1900, y: 1000 }, AREA)).toMatchObject({
      x: 1920 - width,
      y: 1000 - 8 - height,
    })
    const second = { x: -1280, y: 200, width: 1280, height: 400 }
    const bounds = popupBounds({ x: -1280, y: 590 }, second)
    expect(bounds.x).toBe(-1280)
    expect(bounds.y).toBeGreaterThanOrEqual(200)
    expect(bounds.y + height).toBeLessThanOrEqual(600)
  })
})

describe('edit popup window', () => {
  it('is small until there is a result to read', () => {
    const { popup, windows } = setup()
    popup.open()
    const window = windows[0]!
    window.webContents.emit('did-finish-load')
    popup.show(VIEW)
    expect(window.setBounds).toHaveBeenLastCalledWith(expect.objectContaining({ height }))
    popup.show({ ...VIEW, result: 'b' })
    expect(window.setBounds).toHaveBeenLastCalledWith(
      expect.objectContaining({ x: 100, y: 108, height: EDIT_POPUP_SIZE.resultHeight }),
    )
  })

  it('stays hidden until the page can show the view, then takes the keyboard', () => {
    const { popup, windows, focusWindow } = setup()
    popup.open()
    popup.show(VIEW)
    const window = windows[0]!
    expect(window.show).not.toHaveBeenCalled()
    window.webContents.emit('did-finish-load')
    expect(window.webContents.send).toHaveBeenCalledExactlyOnceWith('edit:view', VIEW)
    expect(window.show).toHaveBeenCalledOnce()
    expect(focusWindow).toHaveBeenCalledWith(9n)
  })

  it('keeps no window after closing, and reports only a close of its own', () => {
    const { popup, windows, onClosed } = setup()
    popup.open()
    popup.close()
    expect(windows[0]!.destroyed).toBe(true)
    expect(onClosed).not.toHaveBeenCalled()
    expect(popup.webContents()).toBeUndefined()

    popup.open()
    windows[1]!.webContents.emit('render-process-gone')
    expect(onClosed).toHaveBeenCalledOnce()
  })
})
