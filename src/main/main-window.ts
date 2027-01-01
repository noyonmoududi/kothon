import { APP_NAME } from '@shared/constants'
import { nativeTheme, screen, type BrowserWindow } from 'electron'
import { handleWindowClose } from './close-behavior'
import type { SettingsRepo } from './db/repos/settings'
import { visibleBounds } from './window-bounds'
import { createSecureWindow } from './windows'

const DEFAULT_SIZE = { width: 1000, height: 700 }
// Match --background in globals.css, so no other color shows before the page paints.
export const BACKGROUND = { light: '#ffffff', dark: '#060f0e' }

export function createMainWindow(
  settings: SettingsRepo,
  app: { isQuitting: () => boolean; quit: () => void },
): BrowserWindow {
  const saved = visibleBounds(
    settings.get().windowBounds,
    screen.getAllDisplays().map((display) => display.workArea),
  )
  const window = createSecureWindow({
    ...(saved ?? DEFAULT_SIZE),
    minWidth: 800,
    minHeight: 560,
    title: APP_NAME,
    // No File, Edit, View and Window bar. Alt still brings it up in `npm run dev`, where it holds reload and dev tools.
    autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? BACKGROUND.dark : BACKGROUND.light,
  })
  // On scaled displays the constructor rounds the size up, so it would grow on every start.
  if (saved) window.setBounds(saved)
  window.on('close', (event) => {
    settings.update({ windowBounds: window.getNormalBounds() })
    handleWindowClose(
      event,
      { closeToTray: settings.get().closeToTray, quitting: app.isQuitting() },
      // Deferred: a quit requested while the window is still closing does not finish.
      { hide: () => window.hide(), quit: () => setImmediate(app.quit) },
    )
  })
  return window
}
