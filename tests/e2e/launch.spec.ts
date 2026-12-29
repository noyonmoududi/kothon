import { _electron as electron, expect, test } from '@playwright/test'

test('app launches with the Kothon title and renders', async () => {
  const app = await electron.launch({ args: ['.'] })
  try {
    const page = await app.firstWindow()
    await expect(page).toHaveTitle('Kothon')
    await expect(page.getByRole('heading', { name: 'Kothon' })).toBeVisible()
  } finally {
    await app.close()
  }
})
