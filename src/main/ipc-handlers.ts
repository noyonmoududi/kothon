import { channels, createHandler, type Channel } from '@shared/ipc'
import type { OverlayAction } from '@shared/overlay'
import type { RecordingFailure } from '@shared/recorder'
import type { Settings, SettingsPatch } from '@shared/schemas'
import type { IpcMain, WebContents } from 'electron'
import type { z } from 'zod'

interface Services {
  getSettings: () => Settings
  updateSettings: (patch: SettingsPatch) => Settings
  overlayContents: () => WebContents | undefined
  completeRecording: (id: number, audio: ArrayBuffer) => void
  failRecording: (id: number, reason: RecordingFailure) => void
  overlayAction: (action: OverlayAction) => void
}

export function registerIpcHandlers(ipcMain: Pick<IpcMain, 'handle'>, services: Services): void {
  function handle<Req extends z.ZodType, Res extends z.ZodType>(
    channel: Channel<Req, Res>,
    run: (request: z.output<Req>) => z.input<Res>,
    allowed: (sender: WebContents) => boolean = () => true,
  ): void {
    const handler = createHandler(channel, run)
    ipcMain.handle(channel.name, (event, payload: unknown) => {
      if (allowed(event.sender)) return handler(payload)
      const message = `${channel.name}: not allowed from this window`
      return { ok: false, error: { code: 'forbidden', message } }
    })
  }

  const fromOverlay = (sender: WebContents) => sender === services.overlayContents()

  handle(channels.appPing, ({ message }) => ({ message }))
  handle(channels.settingsGet, () => services.getSettings())
  handle(channels.settingsUpdate, (patch) => services.updateSettings(patch))
  handle(
    channels.recordingComplete,
    ({ id, audio }) => {
      services.completeRecording(id, audio)
      return {}
    },
    fromOverlay,
  )
  handle(
    channels.overlayAction,
    ({ action }) => {
      services.overlayAction(action)
      return {}
    },
    fromOverlay,
  )
  handle(
    channels.recordingFailed,
    ({ id, reason }) => {
      services.failRecording(id, reason)
      return {}
    },
    fromOverlay,
  )
}
