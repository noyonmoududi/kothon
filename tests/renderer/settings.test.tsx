// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DEFAULT_SETTINGS, type Settings } from '@shared/schemas'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubBrowser } from './setup-dom'

stubBrowser()
const { App } = await import('@/app/App')

let stored: Settings
let taken: boolean

beforeEach(async () => {
  stored = DEFAULT_SETTINGS
  taken = false
  window.kothon.updateSettings = vi.fn(async (patch) => {
    stored = { ...stored, ...patch }
    return { ok: true as const, data: stored }
  })
  window.kothon.setHotkey = vi.fn(async (hotkey) => {
    if (!taken) stored = { ...stored, hotkey }
    return { ok: true as const, data: { taken, settings: stored } }
  })
  window.location.hash = '#/settings'
  await act(async () => void render(<App />))
})
afterEach(cleanup)

const openTab = (name: string) =>
  fireEvent.mouseDown(screen.getByRole('tab', { name }), { button: 0 })
const recorder = () => screen.getByRole('button', { name: /^Dictation hotkey/ })
const press = (keys: object) => act(async () => void fireEvent.keyDown(recorder(), keys))

describe('hotkey recorder', () => {
  beforeEach(() => {
    openTab('Voice')
    expect(recorder().textContent).toBe('Ctrl+F9')
    fireEvent.click(recorder())
  })

  it('saves the pressed keys and updates the header', async () => {
    await press({ key: 'Control', keyCode: 17, ctrlKey: true })
    expect(window.kothon.setHotkey).not.toHaveBeenCalled()
    // Also an app shortcut, which must not run while recording.
    await press({ key: 'k', keyCode: 75, ctrlKey: true })

    expect(window.kothon.setHotkey).toHaveBeenCalledExactlyOnceWith('Control+K')
    expect(recorder().textContent).toBe('Ctrl+K')
    expect(screen.getByRole('button', { name: 'Ctrl+K' })).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('reports a key another app holds and keeps the old one', async () => {
    taken = true
    await press({ key: 'F8', keyCode: 119, ctrlKey: true })

    expect(screen.getByRole('alert').textContent).toContain('Ctrl+F8 is already in use')
    expect(recorder().textContent).toBe('Ctrl+F9')
  })

  it.each([
    ['a letter alone', { key: 'a', keyCode: 65 }, 'Use Ctrl, Alt or Win'],
    ['paste', { key: 'v', keyCode: 86, ctrlKey: true }, 'Ctrl+V is needed by other apps'],
  ])('refuses %s and keeps recording', async (_name, keys, message) => {
    await press(keys)

    expect(screen.getByRole('alert').textContent).toContain(message)
    expect(window.kothon.setHotkey).not.toHaveBeenCalled()
    expect(recorder().textContent).toBe('Press the new keys…')
  })

  it('BUG-036 holds the current hotkey back only while it waits for keys', async () => {
    const capture = vi.mocked(window.kothon.captureHotkey)
    expect(capture).toHaveBeenLastCalledWith(true)
    await press({ key: 'F9', keyCode: 120, ctrlKey: true })
    expect(capture).toHaveBeenLastCalledWith(false)

    fireEvent.click(recorder())
    expect(capture).toHaveBeenLastCalledWith(true)
    cleanup()
    expect(capture).toHaveBeenLastCalledWith(false)
  })

  it('stops on Escape and when the focus leaves', async () => {
    await press({ key: 'Escape', keyCode: 27 })
    expect(recorder().textContent).toBe('Ctrl+F9')

    fireEvent.click(recorder())
    fireEvent.blur(recorder())
    expect(recorder().textContent).toBe('Ctrl+F9')
    expect(window.kothon.setHotkey).not.toHaveBeenCalled()
  })
})

describe('dictation and language choices', () => {
  it.each([
    ['Voice', 'How the hotkey works', 'Hold while speaking', { recordingMode: 'hold' }],
    ['Voice', 'Where the text goes', 'Copy to the clipboard', { outputMode: 'clipboard' }],
    ['Voice', 'Professional mode tone', 'Formal', { professionalTone: 'formal' }],
    ['Voice', 'Dictation language', 'Bangla', { language: 'bn' }],
  ])('%s: %s', async (tab, label, option, patch) => {
    openTab(tab)
    fireEvent.keyDown(screen.getByRole('combobox', { name: label }), { key: 'Enter' })
    await act(
      async () =>
        void fireEvent.keyDown(screen.getByRole('option', { name: option }), { key: 'Enter' }),
    )

    expect(window.kothon.updateSettings).toHaveBeenCalledExactlyOnceWith(patch)
    expect(screen.getByRole('combobox', { name: label }).textContent).toBe(option)
  })
})

describe('mode hotkeys', () => {
  it('records a key for a mode and removes it', async () => {
    window.kothon.setModeHotkey = vi.fn(async (mode, accelerator) => {
      stored = { ...stored, modeHotkeys: accelerator ? { [mode]: accelerator } : {} }
      return { ok: true as const, data: { taken: false, settings: stored } }
    })
    openTab('Voice')
    const button = () => screen.getByRole('button', { name: /^Switch to Translate/ })
    expect(button().textContent).toBe('None')

    fireEvent.click(button())
    await act(async () => {
      fireEvent.keyDown(button(), { key: 'F8', keyCode: 0x77, ctrlKey: true })
    })
    expect(window.kothon.setModeHotkey).toHaveBeenLastCalledWith('translate', 'Control+F8')
    expect(button().textContent).toBe('Ctrl+F8')

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remove: Switch to Translate' }))
    })
    expect(window.kothon.setModeHotkey).toHaveBeenLastCalledWith('translate', null)
    expect(button().textContent).toBe('None')
  })
})

describe('quick prompts', () => {
  it('removes, adds and resets the prompts of the edit window', async () => {
    openTab('Quick prompts')
    const count = () =>
      screen.getByRole('list', { name: 'Quick prompts' }).querySelectorAll('li').length
    expect(count()).toBe(7)

    await act(
      async () => void fireEvent.click(screen.getByRole('button', { name: 'Remove Improve' })),
    )
    expect(window.kothon.updateSettings).toHaveBeenLastCalledWith({
      quickPrompts: stored.quickPrompts,
    })
    expect(stored.quickPrompts.map((prompt) => prompt.label)).not.toContain('Improve')
    expect(count()).toBe(6)

    fireEvent.submit(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByText('Add a name and what it should do.')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Button name'), { target: { value: ' Friendly ' } })
    fireEvent.change(screen.getByLabelText('What it should do'), {
      target: { value: 'Make it warm.' },
    })
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Add' })))
    expect(stored.quickPrompts.at(-1)).toEqual({ label: 'Friendly', instruction: 'Make it warm.' })

    await act(
      async () => void fireEvent.click(screen.getByRole('button', { name: 'Reset to defaults' })),
    )
    expect(stored.quickPrompts).toEqual(DEFAULT_SETTINGS.quickPrompts)
  })

  it('hides the prompts in the edit window with one switch', async () => {
    openTab('Quick prompts')
    await act(
      async () => void fireEvent.click(screen.getByRole('switch', { name: /Show quick prompts/ })),
    )
    expect(window.kothon.updateSettings).toHaveBeenLastCalledWith({ showQuickPrompts: false })
  })
})
