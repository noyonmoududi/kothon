import { HIDDEN_ARG } from '@shared/constants'
import type { App, BrowserWindow } from 'electron'
import type { Logger } from './logger'

type LifecycleApp = Pick<App, 'requestSingleInstanceLock' | 'quit' | 'whenReady' | 'on'>
type MainWindow = Pick<BrowserWindow, 'isDestroyed' | 'isMinimized' | 'restore' | 'show' | 'focus'>

export function createLifecycle<Window extends MainWindow>(
  app: LifecycleApp,
  createMainWindow: () => Window,
  log: Pick<Logger, 'error'>,
) {
  let mainWindow: Window | undefined
  let quitHooks: (() => void)[] = []
  let quitting = false

  function showMainWindow(): Window {
    if (!mainWindow || mainWindow.isDestroyed()) mainWindow = createMainWindow()
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
    return mainWindow
  }

  /** `--hidden` (used by autostart) means the launch must not put a window on screen. */
  function showUnlessHidden(argv: string[]): void {
    if (!argv.includes(HIDDEN_ARG)) showMainWindow()
  }

  function runQuitHooks(): void {
    quitting = true
    const hooks = quitHooks
    quitHooks = []
    for (const hook of hooks) {
      try {
        hook()
      } catch (error) {
        log.error('A before-quit cleanup hook failed', error)
      }
    }
  }

  return {
    showMainWindow,

    /** Undefined when there is none, or it has been destroyed. */
    mainWindow: () => (mainWindow?.isDestroyed() ? undefined : mainWindow),

    /** True from before-quit on, when windows must be allowed to close. */
    isQuitting: () => quitting,

    /** Later services register their synchronous cleanup here. */
    onBeforeQuit(hook: () => void): void {
      quitHooks.push(hook)
    },

    /** Takes the single-instance lock. A second instance quits and `onReady` never runs. */
    start(argv: string[], onReady: () => boolean | void): void {
      if (!app.requestSingleInstanceLock()) {
        app.quit()
        return
      }
      app.on('second-instance', (_event, secondArgv) => showUnlessHidden(secondArgv))
      // Listening at all stops Electron from quitting when the last window closes.
      app.on('window-all-closed', () => {})
      app.on('before-quit', runQuitHooks)
      void app.whenReady().then(() => {
        // `false` means startup failed and the app is exiting.
        if (onReady() !== false) showUnlessHidden(argv)
      })
    },
  }
}
