import { expect, test } from '@playwright/test'
import { launchApp } from './electron-app'
import { mainPage } from './kothon-test'

test('app launches with the Kothon title and renders', async () => {
  const kothon = await launchApp()
  const { app } = kothon
  try {
    const page = await mainPage(app)
    await expect(page).toHaveTitle('Kothon')
    await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible()
  } finally {
    await kothon.close()
  }
})
