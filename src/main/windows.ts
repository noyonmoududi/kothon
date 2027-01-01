import { join } from 'node:path'
import { app, BrowserWindow, type BrowserWindowConstructorOptions } from 'electron'
import appIcon from '../../resources/icons/icon.ico?asset'

/** Callers cannot set `webPreferences`, so no window can weaken the security flags. */
export type SecureWindowOptions = Omit<BrowserWindowConstructorOptions, 'webPreferences'>

export function createSecureWindow(
  options: SecureWindowOptions,
  page: 'index' | 'overlay' | 'edit' = 'index',
): BrowserWindow {
  const window = new BrowserWindow({
    icon: appIcon,
    ...options,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      webviewTag: false,
    },
  })

  // Set by `electron-vite dev` only. A packaged app never loads a URL from the environment.
  const devUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']

  // Navigation allow-list: the dev server in development, nothing in a packaged app.
  const allowedOrigins = devUrl ? [new URL(devUrl).origin] : []
  const blockNavigation = (event: { url: string; preventDefault: () => void }) => {
    if (!allowedOrigins.includes(new URL(event.url).origin)) event.preventDefault()
  }
  window.webContents.on('will-navigate', blockNavigation)
  window.webContents.on('will-redirect', blockNavigation)
  window.webContents.on('will-attach-webview', (event) => event.preventDefault())
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  if (devUrl) void window.loadURL(new URL(`${page}.html`, devUrl).href)
  else void window.loadFile(join(import.meta.dirname, `../renderer/${page}.html`))

  return window
}
