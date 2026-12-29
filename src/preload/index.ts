import { channels, type KothonApi } from '@shared/ipc'
import { contextBridge, ipcRenderer } from 'electron'

const api: KothonApi = {
  ping: (request) => ipcRenderer.invoke(channels.appPing.name, request),
  getSettings: () => ipcRenderer.invoke(channels.settingsGet.name, {}),
  updateSettings: (patch) => ipcRenderer.invoke(channels.settingsUpdate.name, patch),
}

contextBridge.exposeInMainWorld('kothon', api)
