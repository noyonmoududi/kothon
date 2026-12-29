import { join } from 'node:path'
import { APP_NAME, DEBUG_LOG_ARG } from '@shared/constants'
import type { Settings, SettingsPatch } from '@shared/schemas'
import {
  app,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeTheme,
  screen,
  session,
  Tray,
} from 'electron'
import electronLog from 'electron-log/main'
import trayOnDark from '../../resources/icons/tray-on-dark.ico?asset'
import trayOnLight from '../../resources/icons/tray-on-light.ico?asset'
import { applyAutostart } from './autostart'
import { openDatabase } from './db/client'
import { createSettingsRepo, type SettingsRepo } from './db/repos/settings'
import { createHotkeyService, HOOK_FAILED_MESSAGE, hotkeyConflictMessage } from './hotkey'
import { createKeyHook } from './key-hook'
import { registerIpcHandlers } from './ipc-handlers'
import { createLifecycle } from './lifecycle'
import { configureLogger } from './logger'
import { createMainWindow } from './main-window'
import { allowOnlyMicrophone } from './media-permissions'
import { createOverlay } from './overlay'
import { createOverlayWindow } from './overlay-window'
import { createRecording } from './recording'
import { createTrayController } from './tray'
import { foregroundWindowHandle, isKeyDown } from './user32'

const log = configureLogger(electronLog, {
  file: join(app.getPath('userData'), 'logs', 'main.log'),
  debug: process.argv.includes(DEBUG_LOG_ARG),
})

let settings: SettingsRepo

type Lifecycle = ReturnType<typeof createLifecycle<Electron.BrowserWindow>>

const lifecycle: Lifecycle = createLifecycle(
  app,
  () =>
    createMainWindow(settings, {
      isQuitting: () => lifecycle.isQuitting(),
      quit: () => app.quit(),
    }),
  log,
)

const overlay = createOverlay({
  createWindow: createOverlayWindow,
  // `screen` can only be used once the app is ready, so it is read at call time.
  screen: {
    getCursorScreenPoint: () => screen.getCursorScreenPoint(),
    getDisplayNearestPoint: (point) => screen.getDisplayNearestPoint(point),
  },
})

const recording = createRecording({ overlay, foregroundWindow: foregroundWindowHandle })
const { dictation } = recording

const warn = (message: string) =>
  void dialog.showMessageBox({ type: 'warning', title: APP_NAME, message })

const hotkey = createHotkeyService({
  shortcut: globalShortcut,
  hook: createKeyHook(),
  isKeyDown,
  onPress: dictation.press,
  onKeyDown: dictation.keyDown,
  onKeyUp: dictation.keyUp,
  onConflict: (accelerator) => {
    log.warn('The global hotkey could not be registered')
    warn(hotkeyConflictMessage(accelerator))
  },
  onHookFailure: (error) => {
    log.warn('The key hook could not start', error)
    warn(HOOK_FAILED_MESSAGE)
  },
})

/** Makes the running app match the stored settings. */
function applySettings({ theme, autostart, hotkey: accelerator, recordingMode }: Settings): void {
  // Drives prefers-color-scheme in every window, so renderers need no theme state.
  nativeTheme.themeSource = theme
  applyAutostart(app, process.execPath, autostart)
  hotkey.apply({ accelerator, mode: recordingMode })
}

function updateSettings(patch: SettingsPatch): Settings {
  const next = settings.update(patch)
  applySettings(next)
  return next
}

function openSettings() {
  const db = openDatabase(join(app.getPath('userData'), 'kothon.db'))
  // Closed on will-quit, not before-quit: windows still save state while they close.
  app.once('will-quit', () => db.close())
  return createSettingsRepo(db, log)
}

function openSettingsPage(): void {
  const window = lifecycle.showMainWindow()
  // Runs once the page has loaded, so it also works for a window created just now.
  window.webContents
    .executeJavaScript("location.hash = '#/settings'")
    .catch((error: unknown) => log.error('Could not open the settings page', error))
}

function createTray(): void {
  const tray = createTrayController({
    createTray: (icon) => new Tray(icon),
    buildMenu: (template) => Menu.buildFromTemplate(template),
    theme: nativeTheme,
    icons: { onLight: trayOnLight, onDark: trayOnDark },
    open: () => lifecycle.showMainWindow(),
    openSettings: openSettingsPage,
    onPauseChange: (paused) => {
      hotkey.setPaused(paused)
      if (paused) dictation.cancel()
    },
    quit: () => app.quit(),
  })
  lifecycle.onBeforeQuit(tray.destroy)
}

lifecycle.start(process.argv, () => {
  try {
    settings = openSettings()
    applySettings(settings.get())
    // The default menu has its own Exit item. Kept only for reload and dev tools in `npm run dev`.
    if (!process.env['ELECTRON_RENDERER_URL']) Menu.setApplicationMenu(null)
    createTray()
    lifecycle.onBeforeQuit(hotkey.destroy)
    allowOnlyMicrophone(
      session.defaultSession,
      (contents) => contents !== null && contents === overlay.webContents(),
    )
    overlay.prepare()
    lifecycle.onBeforeQuit(overlay.destroy)
    if (import.meta.env.MODE === 'e2e') {
      Object.assign(globalThis, {
        kothonTest: { state: dictation.state, targetWindow: recording.targetWindow },
      })
    }
    registerIpcHandlers(ipcMain, { getSettings: settings.get, updateSettings })
    return true
  } catch (error) {
    log.error('Could not open the database', error)
    dialog.showErrorBox(
      'Kothon could not start',
      'Your data could not be opened. Details are in the log file.',
    )
    app.exit(1)
    return false
  }
})
