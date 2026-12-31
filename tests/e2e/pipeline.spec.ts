import { expect, test, type ElectronApplication } from '@playwright/test'
import { uIOhook, UiohookKey } from 'uiohook-napi'
import type { MockBehavior } from '../../src/main/providers/mock'
import { launchApp } from './electron-app'
import { dictationState, mainPage, overlayPage, waitForHotkey } from './kothon-test'

const pressHotkey = () => uIOhook.keyTap(UiohookKey.F9, [UiohookKey.Ctrl])

const answer = (app: ElectronApplication, behavior: MockBehavior) =>
  app.evaluate((_electron, next) => {
    ;(globalThis as unknown as { kothonTest: { answer: (b: unknown) => void } }).kothonTest.answer(
      next,
    )
  }, behavior)

// The whole flow with the mock provider: fake microphone, real overlay, clipboard and SendInput.
// Text is only pasted into Kothon's own window, which is in front when each recording starts.
test('the hotkey puts the transcript at the cursor, with Retry and Cancel', async () => {
  const kothon = await launchApp()
  const before = await kothon.app.evaluate(({ clipboard }) => clipboard.readText())
  let restored = false
  const restoreClipboard = async () => {
    if (restored) return
    await kothon.app.evaluate(({ clipboard }, value) => clipboard.writeText(value), before)
    restored = true
  }
  try {
    const page = await mainPage(kothon.app)
    const overlay = await overlayPage(kothon.app)
    await waitForHotkey(kothon.app)
    await page.evaluate(() => {
      const field = document.createElement('textarea')
      field.id = 'insert-target'
      document.body.append(field)
    })
    const field = page.locator('#insert-target')

    const record = async () => {
      // Electron's own focus() does not always win the keyboard from another program.
      await expect
        .poll(() =>
          kothon.app.evaluate(({ BrowserWindow }) => {
            const main = BrowserWindow.getAllWindows().find((each) => each.isFocusable())!
            main.show()
            main.focus()
            const handle = main.getNativeWindowHandle().readBigUInt64LE().toString()
            return (
              globalThis as unknown as { kothonTest: { focus: (w: string) => boolean } }
            ).kothonTest.focus(handle)
          }),
        )
        .toBe(true)
      await field.focus()
      await page.waitForTimeout(500)
      pressHotkey()
      await expect.poll(() => dictationState(kothon.app)).toBe('listening')
      await page.waitForTimeout(800)
      pressHotkey()
    }

    await answer(kothon.app, { text: 'hello from the mock provider' })
    await record()
    await expect(field).toHaveValue('Hello from the mock provider.')

    await field.fill('')
    await answer(kothon.app, { status: 500 })
    await record()
    const retry = overlay.getByRole('button', { name: 'Retry' })
    await expect(retry).toBeVisible()
    await expect(field).toHaveValue('')
    await answer(kothon.app, { text: 'second time lucky' })
    await retry.click()
    await expect(field).toHaveValue('Second time lucky.')

    const history = () =>
      page.evaluate(async () => {
        const result = await window.kothon.listHistory({ query: '', limit: 10 })
        return result.ok ? result.data.items.map((item) => item.text) : []
      })
    // Saved once the paste has finished.
    await expect.poll(history).toEqual(['Second time lucky.', 'Hello from the mock provider.'])

    // P04-F05: the output chosen in Settings counts from the next dictation.
    await page.evaluate(() => {
      location.hash = '#/settings'
    })
    await page.getByRole('tab', { name: 'Dictation' }).click()
    await page.getByRole('combobox', { name: 'Where the text goes' }).click()
    await page.getByRole('option', { name: 'Copy to the clipboard' }).click()
    await field.fill('')
    await answer(kothon.app, { text: 'only on the clipboard' })
    await record()
    await expect
      .poll(() => kothon.app.evaluate(({ clipboard }) => clipboard.readText()))
      .toBe('Only on the clipboard.')
    await expect(field).toHaveValue('')
    await page.evaluate(() => window.kothon.updateSettings({ outputMode: 'paste' }))

    // P05-F01: E2E builds have no AI, so an AI mode inserts the raw text and says so.
    await page.evaluate(() => window.kothon.updateSettings({ mode: 'professional' }))
    await answer(kothon.app, { text: 'the raw words' })
    await record()
    await expect(field).toHaveValue('The raw words.')
    await expect(overlay.getByText('Professional')).toBeVisible()
    await expect(overlay.getByText(/AI processing failed/).last()).toBeVisible()
    await field.fill('')

    await answer(kothon.app, 'hang')
    await record()
    await overlay.getByRole('button', { name: 'Cancel' }).click()
    await expect.poll(() => dictationState(kothon.app)).toBe('idle')
    await page.waitForTimeout(500)
    await expect(field).toHaveValue('')

    // Before the restart, as `kothon.app` is the app that is about to close.
    await restoreClipboard()
    const restarted = await mainPage(await kothon.restart())
    await expect(restarted.getByText('The raw words.')).toBeVisible()
    await restarted.evaluate(() => {
      location.hash = '#/library'
    })
    await expect(restarted.getByText('Hello from the mock provider.')).toBeVisible()
    await restarted.getByRole('button', { name: 'Clear all' }).click()
    await restarted.getByRole('button', { name: 'Delete all' }).click()
    await expect(restarted.getByText('Your library is empty')).toBeVisible()
  } finally {
    await restoreClipboard()
    await kothon.close()
  }
})
