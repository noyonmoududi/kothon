import { APP_NAME, HIDDEN_ARG } from '@shared/constants'
import type { App } from 'electron'

/**
 * Called on every start as well as on change, so the entry follows the executable after an
 * update. The fixed name makes each write replace the previous one.
 */
export function applyAutostart(
  app: Pick<App, 'isPackaged' | 'setLoginItemSettings'>,
  execPath: string,
  enabled: boolean,
): void {
  // An unpackaged run would register the bare Electron binary.
  if (!app.isPackaged) return
  app.setLoginItemSettings({
    openAtLogin: enabled,
    name: APP_NAME,
    path: execPath,
    args: [HIDDEN_ARG],
  })
}
