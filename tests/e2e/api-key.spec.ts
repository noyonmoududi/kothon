import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { MockBehavior } from '../../src/main/providers/mock'
import { launchApp } from './electron-app'
import { mainPage } from './kothon-test'

const answer = (app: ElectronApplication, behavior: MockBehavior) =>
  app.evaluate((_electron, next) => {
    ;(globalThis as unknown as { kothonTest: { answer: (b: unknown) => void } }).kothonTest.answer(
      next,
    )
  }, behavior)

async function openKeySettings(page: Page) {
  await page.evaluate(() => {
    location.hash = '#/settings'
  })
  await page.getByRole('tab', { name: 'AI' }).click()
}

// Gemini is the mock in an E2E build. The key is encrypted by the real Windows account.
test('a key is saved, tested, kept over a restart and deleted', async () => {
  const kothon = await launchApp()
  try {
    const page = await mainPage(kothon.app)
    await openKeySettings(page)
    await expect(page.getByText('No key')).toBeVisible()

    await page.locator('input#key').fill('made-up-e2e-key-7q2w')
    await page.getByRole('button', { name: 'Save key' }).click()
    await expect(page.getByText('Saved key ends in 7q2w')).toBeVisible()

    await answer(kothon.app, { status: 401 })
    await page.getByRole('button', { name: 'Test', exact: true }).click()
    await expect(page.getByText('Authentication error')).toBeVisible()
    await answer(kothon.app, { text: '' })
    await page.getByRole('button', { name: 'Test', exact: true }).click()
    await expect(page.getByText('The connection works.')).toBeVisible()
    await page.screenshot({ path: 'test-results/api-key.png' })

    const restarted = await mainPage(await kothon.restart())
    await openKeySettings(restarted)
    await expect(restarted.getByText('Saved key ends in 7q2w')).toBeVisible()
    await restarted.getByRole('button', { name: 'Delete key' }).click()
    await expect(restarted.getByText('No key')).toBeVisible()
  } finally {
    await kothon.close()
  }
})
