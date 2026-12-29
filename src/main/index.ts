import { APP_NAME } from '@shared/constants'
import { channels, createHandler } from '@shared/ipc'
import { app, ipcMain } from 'electron'
import { createLifecycle } from './lifecycle'
import { createSecureWindow } from './windows'

const ping = createHandler(channels.appPing, ({ message }) => ({ message }))

const lifecycle = createLifecycle(app, () =>
  createSecureWindow({ width: 1000, height: 700, title: APP_NAME }),
)

lifecycle.start(process.argv, () => {
  ipcMain.handle(channels.appPing.name, (_event, payload: unknown) => ping(payload))
})
