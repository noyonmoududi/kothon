import {
  OVERLAY_DONE_MS,
  OVERLAY_ERROR_MS,
  OVERLAY_RETRY_MS,
  OVERLAY_SIZE,
} from '@shared/constants'
import { events } from '@shared/ipc'
import type { OverlayView } from '@shared/overlay'
import type { RecorderCommand } from '@shared/recorder'
import type { ModeId } from '@shared/modes'
import type { BrowserWindow, Rectangle, Screen } from 'electron'

const MARGIN_BOTTOM = 24

/** Bottom-center of a display's work area, above the taskbar. */
export function overlayBounds(area: Rectangle): Rectangle {
  return {
    ...OVERLAY_SIZE,
    x: area.x + Math.round((area.width - OVERLAY_SIZE.width) / 2),
    y: area.y + area.height - OVERLAY_SIZE.height - MARGIN_BOTTOM,
  }
}

export interface OverlayDeps {
  createWindow: () => BrowserWindow
  screen: Pick<Screen, 'getCursorScreenPoint' | 'getDisplayNearestPoint'>
  /** The "show overlay" setting. */
  isEnabled: () => boolean
  /** Shown on the mode chip. */
  getMode?: () => ModeId
}

/** Owns the overlay window. It is created hidden at startup so that showing it is instant. */
export function createOverlay({ createWindow, screen, isEnabled, getMode }: OverlayDeps) {
  let shown: OverlayView = null
  let window: BrowserWindow | undefined
  let hideTimer: ReturnType<typeof setTimeout> | undefined
  /** Messages for a page that is still loading, which would otherwise be lost. */
  let pending: [string, unknown][] | undefined

  function ensureWindow(): BrowserWindow {
    if (window && !window.isDestroyed() && !window.webContents.isCrashed()) return window
    if (window && !window.isDestroyed()) window.destroy()
    window = createWindow()
    const { webContents } = window
    pending = []
    webContents.once('did-finish-load', () => {
      for (const [channel, payload] of pending ?? []) webContents.send(channel, payload)
      pending = undefined
    })
    return window
  }

  function deliver(channel: string, payload: unknown): void {
    const { webContents } = ensureWindow()
    if (pending) pending.push([channel, payload])
    else webContents.send(channel, payload)
  }

  function send(view: OverlayView): void {
    shown = view
    const mode = getMode?.()
    deliver(events.overlayState.name, view && mode ? { ...view, mode } : view)
  }

  function hide(): void {
    clearTimeout(hideTimer)
    if (!window || window.isDestroyed()) return
    send(null)
    window.hide()
  }

  return {
    /** Creates the window ahead of time. */
    prepare: () => void ensureWindow(),

    show(view: NonNullable<OverlayView>): void {
      clearTimeout(hideTimer)
      if (!isEnabled() && view.state !== 'error' && !view.urgent) return hide()
      const target = ensureWindow()
      if (!target.isVisible()) {
        const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
        const bounds = overlayBounds(display.workArea)
        // Twice: moving to a display with another scale factor resizes on the first call.
        target.setBounds(bounds)
        target.setBounds(bounds)
        // Never `show()` or `focus()`: the keyboard stays with the user's app.
        target.showInactive()
      }
      send(view)
      if (view.state === 'done' || view.state === 'error') {
        const short = view.state === 'done' && !view.notice
        const duration = view.retry ? OVERLAY_RETRY_MS : short ? OVERLAY_DONE_MS : OVERLAY_ERROR_MS
        hideTimer = setTimeout(hide, duration)
      }
    },

    hide,
    /** Sends what is on screen again, after the mode changed. */
    refresh(): void {
      if (shown && window && !window.isDestroyed()) send(shown)
    },
    record(command: RecorderCommand): void {
      deliver(events.recorderCommand.name, command)
    },
    webContents: () => window?.webContents,
    destroy(): void {
      clearTimeout(hideTimer)
      if (window && !window.isDestroyed()) window.destroy()
      window = undefined
    },
  }
}

export type Overlay = ReturnType<typeof createOverlay>
