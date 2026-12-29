import { APP_NAME } from '@shared/constants'
import { channels, createHandler } from '@shared/ipc'
import { app, ipcMain } from 'electron'
import { createSecureWindow } from './windows'

const ping = createHandler(channels.appPing, ({ message }) => ({ message }))

void app.whenReady().then(() => {
  ipcMain.handle(channels.appPing.name, (_event, payload: unknown) => ping(payload))
  createSecureWindow({ width: 1000, height: 700, title: APP_NAME })
})
app.on('window-all-closed', () => app.quit())
