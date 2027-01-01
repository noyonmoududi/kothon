import type { HistoryPage, HistoryRequest } from '@shared/history'
import { channels, createHandler, type Channel } from '@shared/ipc'
import type { EditAction } from '@shared/edit'
import type { ModeId } from '@shared/modes'
import type { OverlayAction } from '@shared/overlay'
import type { RecordingFailure } from '@shared/recorder'
import type { SetHotkeyResult, Settings, SettingsPatch } from '@shared/schemas'
import type { Speech } from './providers/speech'
import type { Secrets } from './secrets'
import type { IpcMain, WebContents } from 'electron'
import type { z } from 'zod'

interface Services {
  getSettings: () => Settings
  updateSettings: (patch: SettingsPatch) => Settings
  setHotkey: (accelerator: string) => SetHotkeyResult
  setModeHotkey: (mode: ModeId, accelerator: string | null) => SetHotkeyResult
  captureHotkey: (active: boolean) => void
  overlayContents: () => WebContents | undefined
  completeRecording: (id: number, audio: ArrayBuffer, usedDefaultMicrophone?: boolean) => void
  failRecording: (id: number, reason: RecordingFailure) => void
  overlayAction: (action: OverlayAction) => void
  editContents: () => WebContents | undefined
  editAction: (action: EditAction) => void
  secrets: Pick<Secrets, 'status' | 'setKey' | 'deleteKey'>
  testConnection: Speech['test']
  clearAllData: () => void
  history: {
    list: (request: HistoryRequest) => HistoryPage
    copy: (id: number) => Promise<void>
    remove: (id: number) => void
    clear: () => void
  }
}

export function registerIpcHandlers(ipcMain: Pick<IpcMain, 'handle'>, services: Services): void {
  function handle<Req extends z.ZodType, Res extends z.ZodType>(
    channel: Channel<Req, Res>,
    run: (request: z.output<Req>) => z.input<Res> | Promise<z.input<Res>>,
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
  const fromEditPopup = (sender: WebContents) => sender === services.editContents()
  const fromMainWindow = (sender: WebContents) => !fromOverlay(sender) && !fromEditPopup(sender)

  handle(channels.settingsGet, () => services.getSettings())
  handle(channels.settingsUpdate, (patch) => services.updateSettings(patch))
  handle(channels.hotkeySet, (request) =>
    'mode' in request
      ? services.setModeHotkey(request.mode, request.accelerator)
      : services.setHotkey(request.accelerator),
  )
  handle(
    channels.hotkeyCapture,
    ({ active }) => {
      services.captureHotkey(active)
      return {}
    },
    fromMainWindow,
  )
  handle(channels.secretsStatus, () => services.secrets.status())
  handle(channels.secretsSet, ({ key }) => services.secrets.setKey(key))
  handle(channels.secretsDelete, () => services.secrets.deleteKey())
  handle(channels.geminiTest, () => services.testConnection())
  handle(channels.historyList, (request) => services.history.list(request))
  handle(channels.historyCopy, async ({ id }) => {
    await services.history.copy(id)
    return {}
  })
  handle(channels.historyDelete, ({ id }) => {
    services.history.remove(id)
    return {}
  })
  handle(
    channels.dataClear,
    () => {
      services.clearAllData()
      return {}
    },
    fromMainWindow,
  )
  handle(channels.historyClear, () => {
    services.history.clear()
    return {}
  })
  handle(
    channels.recordingComplete,
    ({ id, audio, usedDefaultMicrophone }) => {
      services.completeRecording(id, audio, usedDefaultMicrophone)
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
    channels.editAction,
    (action) => {
      services.editAction(action)
      return {}
    },
    fromEditPopup,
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
