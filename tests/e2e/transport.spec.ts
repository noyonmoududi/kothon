import { open, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { uIOhook, UiohookKey } from 'uiohook-napi'
import { launchApp } from './electron-app'
import { dictationState, overlayPage, waitForHotkey } from './kothon-test'

const pressHotkey = () => uIOhook.keyTap(UiohookKey.Space, [UiohookKey.Ctrl, UiohookKey.Shift])
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Files under the profile that start like a WAV. */
async function wavFiles(directory: string): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(directory, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    const file = await open(path).catch(() => undefined) // Chromium locks some of its files.
    if (!file) continue
    const start = await file.read(Buffer.alloc(4), 0, 4, 0).then(
      ({ buffer }) => buffer.toString(),
      () => '',
    )
    await file.close()
    if (start === 'RIFF' || entry.name.endsWith('.wav')) found.push(path)
  }
  return found
}

test('audio reaches main in memory, short taps are dropped and microphone errors show', async () => {
  const kothon = await launchApp()
  try {
    const overlay = await overlayPage(kothon.app)
    const status = overlay.getByRole('status')
    await expect(status).toBeAttached()
    await waitForHotkey(kothon.app)
    const recordedBytes = () =>
      kothon.app.evaluate(() =>
        (
          globalThis as unknown as { kothonTest: { recordedBytes: () => number } }
        ).kothonTest.recordedBytes(),
      )
    const isShown = () =>
      kothon.app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .find((window) => window.webContents.getURL().endsWith('/overlay.html'))
          ?.isVisible(),
      )

    // A tap under 300 ms: hidden again, nothing kept.
    pressHotkey()
    await wait(60)
    pressHotkey()
    await expect.poll(isShown).toBe(false)
    expect(await dictationState(kothon.app)).toBe('idle')
    expect(await recordedBytes()).toBe(0)

    pressHotkey()
    await expect(overlay.locator('canvas')).toBeVisible()
    await wait(1000)
    pressHotkey()
    await expect(status).toHaveText('Error. No speech was heard.')
    // At least half a second of 16 kHz 16-bit audio.
    expect(await recordedBytes()).toBeGreaterThan(16_000)
    expect(await wavFiles(kothon.profile)).toEqual([])

    for (const [name, message] of [
      ['NotAllowedError', 'Microphone access is blocked'],
      ['NotFoundError', 'No microphone found'],
    ] as const) {
      await overlay.evaluate((errorName) => {
        navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', errorName))
      }, name)
      pressHotkey()
      await expect(status).toContainText(`Error. ${message}`)
      expect(await dictationState(kothon.app)).toBe('idle')
      await overlay.screenshot({ path: `test-results/overlay-${name}.png`, omitBackground: true })
      await wait(100)
    }
  } finally {
    await kothon.close()
  }
})
