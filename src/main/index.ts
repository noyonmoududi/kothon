import { join } from 'node:path'
import { APP_NAME, DEBUG_LOG_ARG } from '@shared/constants'
import { channels, createHandler } from '@shared/ipc'
import { app, ipcMain } from 'electron'
import electronLog from 'electron-log/main'
import { createLifecycle } from './lifecycle'
import { configureLogger } from './logger'
import { createSecureWindow } from './windows'

const ping = createHandler(channels.appPing, ({ message }) => ({ message }))

const log = configureLogger(electronLog, {
  file: join(app.getPath('userData'), 'logs', 'main.log'),
  debug: process.argv.includes(DEBUG_LOG_ARG),
})

const lifecycle = createLifecycle(
  app,
  () => createSecureWindow({ width: 1000, height: 700, title: APP_NAME }),
  log,
)

lifecycle.start(process.argv, () => {
  ipcMain.handle(channels.appPing.name, (_event, payload: unknown) => ping(payload))
})
