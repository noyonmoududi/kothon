import { APP_NAME, OVERLAY_SIZE } from '@shared/constants'
import type { BrowserWindow } from 'electron'
import { createSecureWindow } from './windows'

export function createOverlayWindow(): BrowserWindow {
  const window = createSecureWindow(
    {
      ...OVERLAY_SIZE,
      title: `${APP_NAME} overlay`,
      show: false,
      frame: false,
      transparent: true,
      focusable: false,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      hasShadow: false,
    },
    'overlay',
  )
  window.setAlwaysOnTop(true, 'screen-saver')
  return window
}
