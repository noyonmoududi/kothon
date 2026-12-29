import { expect, test } from '@playwright/test'
import { uIOhook, UiohookKey } from 'uiohook-napi'
import { launchApp } from './electron-app'
import { dictationState, mainPage, waitForHotkey } from './kothon-test'

// Real OS key events. Kothon holds the combination, so no other app receives Space.
const MODIFIERS = [UiohookKey.Ctrl, UiohookKey.Shift]
const keyDown = () => {
  for (const key of [...MODIFIERS, UiohookKey.Space]) uIOhook.keyToggle(key, 'down')
}
const keyUp = () => {
  for (const key of [UiohookKey.Space, ...MODIFIERS]) uIOhook.keyToggle(key, 'up')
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
    for (let repeat = 0; repeat < 3; repeat++) uIOhook.keyToggle(UiohookKey.Space, 'down')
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
