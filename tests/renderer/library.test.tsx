// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { Dictation } from '@shared/history'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubBrowser } from './setup-dom'

stubBrowser()
const { LibraryPage } = await import('@/pages/library/LibraryPage')
const { HomePage } = await import('@/pages/home/HomePage')

const item = (id: number, text: string): Dictation => ({
  id,
  text,
  rawText: text,
  mode: 'dictation',
  providerId: 'gemini',
  source: 'hotkey',
  createdAt: '2026-12-30T10:00:00.000Z',
})
let stored: Dictation[] = []
let changed = () => {}
const done = async () => ({ ok: true as const, data: {} })

beforeEach(() => {
  stored = [item(2, 'Newer text'), item(1, 'Older text')]
  window.kothon.listHistory = vi.fn(async ({ query, limit }) => {
    const found = stored.filter((each) => each.text.includes(query))
    return { ok: true as const, data: { items: found.slice(0, limit), total: found.length } }
  })
  window.kothon.onHistoryChanged = (listener) => {
    changed = listener
    return () => {}
  }
  window.kothon.copyDictation = vi.fn(done)
  window.kothon.deleteDictation = vi.fn(done)
  window.kothon.clearHistory = vi.fn(done)
})
afterEach(cleanup)

const open = () => act(async () => void render(<LibraryPage />))

describe('history page', () => {
  it('lists dictations and searches them', async () => {
    await open()
    expect(screen.getByText('Newer text')).toBeTruthy()

    await act(async () => {
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Older' } })
    })

    expect(screen.queryByText('Newer text')).toBeNull()
    expect(screen.getByText('Older text')).toBeTruthy()
  })

  it('copies and deletes one dictation and follows changes', async () => {
    await open()

    fireEvent.click(screen.getAllByRole('button', { name: 'Copy' })[1]!)
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]!)
    expect(window.kothon.copyDictation).toHaveBeenCalledWith(1)
    expect(window.kothon.deleteDictation).toHaveBeenCalledWith(2)

    stored = []
    await act(async () => changed())
    expect(screen.getByText('Your library is empty')).toBeTruthy()
  })

  it('clears everything only after confirmation', async () => {
    await open()

    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
    expect(window.kothon.clearHistory).not.toHaveBeenCalled()
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete all' }),
    )

    expect(window.kothon.clearHistory).toHaveBeenCalledOnce()
  })

  it('shows the last result on Home', async () => {
    await act(async () => void render(<HomePage showGalleryLink={false} />))

    expect(screen.getByText('Newer text')).toBeTruthy()
    expect(screen.queryByText('Older text')).toBeNull()
  })
})
