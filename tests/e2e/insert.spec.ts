import { expect, test } from '@playwright/test'
import { launchApp } from './electron-app'
import { mainPage } from './kothon-test'

const TEXT = 'আমি বাংলায় লিখি। ক্ষ জ্ঞ\nThumbs up 👍🏽 👨‍👩‍👧'

// Real clipboard and real SendInput. Keys are only sent once Kothon's own window is in front.
test('Bangla and emoji are pasted unchanged and the old clipboard comes back', async () => {
  const kothon = await launchApp()
  // A second process to take the foreground, so that Kothon has to win it back.
  const other = await launchApp()
  const readClipboard = () => kothon.app.evaluate(({ clipboard }) => clipboard.readText())
  try {
    const page = await mainPage(kothon.app)
    await mainPage(other.app)
    const before = await readClipboard()
    // Text with formatting, then a picture, then a copied file.
    await kothon.app.evaluate(async ({ clipboard, ClipboardItem, nativeImage }) => {
      const png = nativeImage.createFromBitmap(Buffer.alloc(16, 255), { width: 2, height: 2 })
      await clipboard.write([
        new ClipboardItem({
          'text/plain': 'old clipboard',
          'text/html': '<b>old clipboard</b>',
          'image/png': new Blob([new Uint8Array(png.toPNG())], { type: 'image/png' }),
        }),
      ])
    })
    const formats = () =>
      kothon.app.evaluate(async ({ clipboard }) => {
        const found: Record<string, number> = {}
        for (const item of await clipboard.read()) {
          for (const type of item.types) {
            found[type] = ((await item.getType(type)) as Blob).size
          }
        }
        return found
      })
    const old = await formats()
    expect(Object.keys(old)).toEqual(
      expect.arrayContaining(['text/plain', 'text/html', 'image/png']),
    )
    await page.evaluate(() => {
      const field = document.createElement('textarea')
      field.id = 'insert-target'
      document.body.append(field)
      field.focus()
    })
    const window = await kothon.app.evaluate(({ BrowserWindow }) => {
      const main = BrowserWindow.getAllWindows().find((each) => each.isFocusable())!
      main.show()
      main.focus()
      return main.getNativeWindowHandle().readBigUInt64LE().toString()
    })

    await other.app.evaluate(({ BrowserWindow }) => {
      const cover = BrowserWindow.getAllWindows().find((each) => each.isFocusable())!
      cover.show()
      cover.focus()
    })

    await expect
      .poll(() =>
        other.app.evaluate(({ BrowserWindow }) => BrowserWindow.getFocusedWindow() !== null),
      )
      .toBe(true)

    const result = await kothon.app.evaluate(
      (_electron, [text, handle]) =>
        (
          globalThis as unknown as {
            kothonTest: { insert: (t: string, m: string, w: string) => Promise<unknown> }
          }
        ).kothonTest.insert(text!, 'paste', handle!),
      [TEXT, window],
    )

    expect(result).toEqual({ ok: true, method: 'pasted' })
    await expect(page.locator('#insert-target')).toHaveValue(TEXT)
    expect(await formats()).toEqual(old)
    expect(await readClipboard()).toBe('old clipboard')
    await kothon.app.evaluate(({ clipboard }, value) => clipboard.writeText(value), before)
  } finally {
    await other.close()
    await kothon.close()
  }
})
