// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DEFAULT_SETTINGS, type SettingsPatch } from '@shared/schemas'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubBrowser } from './setup-dom'

stubBrowser()
const { App } = await import('@/app/App')

const ok = <T,>(data: T) => ({ ok: true as const, data })

beforeEach(async () => {
  window.kothon.testConnection = vi.fn(async () =>
    ok({ ok: false as const, reason: 'model' as const }),
  )
  window.kothon.updateSettings = vi.fn(async (patch: SettingsPatch) =>
    ok({ ...DEFAULT_SETTINGS, ...patch }),
  )
  window.location.hash = '#/settings'
  await act(async () => void render(<App />))
  await act(async () => {
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'AI' }), { button: 0 })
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
    expect(messages()).toContain('Saved.')
  })

  it('says that Gemini rejected a speech model name', async () => {
    await save('Speech to text', 'nope')

    expect(window.kothon.updateSettings).toHaveBeenCalledExactlyOnceWith({ geminiSttModel: 'nope' })
    expect(messages()).toContain('rejected this model name')
  })

  it('does not save an empty name', async () => {
    await save('Speech to text', '  ')

    expect(window.kothon.updateSettings).not.toHaveBeenCalled()
    expect(messages()).toContain('Enter a model name.')
  })
})
