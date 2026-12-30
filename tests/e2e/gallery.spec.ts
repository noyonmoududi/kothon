import { readdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { launchApp } from './electron-app'
import { mainPage } from './kothon-test'

const components = readdirSync('src/renderer/components/ui').map((file) => file.replace('.tsx', ''))

test('the gallery shows every component in light and dark, offline, within the CSP', async () => {
  const kothon = await launchApp()
  const { app } = kothon
  try {
    const page = await mainPage(app)
    await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible()

    const problems: string[] = []
    const remote: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text())
    })
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('request', (request) => {
      if (!/^(file|data):/.test(request.url())) remote.push(request.url())
    })
    await page.context().setOffline(true)
    await page.reload()
    await expect(page.getByRole('link', { name: 'Component gallery' })).toHaveCount(0)
    await page.evaluate(() => {
      location.hash = '#/dev/ui'
    })

    await expect(page.locator('[data-radix-scroll-area-viewport]')).toHaveCSS(
      'scrollbar-width',
      'none',
    )
    // BUG-007: locking the scroll must not change the content width.
    const contentWidth = () => page.evaluate(() => document.body.getBoundingClientRect().width)
    const scrolls = () =>
      page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)
    expect(await scrolls()).toBe(true)
    const widthBefore = await contentWidth()
    await page.getByRole('button', { name: 'Open dialog' }).click()
    await expect(page.locator('body')).toHaveCSS('overflow', 'hidden')
    expect(await contentWidth()).toBe(widthBefore)
    await page.keyboard.press('Escape')

    for (const theme of ['Light', 'Dark']) {
      await page.getByRole('button', { name: theme, exact: true }).click()
      await expect(page.locator('html')).toHaveClass(theme === 'Dark' ? /dark/ : /^(?!.*dark)/)
      for (const name of components) {
        await expect(page.locator(`[data-gallery="${name}"]`), name).toBeVisible()
      }

      for (const [trigger, role] of [
        ['Open dialog', 'dialog'],
        ['Open alert dialog', 'alertdialog'],
        ['Open sheet', 'dialog'],
        ['Open menu', 'menu'],
      ] as const) {
        await page.getByRole('button', { name: trigger }).click()
        await expect(page.getByRole(role)).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(page.getByRole(role)).toHaveCount(0)
      }
      await page.getByRole('combobox', { name: 'Language' }).click()
      await expect(page.getByRole('option', { name: 'Bangla' })).toBeVisible()
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Hover or focus' }).hover()
      await expect(page.getByRole('tooltip')).toBeVisible()
      await page.getByRole('button', { name: 'Show toast' }).click()
      await expect(page.getByText('Saved to notes').last()).toBeVisible()

      await page.screenshot({
        path: `test-results/gallery-${theme.toLowerCase()}.png`,
        fullPage: true,
      })
    }

    const fonts = await page.evaluate(async () => {
      await document.fonts.ready
      return [...document.fonts]
        .filter((font) => font.status === 'loaded')
        .map((font) => font.family)
    })
    expect(fonts.join()).toContain('Inter Variable')
    expect(remote).toEqual([])
    // Libraries try to inject <style> tags, which the strict CSP refuses (see globals.css).
    // Anything else, including a blocked script or font, fails the test.
    expect(problems.filter((text) => !/^Applying inline style violates/.test(text))).toEqual([])
  } finally {
    await kothon.close()
  }
})
