import { expect, test } from '@playwright/test'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { uIOhook, UiohookKey } from 'uiohook-napi'
import { DEBUG_LOG_ARG } from '../../src/shared/constants'
import { launchApp } from './electron-app'
import { dictationState, mainPage, overlayPage, waitForHotkey } from './kothon-test'

const pressHotkey = () => uIOhook.keyTap(UiohookKey.F9, [UiohookKey.Ctrl])

test('audio is captured when the overlay is off and has never been shown', async () => {
  const kothon = await launchApp()
  try {
    const page = await mainPage(kothon.app)
    const overlay = await overlayPage(kothon.app)
    await expect(overlay.getByRole('status')).toBeAttached()
    await waitForHotkey(kothon.app)
    await page.evaluate(() =>
      window.kothon.updateSettings({ showOverlay: false, outputMode: 'clipboard' }),
    )
    await kothon.app.evaluate(({ BrowserWindow }) => {
      const hooks = globalThis as {
        kothonTest?: { answer: (answer: { text: string }) => void }
        overlayShows?: number
      }
      hooks.kothonTest?.answer({ text: 'hello' })
      hooks.overlayShows = 0
      for (const window of BrowserWindow.getAllWindows()) {
        if (!window.webContents.getURL().endsWith('/overlay.html')) continue
        window.on('show', () => (hooks.overlayShows! += 1))
      }
    })

    pressHotkey()
    await expect.poll(() => dictationState(kothon.app)).toBe('listening')
    await overlay.waitForTimeout(1000)
    pressHotkey()
    await expect.poll(() => dictationState(kothon.app)).toBe('idle')

    // A second of 16 kHz 16-bit audio is 32,000 bytes. Allow for the microphone to open.
    const bytes = await kothon.app.evaluate(() =>
      (globalThis as { kothonTest?: { recordedBytes: () => number } }).kothonTest!.recordedBytes(),
    )
    expect(bytes).toBeGreaterThan(16_000)
    const saved = await page.evaluate(async () => {
      const result = await window.kothon.listHistory({ query: '', limit: 10 })
      return result.ok ? result.data.total : -1
    })
    expect(saved).toBe(1)
    expect(
      await kothon.app.evaluate(() => (globalThis as { overlayShows?: number }).overlayShows),
    ).toBe(0)
  } finally {
    await kothon.close()
  }
})

// The phase manual check "inspect the database file", with the real Windows encryption.
test('a saved key is in no file of the profile as plain text', async () => {
  const key = 'made-up-key-at-rest-9x8c7v'
  const kothon = await launchApp(DEBUG_LOG_ARG)
  try {
    const page = await mainPage(kothon.app)
    const result = await page.evaluate((value) => window.kothon.setKey('gemini', value), key)
    expect(result).toMatchObject({ ok: true, data: { saved: true } })

    // A restart writes everything out.
    const restarted = await mainPage(await kothon.restart())
    const status = await restarted.evaluate(() => window.kothon.getKeyStatus('gemini'))
    expect(status).toMatchObject({ ok: true, data: { hasKey: true, last4: '8c7v' } })

    const names = (await readdir(kothon.profile)).filter((name) => name.startsWith('kothon.db'))
    const logs = (await readdir(join(kothon.profile, 'logs')).catch(() => [])).map((name) =>
      join('logs', name),
    )
    expect(names).toContain('kothon.db')
    for (const name of [...names, ...logs]) {
      const bytes = await readFile(join(kothon.profile, name))
      expect(bytes.includes(key), name).toBe(false)
      expect(bytes.includes(Buffer.from(key, 'utf16le')), name).toBe(false)
    }
  } finally {
    await kothon.close()
  }
})
