import { expect, test } from '@playwright/test'
import { launchApp } from './electron-app'
import { mainPage } from './kothon-test'

test('the renderer is locked down and talks to main only through the preload API', async () => {
  const kothon = await launchApp()
  const { app } = kothon
  try {
    const page = await mainPage(app)
    await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible()
    const url = page.url()

    const node = await page.evaluate(() =>
      ['require', 'process', 'module', 'Buffer', 'global', 'ipcRenderer'].filter(
        (name) => name in window,
      ),
    )
    expect(node).toEqual([])
    expect(await page.evaluate(() => Object.keys(window.kothon))).toEqual([
      'completeRecording',
      'failRecording',
      'overlayAction',
      'onOverlayState',
      'onRecorderCommand',
      'editAction',
      'onEditView',
      'listHistory',
      'copyDictation',
      'deleteDictation',
      'clearHistory',
      'onHistoryChanged',
      'clearAllData',
      'ping',
      'getSettings',
      'updateSettings',
      'setHotkey',
      'setModeHotkey',
      'onSettingsChanged',
      'captureHotkey',
      'getKeyStatus',
      'setKey',
      'deleteKey',
      'listProviders',
      'addProvider',
      'removeProvider',
      'enableProvider',
      'reorderProviders',
      'setProviderModel',
      'testProvider',
    ])

    expect(await page.evaluate(() => window.kothon.ping({ message: 'hi' }))).toEqual({
      ok: true,
      data: { message: 'hi' },
    })
    expect(await page.evaluate(() => window.kothon.ping({ message: '' }))).toMatchObject({
      ok: false,
      error: { code: 'invalid_request' },
    })

    // Audio is accepted from the overlay only.
    expect(
      await page.evaluate(() =>
        window.kothon.completeRecording({ id: 1, audio: new ArrayBuffer(44) }),
      ),
    ).toMatchObject({ ok: false, error: { code: 'forbidden' } })

    const inlineRan = await page.evaluate(() => {
      const script = document.createElement('script')
      script.textContent = 'document.body.dataset.inline = "ran"'
      document.body.append(script)
      return document.body.dataset['inline'] === 'ran'
    })
    expect(inlineRan).toBe(false)

    expect(await page.evaluate(() => window.open('https://example.invalid') === null)).toBe(true)
    await page.evaluate(() => {
      window.location.href = 'https://example.invalid/'
    })
    await page.waitForTimeout(500)
    expect(page.url()).toBe(url)
    // The main window and the overlay.
    expect(app.windows()).toHaveLength(2)
  } finally {
    await kothon.close()
  }
})
