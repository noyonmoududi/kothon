import { expect, test } from '@playwright/test'
import { uIOhook, UiohookKey } from 'uiohook-napi'
import { launchApp } from './electron-app'
import { dictationState, mainPage, waitForHotkey } from './kothon-test'

// Real OS key events. Kothon holds the combination, so no other app receives F9.
const MODIFIERS = [UiohookKey.Ctrl]
const keyDown = () => {
  for (const key of [...MODIFIERS, UiohookKey.F9]) uIOhook.keyToggle(key, 'down')
}
const keyUp = () => {
  for (const key of [UiohookKey.F9, ...MODIFIERS]) uIOhook.keyToggle(key, 'up')
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const tap = async () => {
  keyDown()
  await wait(60)
  keyUp()
  // No person presses again sooner than this, and the release has to be seen.
  await wait(100)
}

test.afterEach(keyUp)

test('the global hotkey starts and stops listening while Kothon has no window in front', async () => {
  const kothon = await launchApp('--hidden')
  try {
    await waitForHotkey(kothon.app)

    await tap()
    await expect.poll(() => dictationState(kothon.app)).toBe('listening')
    await tap()
    await expect.poll(() => dictationState(kothon.app)).toBe('idle')

    // A held key repeats its key down, which must not toggle back.
    keyDown()
    for (let repeat = 0; repeat < 3; repeat++) uIOhook.keyToggle(UiohookKey.F9, 'down')
    await wait(300)
    expect(await dictationState(kothon.app)).toBe('listening')
  } finally {
    await kothon.close()
  }
})

test('hold records while the key is down, and both takes taps and long presses', async () => {
  const kothon = await launchApp()
  try {
    const page = await mainPage(kothon.app)
    await waitForHotkey(kothon.app)
    const setMode = (recordingMode: 'hold' | 'both') =>
      page.evaluate((mode) => window.kothon.updateSettings({ recordingMode: mode }), recordingMode)
    const state = () => dictationState(kothon.app)

    await setMode('hold')
    keyDown()
    await expect.poll(state).toBe('listening')
    await wait(200)
    expect(await state()).toBe('listening')
    keyUp()
    await expect.poll(state).toBe('idle')

    await setMode('both')
    await tap()
    await wait(600)
    expect(await state()).toBe('listening')
    await tap()
    await expect.poll(state).toBe('idle')

    keyDown()
    await expect.poll(state).toBe('listening')
    await wait(600)
    keyUp()
    await expect.poll(state).toBe('idle')
  } finally {
    await kothon.close()
  }
})

test('a hotkey that is already taken shows a message that names it', async () => {
  const kothon = await launchApp()
  try {
    const page = await mainPage(kothon.app)
    await waitForHotkey(kothon.app)
    // Holds a second key, so that moving the hotkey to it conflicts, and records the dialog.
    await kothon.app.evaluate(({ dialog, globalShortcut }) => {
      const messages: string[] = []
      Object.assign(globalThis, { messages })
      dialog.showMessageBox = (async (options: Electron.MessageBoxOptions) => {
        messages.push(options.message)
        return { response: 0, checkboxChecked: false }
      }) as typeof dialog.showMessageBox
      globalShortcut.register('Control+Shift+F9', () => {})
    })

    await page.evaluate(() => window.kothon.updateSettings({ hotkey: 'Control+Shift+F9' }))

    await expect
      .poll(() => kothon.app.evaluate(() => (globalThis as { messages?: string[] }).messages))
      .toEqual([expect.stringContaining('The hotkey Ctrl+Shift+F9 is already in use')])
  } finally {
    await kothon.close()
  }
})

test('a hotkey recorded in Settings works at once, and a taken one is refused', async () => {
  const kothon = await launchApp()
  try {
    const page = await mainPage(kothon.app)
    await waitForHotkey(kothon.app)
    const state = () => dictationState(kothon.app)
    await kothon.app.evaluate(({ globalShortcut }) => {
      globalShortcut.register('Control+Shift+F7', () => {})
    })
    await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('tab', { name: 'Dictation' }).click()
    const recorder = page.getByRole('button', { name: /^Dictation hotkey/ })

    // BUG-036: the current hotkey is recorded like any other and starts no dictation.
    await recorder.click()
    await expect
      .poll(() =>
        kothon.app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered('Control+F9')),
      )
      .toBe(false)
    await page.keyboard.press('Control+F9')
    await expect(recorder).toHaveText('Ctrl+F9')
    await waitForHotkey(kothon.app)
    expect(await state()).toBe('idle')

    await recorder.click()
    await page.keyboard.press('Control+Shift+F7')
    await expect(page.getByRole('alert')).toContainText('Ctrl+Shift+F7 is already in use')
    await expect(recorder).toHaveText('Ctrl+F9')

    await recorder.click()
    await page.keyboard.press('Control+Shift+F8')
    await expect(recorder).toHaveText('Ctrl+Shift+F8')
    await expect
      .poll(() =>
        kothon.app.evaluate(({ globalShortcut }) =>
          globalShortcut.isRegistered('Control+Shift+F8'),
        ),
      )
      .toBe(true)
    await page.screenshot({ path: 'test-results/settings-dictation.png' })

    await tap()
    await wait(300)
    expect(await state()).toBe('idle')
    uIOhook.keyTap(UiohookKey.F8, [UiohookKey.Ctrl, UiohookKey.Shift])
    await expect.poll(state).toBe('listening')

    const restarted = await mainPage(await kothon.restart())
    await expect(restarted.getByRole('button', { name: 'Ctrl+Shift+F8' })).toBeVisible()
  } finally {
    await kothon.close()
  }
})
