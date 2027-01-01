// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { KeyStatus } from '@shared/secrets'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { stubBrowser } from './setup-dom'

stubBrowser()
const { App } = await import('@/app/App')

const ok = <T,>(data: T) => ({ ok: true as const, data })

async function open(status: KeyStatus) {
  window.kothon.getKeyStatus = vi.fn(async () => ok(status))
  window.kothon.setKey = vi.fn(async () =>
    ok({ saved: true as const, status: { hasKey: true, last4: 'wxyz' } }),
  )
  window.kothon.deleteKey = vi.fn(async () => ok({ hasKey: false }))
  window.kothon.testConnection = vi.fn(async () =>
    ok({ ok: false as const, reason: 'auth' as const }),
  )
  window.location.hash = '#/settings'
  await act(async () => void render(<App />))
  await act(async () => {
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'AI' }), { button: 0 })
  })
}
afterEach(cleanup)

const field = () => screen.getByLabelText<HTMLInputElement>('API key', { selector: 'input' })
const type = (value: string) => fireEvent.change(field(), { target: { value } })
const click = (name: string) =>
  act(async () => void fireEvent.click(screen.getByRole('button', { name })))

describe('API key settings', () => {
  it('saves the first key and forgets what was typed', async () => {
    await open({ hasKey: false })
    expect(screen.getByText('No key')).toBeTruthy()
    expect(field().type).toBe('password')

    type(' new-key-wxyz ')
    await click('Save key')

    expect(window.kothon.setKey).toHaveBeenCalledExactlyOnceWith('new-key-wxyz')
    expect(field().value).toBe('')
    expect(screen.queryByText('No key')).toBeNull()
    expect(screen.getByText('Saved key ends in wxyz')).toBeTruthy()
  })

  it('refuses a key that is too short', async () => {
    await open({ hasKey: false })

    type('abc')
    await click('Save key')

    expect(screen.getByRole('alert').textContent).toContain('Enter the full key')
    expect(window.kothon.setKey).not.toHaveBeenCalled()
  })

  it('says why a key was not saved', async () => {
    await open({ hasKey: true, last4: 'Zq7x' })
    window.kothon.setKey = vi.fn(async () =>
      ok({ saved: false as const, explanation: 'No encryption.' }),
    )

    type('new-key-wxyz')
    await click('Replace key')

    expect(screen.getByRole('alert').textContent).toBe('No encryption.')
    expect(screen.getByText('Saved key ends in Zq7x')).toBeTruthy()
  })

  it('never fills the field with the saved key', async () => {
    await open({ hasKey: true, last4: 'Zq7x' })

    expect(field().value).toBe('')
  })

  it('shows a test result with its error type, until the key changes', async () => {
    await open({ hasKey: true, last4: 'Zq7x' })

    await click('Test')
    expect(screen.getByText(/^Authentication error/)).toBeTruthy()
    await click('Delete key')

    expect(screen.queryByText(/^Authentication error/)).toBeNull()
    expect(screen.getByText('No key')).toBeTruthy()
  })
})
