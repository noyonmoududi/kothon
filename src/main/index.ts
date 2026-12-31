import { join } from 'node:path'
import { APP_NAME, DEBUG_LOG_ARG } from '@shared/constants'
import { events } from '@shared/ipc'
import type { OutputMode, SetHotkeyResult, Settings, SettingsPatch } from '@shared/schemas'
import {
  app,
  BrowserWindow,
  clipboard,
  ClipboardItem,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeTheme,
  safeStorage,
  screen,
  session,
  Tray,
} from 'electron'
import electronLog from 'electron-log/main'
import trayOnDark from '../../resources/icons/tray-on-dark.ico?asset'
import trayOnLight from '../../resources/icons/tray-on-light.ico?asset'
import { applyAutostart } from './autostart'
import { openDatabase, resetDatabase } from './db/client'
import { createSecrets, type Secrets } from './secrets'
import { createDictationsRepo, type DictationsRepo } from './db/repos/dictations'
import { createProvidersRepo, type ProvidersRepo } from './db/repos/providers'
import { createUsageRepo, type UsageRepo } from './db/repos/usage'
import { createSettingsRepo, type SettingsRepo } from './db/repos/settings'
import { saveDebugRecording } from './debug-recording'
import { createHotkeyService, HOOK_FAILED_MESSAGE, hotkeyConflictMessage } from './hotkey'
import { createClipboard } from './insert/clipboard'
import { createInserter } from './insert/insert'
import { inputTarget } from './insert/target'
import { createKeyHook } from './key-hook'
import { registerIpcHandlers } from './ipc-handlers'
import { createLifecycle } from './lifecycle'
import { configureLogger } from './logger'
import { createMainWindow } from './main-window'
import { allowOnlyMicrophone } from './media-permissions'
import { createOverlay } from './overlay'
import { createOverlayWindow } from './overlay-window'
import { createPipeline } from './pipeline'
import { createMockProvider, type MockBehavior } from './providers/mock'
import { createProviderCatalog } from './providers/catalog'
import { createSpeechProviders, type SpeechProviders } from './providers/speech'
import { withUsage } from './providers/usage'
import type { STTProvider } from './providers/types'
import { createRecording } from './recording'
import { createRetention } from './retention'
import { createTrayController } from './tray'
import { foregroundWindowHandle, isKeyDown, windowProcessId } from './user32'

const log = configureLogger(electronLog, {
  file: join(app.getPath('userData'), 'logs', 'main.log'),
  debug: process.argv.includes(DEBUG_LOG_ARG),
})

let database: ReturnType<typeof openDatabase>
let settings: SettingsRepo
let dictations: DictationsRepo
let usage: UsageRepo
let secrets: Secrets
let providers: ProvidersRepo
let speech: SpeechProviders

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
  isEnabled: () => settings.get().showOverlay,
  // `screen` can only be used once the app is ready, so it is read at call time.
  screen: {
    getCursorScreenPoint: () => screen.getCursorScreenPoint(),
    getDisplayNearestPoint: (point) => screen.getDisplayNearestPoint(point),
  },
})

const inserter = createInserter({
  clipboard: createClipboard({ clipboard, Item: ClipboardItem }),
  // E2E builds only paste into Kothon itself, never into the developer's other programs.
  target:
    import.meta.env.MODE === 'e2e'
      ? {
          ...inputTarget,
          sendPaste: () =>
            windowProcessId(foregroundWindowHandle()) === process.pid && inputTarget.sendPaste(),
        }
      : inputTarget,
  log,
})

/** E2E builds never reach a real provider. They hear nothing until a test says otherwise. */
let mockAnswer: MockBehavior = { text: '' }

/** Tells the main window that its history is out of date. */
function historyChanged(): void {
  for (const window of BrowserWindow.getAllWindows()) {
    if (window.webContents !== overlay.webContents()) {
      window.webContents.send(events.historyChanged.name, {})
    }
  }
}

/** Every provider is used through this, so that every call is counted. */
const counted = (provider: STTProvider, getModel: () => string) =>
  withUsage(provider, getModel, (event) => {
    try {
      usage.add(event)
    } catch (error) {
      log.warn('A usage event could not be saved', error)
    }
  })

const pipeline = createPipeline({
  chain: () => speech.chain(),
  getSettings: () => settings.get(),
  inserter,
  save: (record) => {
    dictations.add(record)
    historyChanged()
  },
  log,
})
const recording = createRecording({
  overlay,
  foregroundWindow: foregroundWindowHandle,
  pipeline,
  audioInput: () => {
    const { microphone, echoCancellation } = settings.get()
    return { microphone, echoCancellation }
  },
})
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

const retention = createRetention({
  days: () => settings.get().historyRetentionDays,
  removeBefore: (isoTime) => dictations.removeBefore(isoTime),
  onRemoved: historyChanged,
  log,
})

/** Back to a first start: history, usage, keys and settings are all deleted. */
function clearAllData(): void {
  recording.forget()
  resetDatabase(database)
  applySettings(settings.get())
  historyChanged()
}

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
  if (patch.historyRetentionDays !== undefined) retention.run()
  return next
}

/** Stores a new hotkey, unless another app holds it. Then the old one stays in force. */
function setHotkey(accelerator: string): SetHotkeyResult {
  if (!hotkey.claim(accelerator)) return { taken: true, settings: settings.get() }
  return { taken: false, settings: updateSettings({ hotkey: accelerator }) }
}

function openData(): void {
  const db = openDatabase(join(app.getPath('userData'), 'kothon.db'))
  database = db
  // Closed on will-quit, not before-quit: windows still save state while they close.
  app.once('will-quit', () => db.close())
  settings = createSettingsRepo(db, log)
  dictations = createDictationsRepo(db)
  usage = createUsageRepo(db)
  secrets = createSecrets(db, safeStorage, log)
  providers = createProvidersRepo(db)
  speech = createSpeechProviders({
    app,
    getSettings: () => settings.get(),
    list: providers.list,
    secrets,
    wrap: counted,
    ...(import.meta.env.MODE === 'e2e' && {
      mock: (id: string) => createMockProvider({ id, behavior: () => mockAnswer }),
    }),
  })
}

function openSettingsPage(): void {
  const window = lifecycle.showMainWindow()
  // Runs once the page has loaded, so it also works for a window created just now.
  window.webContents
    .executeJavaScript("location.hash = '#/settings'")
    .catch((error: unknown) => log.error('Could not open the settings page', error))
}

const saveRecording = () => saveDebugRecording(recording.lastRecording(), app.getPath('temp'))

async function saveRecordingFromTray(): Promise<void> {
  let message: string
  try {
    const path = await saveRecording()
    message = path ? `Saved to ${path}` : 'Nothing has been recorded yet.'
  } catch (error) {
    log.error('Could not save the debug recording', error)
    message = 'The recording could not be saved.'
  }
  await dialog.showMessageBox({ title: APP_NAME, message })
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
    startListening: recording.startListening,
    quit: () => app.quit(),
    ...(!app.isPackaged && { saveRecording: () => void saveRecordingFromTray() }),
  })
  lifecycle.onBeforeQuit(tray.destroy)
}

lifecycle.start(process.argv, () => {
  try {
    openData()
    applySettings(settings.get())
    // The default menu has its own Exit item. Kept only for reload and dev tools in `npm run dev`.
    if (!process.env['ELECTRON_RENDERER_URL']) Menu.setApplicationMenu(null)
    createTray()
    lifecycle.onBeforeQuit(hotkey.destroy)
    // The page normally ends the recording of keys itself. A closed or crashed one cannot.
    app.on('browser-window-blur', () => hotkey.setCapturing(false))
    app.on('render-process-gone', () => hotkey.setCapturing(false))
    allowOnlyMicrophone(
      session.defaultSession,
      // The main window needs it for the microphone test on the Audio settings page.
      (contents) =>
        contents !== null &&
        (contents === overlay.webContents() || contents === lifecycle.mainWindow()?.webContents),
    )
    overlay.prepare()
    retention.start()
    lifecycle.onBeforeQuit(retention.destroy)
    lifecycle.onBeforeQuit(recording.destroy)
    lifecycle.onBeforeQuit(overlay.destroy)
    if (import.meta.env.MODE === 'e2e') {
      Object.assign(globalThis, {
        kothonTest: {
          state: dictation.state,
          targetWindow: recording.targetWindow,
          recordedBytes: () => recording.lastRecording()?.byteLength ?? 0,
          saveRecording,
          /** Takes the keyboard for a Kothon window and says whether Windows allowed it. */
          focus: (window: string) => {
            inputTarget.focusWindow(BigInt(window))
            return foregroundWindowHandle() === BigInt(window)
          },
          answer: (behavior: MockBehavior) => {
            mockAnswer = behavior
          },
          insert: (text: string, mode: OutputMode, window: string) =>
            inserter.insert({ text, mode, targetWindow: BigInt(window) }),
        },
      })
    }
    registerIpcHandlers(ipcMain, {
      getSettings: settings.get,
      updateSettings,
      setHotkey,
      captureHotkey: hotkey.setCapturing,
      clearAllData,
      secrets,
      providers: createProviderCatalog({
        repo: providers,
        secrets,
        speech,
        updateSettings,
      }),
      overlayContents: overlay.webContents,
      history: {
        list: (request) => {
          const page = dictations.list(request)
          const names = new Map(providers.list().map(({ id, name }) => [id, name]))
          return {
            ...page,
            items: page.items.map((item) => ({
              ...item,
              providerName: names.get(item.providerId),
            })),
          }
        },
        copy: async (id) => {
          const dictation = dictations.get(id)
          if (!dictation) throw new Error('No such dictation')
          await clipboard.writeText(dictation.text)
        },
        remove: (id) => {
          dictations.remove(id)
          historyChanged()
        },
        clear: () => {
          dictations.clear()
          historyChanged()
        },
      },
      completeRecording: recording.complete,
      failRecording: recording.failed,
      overlayAction: (action) => (action === 'retry' ? recording.retry() : recording.cancel()),
    })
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
