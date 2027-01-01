import { APP_NAME, EDIT_POPUP_SIZE } from '@shared/constants'
import type { EditView } from '@shared/edit'
import { events } from '@shared/ipc'
import { nativeTheme, type BrowserWindow, type Point, type Rectangle, type Screen } from 'electron'
import { BACKGROUND } from './main-window'
import { createSecureWindow } from './windows'

/** Distance from the mouse pointer, so the popup does not open under it. */
const GAP = 8

/** Below the pointer, or above it near the bottom of the display. Always fully visible. */
export function popupBounds(
  point: Point,
  area: Rectangle,
  height: number = EDIT_POPUP_SIZE.height,
): Rectangle {
  const { width, resultHeight } = EDIT_POPUP_SIZE
  const clamp = (value: number, start: number, space: number) =>
    Math.round(Math.max(start, Math.min(value, start + space)))
  const below = point.y + GAP
  // Judged by the full height, so that it does not change sides when the result arrives.
  const fits = below + resultHeight <= area.y + area.height
  return {
    width,
    height,
    x: clamp(point.x, area.x, area.width - width),
    y: clamp(fits ? below : point.y - GAP - height, area.y, area.height - height),
  }
}

/** Room for the new text, from the moment it is being written. */
const heightFor = ({ state, result }: EditView) =>
  state === 'rewriting' || result !== undefined
    ? EDIT_POPUP_SIZE.resultHeight
    : EDIT_POPUP_SIZE.height

export function createEditWindow(): BrowserWindow {
  const window = createSecureWindow(
    {
      width: EDIT_POPUP_SIZE.width,
      height: EDIT_POPUP_SIZE.height,
      title: `${APP_NAME} edit`,
      show: false,
      frame: false,
      skipTaskbar: true,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      backgroundColor: nativeTheme.shouldUseDarkColors ? BACKGROUND.dark : BACKGROUND.light,
    },
    'edit',
  )
  window.setAlwaysOnTop(true, 'pop-up-menu')
  return window
}

export interface EditPopupDeps {
  createWindow: () => BrowserWindow
  screen: Pick<Screen, 'getCursorScreenPoint' | 'getDisplayNearestPoint'>
  /** Brings a window to the front even when Windows would refuse Electron. */
  focusWindow: (window: bigint) => void
  /** The window went away by itself, for example with Alt+F4 or a crash. */
  onClosed: () => void
}

/**
 * The popup that shows an edit. Unlike the overlay it takes the keyboard. It is made for each
 * edit and destroyed after it, so no text stays behind in a hidden window.
 */
export function createEditPopup(deps: EditPopupDeps) {
  let window: BrowserWindow | undefined
  /** What a page that is still loading has to show. */
  let waiting: EditView | undefined
  let loaded = false
  /** Where the pointer was when this popup opened. */
  let anchor: Point = { x: 0, y: 0 }

  function close(): void {
    const closing = window
    window = undefined
    waiting = undefined
    if (closing && !closing.isDestroyed()) closing.destroy()
  }

  function open(): void {
    close()
    const opened = deps.createWindow()
    window = opened
    loaded = false
    anchor = deps.screen.getCursorScreenPoint()
    opened.webContents.once('did-finish-load', () => {
      if (window !== opened) return
      loaded = true
      if (waiting) show(waiting)
    })
    const gone = () => {
      if (window === opened) deps.onClosed()
    }
    opened.on('closed', gone)
    opened.webContents.on('render-process-gone', gone)
  }

  function show(view: EditView): void {
    if (!window || window.isDestroyed()) return
    waiting = view
    if (!loaded) return
    const area = deps.screen.getDisplayNearestPoint(anchor).workArea
    const bounds = popupBounds(anchor, area, heightFor(view))
    window.setBounds(bounds)
    window.webContents.send(events.editView.name, view)
    if (window.isVisible()) return
    // Twice: moving to a display with another scale factor resizes on the first call.
    window.setBounds(bounds)
    window.show()
    deps.focusWindow(window.getNativeWindowHandle().readBigUInt64LE())
  }

  return {
    /** Starts loading the page, still hidden. */
    open,
    /** Shows the view, and the window with the keyboard in it if it was hidden. */
    show,
    hide: () => window?.hide(),
    close,
    isFocused: () => window?.isFocused() ?? false,
    webContents: () => (window?.isDestroyed() ? undefined : window?.webContents),
  }
}

export type EditPopup = Omit<ReturnType<typeof createEditPopup>, 'webContents'>
