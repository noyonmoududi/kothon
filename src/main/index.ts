import { join } from 'node:path'
import { DEBUG_LOG_ARG } from '@shared/constants'
import type { Settings, SettingsPatch } from '@shared/schemas'
import { app, dialog, ipcMain, nativeTheme } from 'electron'
import electronLog from 'electron-log/main'
import { openDatabase } from './db/client'
import { createSettingsRepo, type SettingsRepo } from './db/repos/settings'
import { registerIpcHandlers } from './ipc-handlers'
import { createLifecycle } from './lifecycle'
import { configureLogger } from './logger'
import { createMainWindow } from './main-window'

const log = configureLogger(electronLog, {
  file: join(app.getPath('userData'), 'logs', 'main.log'),
  debug: process.argv.includes(DEBUG_LOG_ARG),
})

let settings: SettingsRepo

const lifecycle = createLifecycle(app, () => createMainWindow(settings), log)

/** Makes the running app match the stored settings. */
function applySettings({ theme }: Settings): void {
  // Drives prefers-color-scheme in every window, so renderers need no theme state.
  nativeTheme.themeSource = theme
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

lifecycle.start(process.argv, () => {
  try {
    settings = openSettings()
    applySettings(settings.get())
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
