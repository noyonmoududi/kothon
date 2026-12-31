import { expect, test, type ElectronApplication } from '@playwright/test'
import type { MockBehavior } from '../../src/main/providers/mock'
import { launchApp } from './electron-app'
import { mainPage } from './kothon-test'

const answer = (app: ElectronApplication, behavior: MockBehavior) =>
  app.evaluate((_electron, next) => {
    ;(globalThis as unknown as { kothonTest: { answer: (b: unknown) => void } }).kothonTest.answer(
      next,
    )
  }, behavior)

// Every provider is the mock in an E2E build. The key is encrypted by the real Windows account.
test('a key is saved and tested, and the order survives a restart', async () => {
  const kothon = await launchApp()
  try {
    const page = await mainPage(kothon.app)
    const open = async (window: typeof page) => {
      await window.evaluate(() => {
        location.hash = '#/settings'
      })
      await window.getByRole('tab', { name: 'Providers and keys' }).click()
    }
    await open(page)
    const gemini = page.getByRole('listitem', { name: 'Gemini' })

    await gemini.getByRole('button', { name: 'Add key' }).click()
    await page.getByLabel('API key', { exact: true }).fill('made-up-e2e-key-7q2w')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(gemini.getByText('Saved key ends in 7q2w')).toBeVisible()

    await answer(kothon.app, { status: 401 })
    await gemini.getByRole('button', { name: 'Test' }).click()
    await expect(gemini.getByRole('status')).toContainText('Authentication error')
    await answer(kothon.app, { text: '' })
    await gemini.getByRole('button', { name: 'Test' }).click()
    await expect(gemini.getByRole('status')).toHaveText('The connection works.')

    const rows = page.getByRole('list', { name: 'Speech providers in priority order' })
    const order = () =>
      rows
        .getByRole('listitem')
        .evaluateAll((all) => all.map((row) => row.getAttribute('aria-label')))
    await page
      .getByRole('listitem', { name: 'OpenAI' })
      .dragTo(page.getByRole('listitem', { name: 'Gemini' }))
    await expect.poll(order).toEqual(['OpenAI', 'Gemini', 'Deepgram'])

    const restarted = await mainPage(await kothon.restart())
    await open(restarted)
    await expect(restarted.getByRole('listitem', { name: 'OpenAI' })).toBeVisible()
    await expect(restarted.getByText('Saved key ends in 7q2w')).toBeVisible()
    await expect
      .poll(() =>
        restarted
          .getByRole('list', { name: 'Speech providers in priority order' })
          .getByRole('listitem')
          .evaluateAll((all) => all.map((row) => row.getAttribute('aria-label'))),
      )
      .toEqual(['OpenAI', 'Gemini', 'Deepgram'])
  } finally {
    await kothon.close()
  }
})
