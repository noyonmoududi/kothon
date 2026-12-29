import { expect, test } from '@playwright/test'
import { launchApp } from './electron-app'

test('the renderer is locked down and talks to main only through the preload API', async () => {
  const kothon = await launchApp()
  const { app } = kothon
  try {
    const page = await app.firstWindow()
    await expect(page.getByRole('heading', { name: 'Kothon' })).toBeVisible()
    const url = page.url()

    const node = await page.evaluate(() =>
      ['require', 'process', 'module', 'Buffer', 'global', 'ipcRenderer'].filter(
        (name) => name in window,
      ),
    )
    expect(node).toEqual([])
    expect(await page.evaluate(() => Object.keys(window.kothon))).toEqual([
      'ping',
      'getSettings',
      'updateSettings',
    ])

    expect(await page.evaluate(() => window.kothon.ping({ message: 'hi' }))).toEqual({
      ok: true,
      data: { message: 'hi' },
    })
    expect(await page.evaluate(() => window.kothon.ping({ message: '' }))).toMatchObject({
      ok: false,
      error: { code: 'invalid_request' },
    })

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
    expect(app.windows()).toHaveLength(1)
  } finally {
    await kothon.close()
  }
})
