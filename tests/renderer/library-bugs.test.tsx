// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { stubBrowser } from './setup-dom'

stubBrowser()
const { LibraryPage } = await import('@/pages/library/LibraryPage')

afterEach(cleanup)

describe('history page', () => {
  it('BUG-023 keeps the search field when a search with no matches is cleared', async () => {
    const stored = {
      id: 1,
      text: 'Saved text',
      rawText: 'Saved text',
      mode: 'dictation',
      providerId: 'gemini',
      source: 'hotkey' as const,
      createdAt: '2026-12-30T10:00:00.000Z',
    }
    window.kothon.listHistory = vi.fn(async ({ query }) => {
      const items = stored.text.includes(query) ? [stored] : []
      return { ok: true as const, data: { items, total: items.length } }
    })
    await act(async () => void render(<LibraryPage />))
    const search = screen.getByRole('searchbox')
    search.focus()
    await act(async () => void fireEvent.change(search, { target: { value: 'zzz' } }))

    await act(async () => void fireEvent.change(search, { target: { value: '' } }))

    expect(document.activeElement).toBe(screen.getByRole('searchbox'))
  })
})
