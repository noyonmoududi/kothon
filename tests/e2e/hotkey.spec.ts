import { expect, test } from '@playwright/test'
import { uIOhook, UiohookKey } from 'uiohook-napi'
import { launchApp } from './electron-app'
import { dictationState, waitForHotkey } from './kothon-test'

/** Real OS key events. Kothon holds the combination, so no other app receives Space. */
const pressHotkey = () => uIOhook.keyTap(UiohookKey.Space, [UiohookKey.Ctrl, UiohookKey.Shift])

test('the global hotkey starts and stops listening while Kothon has no window in front', async () => {
  const kothon = await launchApp('--hidden')
  try {
    await waitForHotkey(kothon.app)

    pressHotkey()
    await expect.poll(() => dictationState(kothon.app)).toBe('listening')
    pressHotkey()
    await expect.poll(() => dictationState(kothon.app)).toBe('idle')
  } finally {
    await kothon.close()
  }
})
