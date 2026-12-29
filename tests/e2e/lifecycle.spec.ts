import { expect, test } from '@playwright/test'
import type { ElectronApplication } from '@playwright/test'
import { launchApp } from './electron-app'

const windowStates = (app: ElectronApplication) =>
  app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().map((window) => ({
      visible: window.isVisible(),
      minimized: window.isMinimized(),
      focused: window.isFocused(),
    })),
  )

const closeWindow = (app: ElectronApplication) =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.close())

test('a second launch brings the first window forward and exits', async () => {
  const kothon = await launchApp()
  try {
    await kothon.app.firstWindow()
    // Proves the temporary profile is in use, so the lock under test belongs to this run.
    expect(await kothon.app.evaluate(({ app }) => app.getPath('userData'))).toContain('kothon-e2e-')
    await kothon.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.minimize())
    await expect.poll(async () => (await windowStates(kothon.app))[0]?.minimized).toBe(true)

    expect(await kothon.launchAgain()).toBe(0)

    await expect
      .poll(() => windowStates(kothon.app))
      .toEqual([{ visible: true, minimized: false, focused: true }])
  } finally {
    await kothon.close()
  }
})

test('--hidden starts without a window until a second launch', async () => {
  const kothon = await launchApp('--hidden')
  try {
    await kothon.app.evaluate(({ app }) => app.whenReady().then(() => undefined))
    // Give a window that should not exist the time to appear.
    await new Promise((resolve) => setTimeout(resolve, 1000))
    expect(await windowStates(kothon.app)).toEqual([])

    expect(await kothon.launchAgain()).toBe(0)

    await expect.poll(async () => (await windowStates(kothon.app))[0]?.visible).toBe(true)
  } finally {
    await kothon.close()
  }
})

test('closing the window hides it while keep running in tray is on', async () => {
  const kothon = await launchApp()
  try {
    await kothon.app.firstWindow()
    await closeWindow(kothon.app)

    await expect.poll(async () => (await windowStates(kothon.app))[0]?.visible).toBe(false)
    await new Promise((resolve) => setTimeout(resolve, 1000))
    expect(await windowStates(kothon.app)).toHaveLength(1)

    expect(await kothon.launchAgain()).toBe(0)
    await expect.poll(async () => (await windowStates(kothon.app))[0]?.visible).toBe(true)
  } finally {
    await kothon.close()
  }
})

test('closing the window quits the app once keep running in tray is off', async () => {
  const kothon = await launchApp()
  try {
    const page = await kothon.app.firstWindow()
    await page.getByRole('button', { name: 'Settings' }).click()
    const keepRunning = page.getByRole('switch', { name: /Keep running in the tray/ })
    await keepRunning.click()
    await expect(keepRunning).not.toBeChecked()

    const closed = kothon.app.waitForEvent('close')
    await closeWindow(kothon.app).catch(() => {}) // the app may be gone before it answers
    await closed
  } finally {
    await kothon.close()
  }
})
