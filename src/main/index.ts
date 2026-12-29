import { join } from 'node:path'
import { APP_NAME, DEBUG_LOG_ARG } from '@shared/constants'
import { app, dialog, ipcMain } from 'electron'
import electronLog from 'electron-log/main'
import { openDatabase } from './db/client'
import { createSettingsRepo } from './db/repos/settings'
import { registerIpcHandlers } from './ipc-handlers'
import { createLifecycle } from './lifecycle'
import { configureLogger } from './logger'
import { createSecureWindow } from './windows'

const log = configureLogger(electronLog, {
  file: join(app.getPath('userData'), 'logs', 'main.log'),
  debug: process.argv.includes(DEBUG_LOG_ARG),
})

const lifecycle = createLifecycle(
  app,
  () => createSecureWindow({ width: 1000, height: 700, title: APP_NAME }),
  log,
)

function openSettings() {
  const db = openDatabase(join(app.getPath('userData'), 'kothon.db'))
  // Closed on will-quit, not before-quit: windows still save state while they close.
  app.once('will-quit', () => db.close())
  return createSettingsRepo(db, log)
}

lifecycle.start(process.argv, () => {
  try {
    const settings = openSettings()
    registerIpcHandlers(ipcMain, { getSettings: settings.get, updateSettings: settings.update })
  } catch (error) {
    log.error('Could not open the database', error)
    dialog.showErrorBox(
      'Kothon could not start',
      'Your data could not be opened. Details are in the log file.',
    )
    app.exit(1)
  }
})
