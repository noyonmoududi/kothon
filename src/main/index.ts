import { join } from 'node:path'
import { DEBUG_LOG_ARG } from '@shared/constants'
import type { Settings, SettingsPatch } from '@shared/schemas'
import { app, dialog, ipcMain, Menu, nativeTheme, Tray } from 'electron'
import electronLog from 'electron-log/main'
import trayOnDark from '../../resources/icons/tray-on-dark.ico?asset'
import trayOnLight from '../../resources/icons/tray-on-light.ico?asset'
import { applyAutostart } from './autostart'
import { openDatabase } from './db/client'
import { createSettingsRepo, type SettingsRepo } from './db/repos/settings'
import { registerIpcHandlers } from './ipc-handlers'
import { createLifecycle } from './lifecycle'
import { configureLogger } from './logger'
import { createMainWindow } from './main-window'
import { createTrayController } from './tray'

const log = configureLogger(electronLog, {
  file: join(app.getPath('userData'), 'logs', 'main.log'),
  debug: process.argv.includes(DEBUG_LOG_ARG),
})

let settings: SettingsRepo

type Lifecycle = ReturnType<typeof createLifecycle<Electron.BrowserWindow>>

const lifecycle: Lifecycle = createLifecycle(
  app,
  () =>
    createMainWindow(settings, {
      isQuitting: () => lifecycle.isQuitting(),
      quit: () => app.quit(),
    }),
  log,
)

/** Makes the running app match the stored settings. */
function applySettings({ theme, autostart }: Settings): void {
  // Drives prefers-color-scheme in every window, so renderers need no theme state.
  nativeTheme.themeSource = theme
  applyAutostart(app, process.execPath, autostart)
}

function updateSettings(patch: SettingsPatch): Settings {
  const next = settings.update(patch)
  applySettings(next)
  return next
}

function openSettings() {
  const db = openDatabase(join(app.getPath('userData'), 'kothon.db'))
  // Closed on will-quit, not before-quit: windows still save state while they close.
  app.once('will-quit', () => db.close())
  return createSettingsRepo(db, log)
}

function openSettingsPage(): void {
  const window = lifecycle.showMainWindow()
  // Runs once the page has loaded, so it also works for a window created just now.
  window.webContents
    .executeJavaScript("location.hash = '#/settings'")
    .catch((error: unknown) => log.error('Could not open the settings page', error))
}

function createTray(): void {
  const tray = createTrayController({
    createTray: (icon) => new Tray(icon),
    buildMenu: (template) => Menu.buildFromTemplate(template),
    theme: nativeTheme,
    icons: { onLight: trayOnLight, onDark: trayOnDark },
    open: () => lifecycle.showMainWindow(),
    openSettings: openSettingsPage,
    quit: () => app.quit(),
  })
  lifecycle.onBeforeQuit(tray.destroy)
}

lifecycle.start(process.argv, () => {
  try {
    settings = openSettings()
    applySettings(settings.get())
    // The default menu has its own Exit item. Kept only for reload and dev tools in `npm run dev`.
    if (!process.env['ELECTRON_RENDERER_URL']) Menu.setApplicationMenu(null)
    createTray()
    registerIpcHandlers(ipcMain, { getSettings: settings.get, updateSettings })
    return true
  } catch (error) {
    log.error('Could not open the database', error)
    dialog.showErrorBox(
      'Kothon could not start',
      'Your data could not be opened. Details are in the log file.',
    )
    app.exit(1)
    return false
  }
})
