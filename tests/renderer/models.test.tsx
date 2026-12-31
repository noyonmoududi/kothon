// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ProviderView } from '@shared/providers'
import { DEFAULT_SETTINGS, type SettingsPatch } from '@shared/schemas'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubBrowser } from './setup-dom'

stubBrowser()
const { App } = await import('@/app/App')

const gemini: ProviderView = {
  id: 'gemini',
  kind: 'gemini',
  name: 'Gemini',
  enabled: true,
  languages: ['en', 'bn'],
  model: 'old-model',
  hasKey: true,
  last4: 'Zq7x',
  devKey: false,
}
const ok = <T,>(data: T) => ({ ok: true as const, data })

beforeEach(async () => {
  window.kothon.listProviders = vi.fn(async () => ok([gemini]))
  window.kothon.setProviderModel = vi.fn(async (_id: string, model: string) =>
    ok([{ ...gemini, model }]),
  )
  window.kothon.testProvider = vi.fn(async () =>
    ok({ ok: false as const, reason: 'model' as const }),
  )
  window.kothon.updateSettings = vi.fn(async (patch: SettingsPatch) =>
    ok({ ...DEFAULT_SETTINGS, ...patch }),
  )
  window.location.hash = '#/settings'
  await act(async () => void render(<App />))
  await act(async () => {
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Models' }), { button: 0 })
  })
})
afterEach(cleanup)

async function save(label: string, model: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value: model } })
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: `Save ${label} model` }))
  })
}

const messages = () =>
  screen
    .getAllByRole('status')
    .map((each) => each.textContent)
    .join(' ')

describe('Models settings', () => {
  it('saves the text AI model', async () => {
    await save('Text AI', ' gemini-3.8-flash ')

    expect(window.kothon.updateSettings).toHaveBeenCalledExactlyOnceWith({
      textModel: 'gemini-3.8-flash',
    })
  })

  it('says that the provider rejected a model name', async () => {
    await save('Gemini', 'nope')

    expect(window.kothon.setProviderModel).toHaveBeenCalledExactlyOnceWith('gemini', 'nope')
    expect(messages()).toContain('rejected this model name')
  })

  it('does not save an empty name', async () => {
    await save('Gemini', '  ')

    expect(window.kothon.setProviderModel).not.toHaveBeenCalled()
    expect(messages()).toContain('Enter a model name.')
  })
})
