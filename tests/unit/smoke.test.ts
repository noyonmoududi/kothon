import { APP_NAME } from '@shared/constants'
import { expect, test } from 'vitest'

test('shared alias resolves and the app is named', () => {
  expect(APP_NAME).toBe('Kothon')
})
