// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { PAGES } from '@shared/pages'
import { DEFAULT_SETTINGS } from '@shared/schemas'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubBrowser } from './setup-dom'

stubBrowser()
const { App } = await import('@/app/App')
const { ErrorBoundary } = await import('@/components/shell/ErrorBoundary')

beforeEach(() => {
  window.location.hash = ''
})
afterEach(cleanup)

const title = () => screen.getByRole('heading', { level: 1 }).textContent
const nav = () => within(screen.getByRole('navigation', { name: 'Pages' }))

describe('main window shell', () => {
  it('starts on Home with a nav item for every page', () => {
    render(<App />)

    expect(title()).toBe('Home')
    expect(
      nav()
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(PAGES.map((page) => page.title))
  })

  it.each(PAGES.map((page) => page.title))('opens %s from the sidebar', async (name) => {
    render(<App />)

    await act(async () => {
      fireEvent.click(nav().getByRole('button', { name }))
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })

    expect(title()).toBe(name)
    expect(nav().getByRole('button', { name }).getAttribute('aria-current')).toBe('page')
    if (name !== 'Settings') expect(screen.getByRole('heading', { level: 2 })).toBeTruthy()
  })

  it('shows the stored hotkey on Home', async () => {
    await act(async () => void render(<App />))

    expect(screen.getByText('Ctrl', { selector: 'kbd' })).toBeTruthy()
    expect(screen.getByText('F9', { selector: 'kbd' })).toBeTruthy()
  })

  it('shows the active mode in the sidebar and on Home, also when changed elsewhere', async () => {
    await act(async () => void render(<App />))
    const sidebar = () => screen.getByRole('combobox', { name: 'Mode' }).textContent
    const card = () =>
      screen
        .getAllByRole('radio')
        .filter((radio) => radio.getAttribute('aria-checked') === 'true')
        .map((radio) => radio.textContent)
    expect(sidebar()).toBe('Dictation')
    expect(card()).toEqual([expect.stringContaining('Dictation')])

    const listener = vi.mocked(window.kothon.onSettingsChanged).mock.lastCall?.[0]
    act(() => listener?.({ ...DEFAULT_SETTINGS, mode: 'translate' }))

    expect(sidebar()).toBe('Translate')
    expect(card()).toEqual([expect.stringContaining('Translate')])
  })

  it('saves a mode chosen in the sidebar', async () => {
    window.kothon.updateSettings = vi.fn(async (patch) => ({
      ok: true as const,
      data: { ...DEFAULT_SETTINGS, ...patch },
    }))
    await act(async () => void render(<App />))

    const box = screen.getByRole('combobox', { name: 'Mode' })
    fireEvent.keyDown(box, { key: 'Enter' })
    await act(async () => {
      fireEvent.keyDown(screen.getByRole('option', { name: 'Professional' }), { key: 'Enter' })
    })

    expect(window.kothon.updateSettings).toHaveBeenCalledExactlyOnceWith({ mode: 'professional' })
  })

  it('saves a mode chosen from the Home cards', async () => {
    window.kothon.updateSettings = vi.fn(async (patch) => ({
      ok: true as const,
      data: { ...DEFAULT_SETTINGS, ...patch },
    }))
    await act(async () => void render(<App />))

    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: /Professional/ }))
    })

    expect(window.kothon.updateSettings).toHaveBeenCalledExactlyOnceWith({ mode: 'professional' })
  })

  it('opens the command palette with Ctrl+K and navigates', async () => {
    render(<App />)

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByText('Library'))
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })

    expect(title()).toBe('Library')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows the error boundary instead of a blank window', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    function Broken(): never {
      throw new Error('render failed')
    }

    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    )

    expect(screen.getByRole('alert').textContent).toContain('Something went wrong')
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy()
  })
})
