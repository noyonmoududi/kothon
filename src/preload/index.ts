import { channels, type KothonApi } from '@shared/ipc'
import { contextBridge, ipcRenderer } from 'electron'

const api: KothonApi = {
  ping: (request) => ipcRenderer.invoke(channels.appPing.name, request),
}

contextBridge.exposeInMainWorld('kothon', api)
