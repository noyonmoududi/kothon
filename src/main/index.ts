import { join } from 'node:path'
import {
  APP_NAME,
  DEBUG_LOG_ARG,
  DICTATION_MESSAGES,
  MAX_INSTRUCTION_LENGTH,
} from '@shared/constants'
import { events } from '@shared/ipc'
import { nextMode, type ModeId } from '@shared/modes'
import { languageHint } from '@shared/language'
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
import { createAiClient, type AiClient } from './ai/client'
import { runEdit } from './ai/edit'
import { applyAutostart } from './autostart'
import { openDatabase, resetDatabase } from './db/client'
import { createSecrets, type Secrets } from './secrets'
import { createDictationsRepo, type DictationsRepo } from './db/repos/dictations'
import { createProvidersRepo, type ProvidersRepo } from './db/repos/providers'
import { createUsageRepo, type UsageRepo } from './db/repos/usage'
import { createSettingsRepo, type SettingsRepo } from './db/repos/settings'
import { saveDebugRecording } from './debug-recording'
import { createSelectionEdit } from './edit-selection'
import { createEditPopup, createEditWindow } from './edit-window'
import { createHotkeyService, HOOK_FAILED_MESSAGE, hotkeyConflictMessage } from './hotkey'
import { createHotkeyRouter } from './hotkey-router'
import { createClipboard } from './insert/clipboard'
import { createInserter } from './insert/insert'
import { createSelectionReader } from './insert/selection'
import { inputTarget } from './insert/target'
import { createKeyHook } from './key-hook'
import { registerIpcHandlers } from './ipc-handlers'
import { createLifecycle } from './lifecycle'
import { configureLogger } from './logger'
import { createMainWindow } from './main-window'
import { createModeHotkeys } from './mode-hotkeys'
import { allowOnlyMicrophone } from './media-permissions'
import { createOverlay } from './overlay'
import { createOverlayWindow } from './overlay-window'
import { createPipeline, failureMessage, timeoutFor } from './pipeline'
import { transcribeWithFallback } from './providers/fallback'
import { readDevKey } from './providers/dev-key'
import { createMockProvider, type MockBehavior } from './providers/mock'
import { createProviderCatalog } from './providers/catalog'
import { createSpeechProviders, type SpeechProviders } from './providers/speech'
import { withUsage, type RecordUsage } from './providers/usage'
import type { STTProvider } from './providers/types'
import { createRecording } from './recording'
import { createRetention } from './retention'
import { createTrayController } from './tray'
import { focusWindow, foregroundWindowHandle, isKeyDown, windowProcessId } from './user32'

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
let tray: ReturnType<typeof createTrayController> | undefined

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
  getMode: () => settings.get().mode,
  // `screen` can only be used once the app is ready, so it is read at call time.
  screen: {
    getCursorScreenPoint: () => screen.getCursorScreenPoint(),
    getDisplayNearestPoint: (point) => screen.getDisplayNearestPoint(point),
  },
})

const textClipboard = createClipboard({ clipboard, Item: ClipboardItem })
const ownWindowInFront = () => windowProcessId(foregroundWindowHandle()) === process.pid
// E2E builds only send keys to Kothon itself, never to the developer's other programs.
const target =
  import.meta.env.MODE === 'e2e'
    ? {
        ...inputTarget,
        sendPaste: () => ownWindowInFront() && inputTarget.sendPaste(),
        sendCopy: () => ownWindowInFront() && inputTarget.sendCopy(),
      }
    : inputTarget

const inserter = createInserter({ clipboard: textClipboard, target, log })
const selectionReader = createSelectionReader({ clipboard: textClipboard, target, log })

/** E2E builds never reach a real provider. They hear nothing until a test says otherwise. */
let mockAnswer: MockBehavior = { text: '' }
/** What the text AI answers in E2E builds. It fails until a test says otherwise. */
let mockAiText: string | undefined

/** Sends an event to every window but the overlay. */
function broadcast(channel: string, payload: unknown): void {
  for (const window of BrowserWindow.getAllWindows()) {
    if (window.webContents !== overlay.webContents()) window.webContents.send(channel, payload)
  }
}

/** Tells the main window that its history is out of date. */
const historyChanged = () => broadcast(events.historyChanged.name, {})

const recordUsage: RecordUsage = (event) => {
  try {
    usage.add(event)
  } catch (error) {
    log.warn('A usage event could not be saved', error)
  }
}

/** Every provider is used through this, so that every call is counted. */
const counted = (provider: STTProvider, getModel: () => string) =>
  withUsage(provider, getModel, recordUsage)

/** The text AI uses the Gemini key, the one the Gemini speech provider has. */
const ai: AiClient =
  import.meta.env.MODE === 'e2e'
    ? // E2E builds never reach the real service, so every AI mode falls back to the raw text.
      {
        generate: async ({ schema }) => {
          if (mockAiText === undefined) throw new Error('No AI in E2E builds')
          return schema.parse({ text: mockAiText })
        },
      }
    : createAiClient({
        getApiKey: async () =>
          (await secrets.getKey('gemini')) ?? readDevKey(app, 'GEMINI_API_KEY'),
        getModel: () => settings.get().textModel,
        record: recordUsage,
      })

const pipeline = createPipeline({
  chain: () => speech.chain(),
  getSettings: () => settings.get(),
  ai,
  inserter,
  save: (record) => {
    dictations.add(record)
    historyChanged()
  },
  log,
})
/** One recorder serves dictation and editing, so their recordings share one count. */
let recordingId = 0
const nextRecordingId = () => (recordingId += 1)

const audioInput = () => {
  const { microphone, echoCancellation } = settings.get()
  return { microphone, echoCancellation }
}

const recording = createRecording({
  nextId: nextRecordingId,
  overlay,
  foregroundWindow: foregroundWindowHandle,
  pipeline,
  audioInput,
})
const { dictation } = recording

const editPopup = createEditPopup({
  createWindow: createEditWindow,
  screen: {
    getCursorScreenPoint: () => screen.getCursorScreenPoint(),
    getDisplayNearestPoint: (point) => screen.getDisplayNearestPoint(point),
  },
  focusWindow,
  onClosed: () => edit.close(),
})

const edit = createSelectionEdit({
  popup: editPopup,
  rewrite: (instruction, selection, signal) => runEdit(ai, instruction, selection, signal),
  transcribe: async (audio, signal) => {
    const result = await transcribeWithFallback(speech.chain(), {
      audio,
      mime: 'audio/wav',
      lang: languageHint(settings.get().language),
      signal,
      timeoutMs: timeoutFor(audio),
    })
    if (!result.ok) return { ok: false, message: failureMessage(result) }
    const text = result.text.trim().slice(0, MAX_INSTRUCTION_LENGTH)
    return text ? { ok: true, text } : { ok: false, message: DICTATION_MESSAGES.noSpeech }
  },
  insert: (text, window) => inserter.insert({ text, mode: 'paste', targetWindow: window }),
  copy: textClipboard.writeText,
  record: overlay.record,
  nextRecordingId,
  audioInput,
  notify: overlay.show,
  isBusy: () => dictation.state() !== 'idle',
  log,
})

const hotkeyRouter = createHotkeyRouter({
  dictation,
  edit,
  foregroundWindow: foregroundWindowHandle,
  readSelection: selectionReader.read,
})

const warn = (message: string) =>
  void dialog.showMessageBox({ type: 'warning', title: APP_NAME, message })

const hotkey = createHotkeyService({
  shortcut: globalShortcut,
  hook: createKeyHook(),
  isKeyDown,
  onPress: hotkeyRouter.press,
  onKeyDown: hotkeyRouter.keyDown,
  onKeyUp: hotkeyRouter.keyUp,
  onConflict: (accelerator) => {
    log.warn('The global hotkey could not be registered')
    warn(hotkeyConflictMessage(accelerator))
  },
  onHookFailure: (error) => {
    log.warn('The key hook could not start', error)
    warn(HOOK_FAILED_MESSAGE)
  },
})

const modeHotkeys = createModeHotkeys({
  shortcut: globalShortcut,
  isKeyDown,
  onPress: (mode) => setMode(mode),
  onConflict: (accelerator) => {
    log.warn('A mode hotkey could not be registered')
    warn(hotkeyConflictMessage(accelerator))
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
  hotkeyRouter.cancel()
  recording.forget()
  edit.close()
  resetDatabase(database)
  applySettings(settings.get())
  historyChanged()
}

/** Makes the running app match the stored settings. */
function applySettings(next: Settings): void {
  const { theme, autostart, hotkey: accelerator, recordingMode, modeHotkeys: keys } = next
  // Drives prefers-color-scheme in every window, so renderers need no theme state.
  nativeTheme.themeSource = theme
  applyAutostart(app, process.execPath, autostart)
  hotkey.apply({ accelerator, mode: recordingMode })
  modeHotkeys.apply(keys)
  tray?.refresh()
  overlay.refresh()
  broadcast(events.settingsChanged.name, next)
}

function updateSettings(patch: SettingsPatch): Settings {
  const next = settings.update(patch)
  applySettings(next)
  if (patch.historyRetentionDays !== undefined) retention.run()
  return next
}

function setMode(mode: ModeId): void {
  updateSettings({ mode })
}

/** The hotkeys are let go while Settings records new ones. */
function captureHotkey(active: boolean): void {
  hotkey.setCapturing(active)
  modeHotkeys.setCapturing(active)
}

/** Stores the key that switches to a mode, or removes it with `null`. */
function setModeHotkey(mode: ModeId, accelerator: string | null): SetHotkeyResult {
  const { hotkey: dictationKey, modeHotkeys: keys } = settings.get()
  const next = { ...keys }
  delete next[mode]
  if (accelerator !== null) {
    const used = accelerator === dictationKey || Object.values(next).includes(accelerator)
    if (used || !modeHotkeys.claim(accelerator)) return { taken: true, settings: settings.get() }
    next[mode] = accelerator
  }
  return { taken: false, settings: updateSettings({ modeHotkeys: next }) }
}

/** Stores a new hotkey, unless another app holds it. Then the old one stays in force. */
function setHotkey(accelerator: string): SetHotkeyResult {
  const used = Object.values(settings.get().modeHotkeys).includes(accelerator)
  if (used || !hotkey.claim(accelerator)) return { taken: true, settings: settings.get() }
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
  const controller = createTrayController({
    createTray: (icon) => new Tray(icon),
    buildMenu: (template) => Menu.buildFromTemplate(template),
    theme: nativeTheme,
    icons: { onLight: trayOnLight, onDark: trayOnDark },
    open: () => lifecycle.showMainWindow(),
    openSettings: openSettingsPage,
    onPauseChange: (paused) => {
      hotkey.setPaused(paused)
      modeHotkeys.setPaused(paused)
      if (!paused) return
      hotkeyRouter.cancel()
      dictation.cancel()
      edit.close()
    },
    startListening: () => {
      edit.close()
      recording.startListening()
    },
    quit: () => app.quit(),
    getMode: () => settings.get().mode,
    setMode,
    ...(!app.isPackaged && { saveRecording: () => void saveRecordingFromTray() }),
  })
  tray = controller
  lifecycle.onBeforeQuit(controller.destroy)
}

lifecycle.start(process.argv, () => {
  try {
    openData()
    applySettings(settings.get())
    // The default menu has its own Exit item. Kept only for reload and dev tools in `npm run dev`.
    if (!process.env['ELECTRON_RENDERER_URL']) Menu.setApplicationMenu(null)
    createTray()
    lifecycle.onBeforeQuit(hotkey.destroy)
    lifecycle.onBeforeQuit(modeHotkeys.destroy)
    // The page normally ends the recording of keys itself. A closed or crashed one cannot.
    app.on('browser-window-blur', () => captureHotkey(false))
    app.on('render-process-gone', () => captureHotkey(false))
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
    lifecycle.onBeforeQuit(edit.close)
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
          aiAnswer: (text: string | undefined) => {
            mockAiText = text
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
      captureHotkey,
      setModeHotkey,
      clearAllData,
      secrets,
      providers: createProviderCatalog({
        repo: providers,
        secrets,
        speech,
        updateSettings,
      }),
      overlayContents: overlay.webContents,
      editContents: editPopup.webContents,
      editAction: edit.action,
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
      // Each ignores the recordings of the other.
      completeRecording: (id, audio, usedDefaultMicrophone) => {
        recording.complete(id, audio, usedDefaultMicrophone)
        edit.complete(id, audio)
      },
      failRecording: (id, reason) => {
        recording.failed(id, reason)
        edit.failed(id, reason)
      },
      overlayAction: (action) => {
        if (action === 'next-mode') setMode(nextMode(settings.get().mode))
        else if (action === 'retry') recording.retry()
        else recording.cancel()
      },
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
