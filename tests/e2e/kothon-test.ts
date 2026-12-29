import { expect, type ElectronApplication } from '@playwright/test'

/** The hooks that only an e2e build exposes, see `src/main/index.ts`. */
export const dictationState = (app: ElectronApplication) =>
  app.evaluate(() => (globalThis as { kothonTest?: { state: () => string } }).kothonTest?.state())

/** Fails early if another app, or a second Kothon, holds the hotkey. */
export async function waitForHotkey(app: ElectronApplication): Promise<void> {
  await expect
    .poll(() =>
      app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered('Control+Shift+Space')),
    )
    .toBe(true)
}
