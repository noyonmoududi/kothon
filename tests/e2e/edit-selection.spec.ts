import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { uIOhook, UiohookKey } from 'uiohook-napi'
import { launchApp } from './electron-app'
import { dictationState, mainPage, waitForHotkey } from './kothon-test'

// Real OS key events and the real clipboard. Kothon's own window is the app being edited.
const KEYS = [UiohookKey.Ctrl, UiohookKey.F9]
const keyUp = () => [...KEYS].reverse().forEach((key) => uIOhook.keyToggle(key, 'up'))
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function pressHotkey() {
  for (const key of KEYS) uIOhook.keyToggle(key, 'down')
  await wait(60)
  keyUp()
  await wait(100)
}

test.afterEach(keyUp)

const isPopup = (page: Page) => page.url().endsWith('/edit.html')

async function openPopup(app: ElectronApplication): Promise<Page> {
  const opened = app.waitForEvent('window', { predicate: isPopup, timeout: 10_000 })
  await pressHotkey()
  const popup = await opened
  await expect(popup.getByRole('button', { name: 'Cancel' })).toBeVisible()
  return popup
}

const answer = (app: ElectronApplication, text: string, heard = '') =>
  app.evaluate(
    (_electron, [ai, speech]) => {
      const { kothonTest } = globalThis as unknown as {
        kothonTest: { aiAnswer: (t: string) => void; answer: (b: { text: string }) => void }
      }
      kothonTest.aiAnswer(ai!)
      kothonTest.answer({ text: speech! })
    },
    [text, heard],
  )

/** A text field in the main window with `old words` selected out of a longer text. */
async function selectText(app: ElectronApplication, page: Page, selected = true) {
  await waitForHotkey(app)
  await app.evaluate(({ BrowserWindow }) => {
    const main = BrowserWindow.getAllWindows().find((each) => each.isFocusable())!
    main.show()
    main.focus()
  })
  await page.evaluate((select) => {
    const field = document.createElement('textarea')
    field.id = 'edit-target'
    field.value = 'before old words after'
    document.body.append(field)
    field.focus()
    field.setSelectionRange(7, select ? 16 : 7)
  }, selected)
  await expect
    .poll(() => page.evaluate(() => document.hasFocus() && document.activeElement?.id))
    .toBe('edit-target')
}

test('selected text is replaced only after confirming, and the clipboard comes back', async () => {
  const kothon = await launchApp()
  const readClipboard = () => kothon.app.evaluate(({ clipboard }) => clipboard.readText())
  const before = await readClipboard()
  try {
    const page = await mainPage(kothon.app)
    const field = page.locator('#edit-target')
    await kothon.app.evaluate(({ clipboard }) => clipboard.writeText('old clipboard'))
    await answer(kothon.app, 'নতুন words 👍🏽')
    await selectText(kothon.app, page)

    const popup = await openPopup(kothon.app)
    await expect(popup.getByRole('region', { name: 'Selected text' })).toContainText('old words')
    await expect(popup.getByRole('textbox')).toBeFocused()
    // The popup has the real keyboard, not only the page's own focus.
    await expect.poll(() => popup.evaluate(() => document.hasFocus())).toBe(true)
    expect(await readClipboard()).toBe('old clipboard')

    expect(await dictationState(kothon.app)).toBe('idle')
    await popup.screenshot({ path: 'test-results/edit-popup-start.png' })

    await popup.keyboard.type('translate it')
    await popup.keyboard.press('Enter')
    await expect(popup.getByRole('region', { name: 'New text' })).toContainText('নতুন words 👍🏽')
    await expect(field).toHaveValue('before old words after')
    await wait(300) // The buttons fade in.
    await popup.screenshot({ path: 'test-results/edit-popup.png' })

    const closed = popup.waitForEvent('close')
    await popup.keyboard.press('Enter').catch(() => {}) // The popup can close under the key.
    await closed
    await expect(field).toHaveValue('before নতুন words 👍🏽 after')
    await expect.poll(readClipboard).toBe('old clipboard')
  } finally {
    await kothon.app.evaluate(({ clipboard }, value) => clipboard.writeText(value), before)
    await kothon.close()
  }
})

test('a spoken prompt runs, and Esc leaves the text as it was', async () => {
  const kothon = await launchApp()
  try {
    const page = await mainPage(kothon.app)
    await answer(kothon.app, 'new words', 'make it new')
    await selectText(kothon.app, page)
    const popup = await openPopup(kothon.app)

    await pressHotkey()
    await expect(popup.getByRole('button', { name: 'Stop listening' })).toBeVisible()
    await wait(1000)
    expect(await dictationState(kothon.app)).toBe('idle')
    await pressHotkey()
    await expect(popup.getByRole('textbox')).toHaveValue('make it new')
    await expect(popup.getByRole('region', { name: 'New text' })).toContainText('new words')

    const closed = popup.waitForEvent('close')
    await popup.keyboard.press('Escape').catch(() => {})
    await closed
    await expect(page.locator('#edit-target')).toHaveValue('before old words after')
  } finally {
    await kothon.close()
  }
})

test('a ready-made prompt runs with one click', async () => {
  const kothon = await launchApp()
  try {
    const page = await mainPage(kothon.app)
    await answer(kothon.app, 'better words')
    await selectText(kothon.app, page)
    const popup = await openPopup(kothon.app)
    await popup.getByRole('button', { name: 'Fix grammar' }).click()
    await expect(popup.getByRole('region', { name: 'New text' })).toContainText('better words')
    await popup.getByRole('button', { name: 'Replace' }).click()
    await expect(page.locator('#edit-target')).toHaveValue('before better words after')
  } finally {
    await kothon.close()
  }
})

test('with nothing selected the same hotkey dictates as before', async () => {
  const kothon = await launchApp()
  try {
    const page = await mainPage(kothon.app)
    await answer(kothon.app, '', 'spoken text')
    await selectText(kothon.app, page, false)
    await pressHotkey()
    await expect.poll(() => dictationState(kothon.app)).toBe('listening')
    await wait(800)
    await pressHotkey()
    await expect(page.locator('#edit-target')).toHaveValue(/before .*spoken text.*old words after/i)
    expect(kothon.app.windows().some(isPopup)).toBe(false)
  } finally {
    await kothon.close()
  }
})

test('holding the hotkey opens the popup on a selection, and dictates without one', async () => {
  const kothon = await launchApp()
  try {
    const page = await mainPage(kothon.app)
    await selectText(kothon.app, page)
    await page.evaluate(() => window.kothon.updateSettings({ recordingMode: 'hold' }))
    const popup = await openPopup(kothon.app)
    const closed = popup.waitForEvent('close')
    await popup.keyboard.press('Escape').catch(() => {})
    await closed

    await page.locator('#edit-target').evaluate((field: HTMLTextAreaElement) => {
      field.focus()
      field.setSelectionRange(0, 0)
    })
    await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(true)
    for (const key of KEYS) uIOhook.keyToggle(key, 'down')
    await expect.poll(() => dictationState(kothon.app)).toBe('listening')
    await wait(700)
    expect(await dictationState(kothon.app)).toBe('listening')
    keyUp()
    await expect.poll(() => dictationState(kothon.app)).toBe('idle')
  } finally {
    await kothon.close()
  }
})
