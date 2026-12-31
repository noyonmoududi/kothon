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

// BUG-036: with real keys, the recorded combination is still down when recording ends and Windows
// repeats it. That must start nothing, and the key must work once it has been let go.
test('keys still held after recording start no dictation', async () => {
  const kothon = await launchApp()
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
  const held = new Set<number>()
  const down = (key: number) => {
    held.add(key)
    uIOhook.keyToggle(key, 'down')
  }
  const letGo = () => {
    for (const key of [...held].reverse()) uIOhook.keyToggle(key, 'up')
    held.clear()
  }
  try {
    const page = await mainPage(kothon.app)
    await waitForHotkey(kothon.app)
    await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('tab', { name: 'Dictation' }).click()
    const recorder = page.getByRole('button', { name: /^Dictation hotkey/ })
    const registered = (accelerator: string) =>
      kothon.app.evaluate(
        ({ globalShortcut }, key) => globalShortcut.isRegistered(key),
        accelerator,
      )

    for (const mode of ['toggle', 'hold', 'both'] as const) {
      await page.evaluate((recordingMode) => window.kothon.updateSettings({ recordingMode }), mode)
      // The current key first, then a new one, then back again.
      const steps = [
        [UiohookKey.F9, 'F9'],
        [UiohookKey.F8, 'F8'],
        [UiohookKey.F9, 'F9'],
      ] as const
      let current = 'F9'
      for (const [key, name] of steps) {
        await recorder.click()
        await expect.poll(() => registered(`Control+${current}`)).toBe(false)
        down(UiohookKey.Ctrl)
        down(key)
        await expect(recorder).toHaveText(`Ctrl+${name}`)
        for (let repeat = 0; repeat < 5; repeat++) {
          await wait(60)
          uIOhook.keyToggle(key, 'down')
        }
        await wait(200)
        expect(await dictationState(kothon.app), `${mode} ${name}`).toBe('idle')
        letGo()
        await expect.poll(() => registered(`Control+${name}`)).toBe(true)
        current = name
      }

      // The key works again, also after the hook was stopped and started several times.
      down(UiohookKey.Ctrl)
      down(UiohookKey.F9)
      await expect.poll(() => dictationState(kothon.app)).toBe('listening')
      await wait(600)
      letGo()
      if (mode === 'toggle') {
        await wait(100)
        down(UiohookKey.Ctrl)
        down(UiohookKey.F9)
        await wait(60)
        letGo()
      }
      await expect.poll(() => dictationState(kothon.app)).toBe('idle')
    }
  } finally {
    letGo()
    await kothon.close()
  }
})

// BUG-043: the recorder takes the hotkey away while it is held, so its release is never seen.
test('selecting the hotkey recorder while the key is held ends a hold recording', async () => {
  const kothon = await launchApp()
  const down = () => {
    uIOhook.keyToggle(UiohookKey.Ctrl, 'down')
    uIOhook.keyToggle(UiohookKey.F9, 'down')
  }
  const letGo = () => {
    uIOhook.keyToggle(UiohookKey.F9, 'up')
    uIOhook.keyToggle(UiohookKey.Ctrl, 'up')
  }
  const state = () => dictationState(kothon.app)
  try {
    const page = await mainPage(kothon.app)
    await waitForHotkey(kothon.app)
    await page.evaluate(() => window.kothon.updateSettings({ recordingMode: 'hold' }))
    await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('tab', { name: 'Dictation' }).click()
    const recorder = page.getByRole('button', { name: /^Dictation hotkey/ })

    down()
    await expect.poll(state).toBe('listening')
    await page.waitForTimeout(600)
    await recorder.click()
    await expect.poll(state).toBe('idle')

    letGo()
    await recorder.press('Escape')
    await expect
      .poll(() =>
        kothon.app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered('Control+F9')),
      )
      .toBe(true)
    down()
    await expect.poll(state).toBe('listening')
    letGo()
    await expect.poll(state).toBe('idle')
  } finally {
    letGo()
    await kothon.close()
  }
})
