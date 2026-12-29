import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { PAGES } from '../../src/shared/pages'
import { launchApp } from './electron-app'
import { mainPage } from './kothon-test'

const html = (page: Page) => page.locator('html')

async function chooseTheme(page: Page, name: string) {
  await page.getByRole('combobox', { name: 'Theme' }).click()
  await page.getByRole('option', { name }).click()
}

test('every page opens in light and dark, and the theme and window size persist', async () => {
  const kothon = await launchApp()
  try {
    const page = await mainPage(kothon.app)
    const nav = page.getByRole('navigation', { name: 'Pages' })
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    expect(existsSync(join(kothon.profile, 'kothon.db'))).toBe(true)

    for (const theme of ['Light', 'Dark']) {
      await nav.getByRole('button', { name: 'Settings' }).click()
      await chooseTheme(page, theme)
      await expect(html(page)).toHaveClass(theme === 'Dark' ? /dark/ : /^(?!.*dark)/)
      for (const { title } of PAGES) {
        await nav.getByRole('button', { name: title }).click()
        await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
        await expect(page.getByRole('alert')).toHaveCount(0)
      }
      await page.screenshot({ path: `test-results/shell-${theme.toLowerCase()}.png` })
    }
    expect(errors).toEqual([])

    await kothon.app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()
        .find((window) => window.isVisible())
        ?.setBounds({ x: 60, y: 60, width: 900, height: 620 }),
    )
    const restarted = await kothon.restart()
    const again = await mainPage(restarted)

    await expect(html(again)).toHaveClass(/dark/)
    expect(
      await restarted.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .find((window) => window.isVisible())
          ?.getSize(),
      ),
    ).toEqual([900, 620])

    // "System" hands the choice back to the OS, whatever it currently is.
    await again.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
    await chooseTheme(again, 'System')
    expect(await restarted.evaluate(({ nativeTheme }) => nativeTheme.themeSource)).toBe('system')
  } finally {
    await kothon.close()
  }
})
