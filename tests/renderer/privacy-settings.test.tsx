// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DEFAULT_SETTINGS } from '@shared/schemas'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PrivacySettings } from '@/pages/settings/PrivacySettings'
import { stubBrowser } from './setup-dom'

stubBrowser()
afterEach(cleanup)

describe('privacy settings', () => {
  it('clears all data only after the word is typed', async () => {
    window.kothon.clearAllData = vi.fn(async () => ({
      ok: false as const,
      error: { code: 'unknown' as const, message: 'x' },
    }))
    render(<PrivacySettings settings={DEFAULT_SETTINGS} onChange={() => {}} onCleared={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Clear all data' }))
    const confirm = screen.getByRole<HTMLButtonElement>('button', { name: 'Delete everything' })
    const input = screen.getByLabelText('Type DELETE to confirm')

    expect(confirm.disabled).toBe(true)
    fireEvent.change(input, { target: { value: 'delete' } })
    expect(confirm.disabled).toBe(true)
    fireEvent.change(input, { target: { value: 'DELETE' } })
    await act(async () => void fireEvent.click(confirm))

    expect(window.kothon.clearAllData).toHaveBeenCalledWith('DELETE')
  })

  it('saves history off', () => {
    const onChange = vi.fn()
    render(<PrivacySettings settings={DEFAULT_SETTINGS} onChange={onChange} onCleared={() => {}} />)

    fireEvent.click(screen.getByRole('switch', { name: 'Save dictation history' }))

    expect(onChange).toHaveBeenCalledWith({ historyEnabled: false })
  })
})
