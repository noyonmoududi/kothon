// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { PAGES } from '@shared/pages'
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

  it('shows the stored hotkey in the header', async () => {
    await act(async () => void render(<App />))

    expect(screen.getByRole('button', { name: 'Ctrl+F9' })).toBeTruthy()
  })

  it('opens the command palette with Ctrl+K and navigates', async () => {
    render(<App />)

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByText('Meetings'))
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })

    expect(title()).toBe('Meetings')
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
