import { expect, test } from '@playwright/test'
import { launchApp } from './electron-app'

test('app launches with the Kothon title and renders', async () => {
  const kothon = await launchApp()
  const { app } = kothon
  try {
    const page = await app.firstWindow()
    await expect(page).toHaveTitle('Kothon')
    await expect(page.getByRole('heading', { name: 'Kothon' })).toBeVisible()
  } finally {
    await kothon.close()
  }
})
