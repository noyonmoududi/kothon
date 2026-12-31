// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { ProviderView } from '@shared/providers'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubBrowser } from './setup-dom'

stubBrowser()
const { App } = await import('@/app/App')

const provider = (id: 'gemini' | 'openai', name: string): ProviderView => ({
  id,
  kind: id,
  name,
  enabled: true,
  languages: ['en'],
  model: 'test-model',
  hasKey: true,
  last4: 'Zq7x',
  devKey: false,
})

let stored: ProviderView[]
const ok = <T,>(data: T) => ({ ok: true as const, data })

beforeEach(async () => {
  stored = [provider('gemini', 'Gemini'), provider('openai', 'OpenAI')]
  window.kothon.listProviders = vi.fn(async () => ok(stored))
  window.kothon.reorderProviders = vi.fn(async (order: string[]) => {
    stored = order.map((id) => stored.find((each) => each.id === id)!)
    return ok(stored)
  })
  window.kothon.addProvider = vi.fn(async () => ok({ saved: true as const, providers: stored }))
  window.kothon.setKey = vi.fn(async () =>
    ok({ saved: true as const, status: { hasKey: true, last4: 'wxyz' } }),
  )
  window.kothon.testProvider = vi.fn(async () =>
    ok({ ok: false as const, reason: 'auth' as const }),
  )
  window.location.hash = '#/settings'
  await act(async () => void render(<App />))
  await act(async () => {
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Providers and keys' }), { button: 0 })
  })
})
afterEach(cleanup)

const rows = () => screen.getAllByRole('listitem').filter((row) => row.getAttribute('aria-label'))
const names = () => rows().map((row) => row.getAttribute('aria-label'))
const click = (name: string | RegExp, within_: HTMLElement = document.body) =>
  act(async () => void fireEvent.click(within(within_).getByRole('button', { name })))
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label)
const type = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })

describe('provider order', () => {
  it('changes by dragging a row onto another', async () => {
    const [first, second] = rows()

    fireEvent.dragStart(second!)
    fireEvent.dragOver(first!)
    await act(async () => void fireEvent.drop(first!))

    expect(window.kothon.reorderProviders).toHaveBeenCalledExactlyOnceWith(['openai', 'gemini'])
    expect(names()).toEqual(['OpenAI', 'Gemini'])
  })

  it('changes with the move buttons, which stop at the ends', async () => {
    expect(screen.getByRole('button', { name: 'Move Gemini up' })).toHaveProperty('disabled', true)

    await click('Move Gemini down')

    expect(names()).toEqual(['OpenAI', 'Gemini'])
  })
})

describe('keys', () => {
  it('shows a test result with its error type', async () => {
    await click('Test', rows()[0])

    expect(within(rows()[0]!).getByRole('status').textContent).toContain('Authentication error')
  })

  it('never fills a key field with a saved key, and clears it after saving', async () => {
    await click('Replace key', rows()[0])

    expect(field('API key').value).toBe('')
    expect(field('API key').type).toBe('password')
    type('API key', 'new-key-wxyz')
    await click('Save')

    expect(window.kothon.setKey).toHaveBeenCalledExactlyOnceWith('gemini', 'new-key-wxyz')
    expect(screen.queryByRole('dialog')).toBeNull()
    await click('Replace key', rows()[0])
    expect(field('API key').value).toBe('')
  })
})

describe('add provider dialog', () => {
  it('adds a custom endpoint and forgets what was typed', async () => {
    // Deepgram is the only built-in one left, so choose it away for the custom type.
    await click('Add provider')
    fireEvent.click(screen.getByRole('combobox', { name: 'Type' }))
    await act(async () => {
      fireEvent.click(screen.getByRole('option', { name: 'Custom (OpenAI-compatible)' }))
    })

    type('Name', 'My server')
    type('API address', 'http://stt.example.test/v1')
    type('Model', 'whisper-test')
    type('API key', 'typed-key-1234')
    await click('Save')
    expect(screen.getByRole('alert').textContent).toContain('https://')
    expect(window.kothon.addProvider).not.toHaveBeenCalled()

    type('API address', 'https://stt.example.test/v1')
    await click('Save')

    expect(window.kothon.addProvider).toHaveBeenCalledExactlyOnceWith({
      kind: 'custom',
      name: 'My server',
      endpoint: 'https://stt.example.test/v1',
      model: 'whisper-test',
      key: 'typed-key-1234',
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    await click('Add provider')
    expect(field('API key').value).toBe('')
  })
})
