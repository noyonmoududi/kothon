import { expect, type ElectronApplication, type Page } from '@playwright/test'

const isOverlay = (url: string) => url.endsWith('/overlay.html')

async function pageWhere(app: ElectronApplication, overlay: boolean): Promise<Page> {
  const matches = (page: Page) => page.url() !== 'about:blank' && isOverlay(page.url()) === overlay
  return app.windows().find(matches) ?? app.waitForEvent('window', { predicate: matches })
}

/** The app has two windows, so `firstWindow()` could be either. */
export const mainPage = (app: ElectronApplication) => pageWhere(app, false)
export const overlayPage = (app: ElectronApplication) => pageWhere(app, true)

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
