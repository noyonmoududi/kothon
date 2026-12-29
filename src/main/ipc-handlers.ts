import { channels, createHandler, type Channel } from '@shared/ipc'
import type { Settings, SettingsPatch } from '@shared/schemas'
import type { IpcMain } from 'electron'
import type { z } from 'zod'

interface Services {
  getSettings: () => Settings
  updateSettings: (patch: SettingsPatch) => Settings
}

export function registerIpcHandlers(ipcMain: Pick<IpcMain, 'handle'>, services: Services): void {
  function handle<Req extends z.ZodType, Res extends z.ZodType>(
    channel: Channel<Req, Res>,
    run: (request: z.output<Req>) => z.input<Res>,
  ): void {
    const handler = createHandler(channel, run)
    ipcMain.handle(channel.name, (_event, payload: unknown) => handler(payload))
  }

  handle(channels.appPing, ({ message }) => ({ message }))
  handle(channels.settingsGet, () => services.getSettings())
  handle(channels.settingsUpdate, (patch) => services.updateSettings(patch))
}
