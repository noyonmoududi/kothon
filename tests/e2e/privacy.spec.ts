import { expect, test } from '@playwright/test'
import { uIOhook, UiohookKey } from 'uiohook-napi'
import { launchApp } from './electron-app'
import { dictationState, mainPage, overlayPage, waitForHotkey } from './kothon-test'

const pressHotkey = () => uIOhook.keyTap(UiohookKey.F9, [UiohookKey.Ctrl])

test('history off and overlay off are honored, and clear all data starts over', async () => {
  test.setTimeout(60_000)
  const kothon = await launchApp()
  try {
    const page = await mainPage(kothon.app)
    const overlay = await overlayPage(kothon.app)
    await expect(overlay.getByRole('status')).toBeAttached()
    await waitForHotkey(kothon.app)
    await kothon.app.evaluate(() => {
      const hooks = globalThis as { kothonTest?: { answer: (answer: { text: string }) => void } }
      hooks.kothonTest?.answer({ text: 'hello' })
    })
    const overlayVisible = () =>
      kothon.app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows().some(
          (window) => window.webContents.getURL().endsWith('/overlay.html') && window.isVisible(),
        ),
      )
    const saved = () =>
      page.evaluate(async () => {
        const result = await window.kothon.listHistory({ query: '', limit: 10 })
        return result.ok ? result.data.total : -1
      })
    async function dictate(): Promise<void> {
      pressHotkey()
      await expect.poll(() => dictationState(kothon.app)).toBe('listening')
      await overlay.waitForTimeout(600)
      pressHotkey()
      await expect.poll(() => dictationState(kothon.app)).toBe('idle')
    }
    const update = (patch: object) =>
      page.evaluate((next) => window.kothon.updateSettings(next), patch)

    await update({ outputMode: 'clipboard' })
    await dictate()
    await expect.poll(saved).toBe(1)

    await update({ historyEnabled: false, showOverlay: false })
    // The overlay of the dictation before goes away by itself.
    await expect.poll(overlayVisible).toBe(false)
    await dictate()
    expect(await saved()).toBe(1)
    expect(await overlayVisible()).toBe(false)

    await page.evaluate(() => {
      location.hash = '#/settings'
    })
    await page.getByRole('tab', { name: 'Privacy' }).click()
    await page.getByRole('button', { name: 'Clear all data' }).click()
    await page.getByLabel('Type DELETE to confirm').fill('DELETE')
    await page.getByRole('button', { name: 'Delete everything' }).click()

    await expect(page.getByText('All data was cleared.')).toBeVisible()
    await expect(page.getByRole('switch', { name: 'Save dictation history' })).toBeChecked()
    await expect.poll(saved).toBe(0)
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const result = await window.kothon.getSettings()
          return result.ok && result.data
        }),
      )
      .toMatchObject({ historyEnabled: true, showOverlay: true, outputMode: 'paste' })
  } finally {
    await kothon.close()
  }
})
