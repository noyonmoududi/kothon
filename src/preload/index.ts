import { channels, events, type KothonApi } from '@shared/ipc'
import type { z } from 'zod'
import { contextBridge, ipcRenderer } from 'electron'

function subscribe<Payload extends z.ZodType>(
  event: { name: string; payload: Payload },
  listener: (payload: z.output<Payload>) => void,
): () => void {
  const forward = (_event: unknown, raw: unknown) => {
    const parsed = event.payload.safeParse(raw)
    if (parsed.success) listener(parsed.data)
  }
  ipcRenderer.on(event.name, forward)
  return () => ipcRenderer.removeListener(event.name, forward)
}

const api: KothonApi = {
  completeRecording: (request) => ipcRenderer.invoke(channels.recordingComplete.name, request),
  failRecording: (request) => ipcRenderer.invoke(channels.recordingFailed.name, request),
  overlayAction: (action) => ipcRenderer.invoke(channels.overlayAction.name, { action }),
  onOverlayState: (listener) => subscribe(events.overlayState, listener),
  onRecorderCommand: (listener) => subscribe(events.recorderCommand, listener),
  editAction: (action) => ipcRenderer.invoke(channels.editAction.name, action),
  onEditView: (listener) => subscribe(events.editView, listener),
  listHistory: (request) => ipcRenderer.invoke(channels.historyList.name, request),
  copyDictation: (id) => ipcRenderer.invoke(channels.historyCopy.name, { id }),
  deleteDictation: (id) => ipcRenderer.invoke(channels.historyDelete.name, { id }),
  clearHistory: () => ipcRenderer.invoke(channels.historyClear.name, {}),
  onHistoryChanged: (listener) => subscribe(events.historyChanged, listener),
  clearAllData: (confirmation) => ipcRenderer.invoke(channels.dataClear.name, { confirmation }),
  getSettings: () => ipcRenderer.invoke(channels.settingsGet.name, {}),
  updateSettings: (patch) => ipcRenderer.invoke(channels.settingsUpdate.name, patch),
  setHotkey: (accelerator) => ipcRenderer.invoke(channels.hotkeySet.name, { accelerator }),
  setModeHotkey: (mode, accelerator) =>
    ipcRenderer.invoke(channels.hotkeySet.name, { mode, accelerator }),
  onSettingsChanged: (listener) => subscribe(events.settingsChanged, listener),
  captureHotkey: (active) => ipcRenderer.invoke(channels.hotkeyCapture.name, { active }),
  getKeyStatus: () => ipcRenderer.invoke(channels.secretsStatus.name, {}),
  setKey: (key) => ipcRenderer.invoke(channels.secretsSet.name, { key }),
  deleteKey: () => ipcRenderer.invoke(channels.secretsDelete.name, {}),
  testConnection: () => ipcRenderer.invoke(channels.geminiTest.name, {}),
}

contextBridge.exposeInMainWorld('kothon', api)
