import { COPY_TIMEOUT_MS, MAX_SELECTION_LENGTH } from '@shared/constants'
import { describe, expect, it, vi } from 'vitest'
import { createSelectionReader, type SelectionTarget } from '../../src/main/insert/selection'

const APP = 100n

function setup(
  selected: string | undefined,
  override: Partial<SelectionTarget> = {},
  delay = async () => {},
) {
  const state = { text: 'old', sequence: 1 }
  const restore = vi.fn(async () => void (state.text = 'old'))
  const clipboard = {
    readText: async () => state.text,
    writeText: vi.fn(async () => {}),
    save: vi.fn(async () => restore),
  }
  const target: SelectionTarget = {
    foregroundWindow: () => APP,
    isElevated: () => false,
    otherModifierHeld: () => false,
    copiedLine: () => false,
    clipboardSequence: () => state.sequence,
    sendCopy: vi.fn(() => {
      if (selected !== undefined) {
        state.text = selected
        state.sequence += 1
      }
      return true
    }),
    ...override,
  }
  const log = { warn: vi.fn() }
  const reader = createSelectionReader({ clipboard, target, log, delay })
  return { state, restore, clipboard, target, log, read: () => reader.read(APP) }
}

describe('selection reader', () => {
  it('reads the selected text and puts the old clipboard back', async () => {
    const { read, state, restore } = setup('আমি বাংলায় লিখি 👍🏽\n')
    expect(await read()).toEqual({ kind: 'text', text: 'আমি বাংলায় লিখি 👍🏽\n' })
    expect(restore).toHaveBeenCalledOnce()
    expect(state.text).toBe('old')
  })

  it('reads a selection that equals the old clipboard', async () => {
    expect(await setup('old').read()).toEqual({ kind: 'text', text: 'old' })
  })

  it('never takes the old clipboard for a selection when nothing is selected', async () => {
    const { read, restore } = setup(undefined)
    expect(await read()).toEqual({ kind: 'none' })
    // Nothing changed, so there is nothing to put back.
    expect(restore).not.toHaveBeenCalled()
  })

  it.each(['', ' \r\n\t'])('treats a copy without text as nothing selected: %j', async (text) => {
    const { read, state } = setup(text)
    expect(await read()).toEqual({ kind: 'none' })
    expect(state.text).toBe('old')
  })

  it('refuses a selection that is too long and still restores the clipboard', async () => {
    const { read, state } = setup('a'.repeat(MAX_SELECTION_LENGTH + 1))
    expect(await read()).toEqual({ kind: 'too-long' })
    expect(state.text).toBe('old')
  })

  it.each<[string, Partial<SelectionTarget>]>([
    ['the window is elevated', { isElevated: () => true }],
    ['another modifier stays down', { otherModifierHeld: () => true }],
    ['another window came to the front', { foregroundWindow: () => 7n }],
  ])('sends no key when %s', async (_name, override) => {
    const { read, target } = setup('text', override)
    expect(await read()).toEqual({ kind: 'none' })
    expect(target.sendCopy).not.toHaveBeenCalled()
  })

  it('finds nothing when Windows blocks the copy', async () => {
    expect(await setup('text', { sendCopy: () => false }).read()).toEqual({ kind: 'none' })
  })

  it('does not take the line an editor copies by itself for a selection', async () => {
    const { read, state } = setup('whole line\n', { copiedLine: () => true })
    expect(await read()).toEqual({ kind: 'none' })
    expect(state.text).toBe('old')
  })

  it('puts the clipboard back when an app answers too late', async () => {
    let sequence = 1
    let waits = 0
    const delay = async () => {
      if ((waits += 1) === COPY_TIMEOUT_MS / 25 + 3) sequence = 2
    }
    const { read, restore } = setup(undefined, { clipboardSequence: () => sequence }, delay)
    expect(await read()).toEqual({ kind: 'none' })
    await vi.waitFor(() => expect(restore).toHaveBeenCalledOnce())
  })

  it('does not touch a clipboard that cannot be saved', async () => {
    const { read, clipboard, target } = setup('text')
    clipboard.save.mockRejectedValue(new Error('locked'))
    expect(await read()).toEqual({ kind: 'none' })
    expect(target.sendCopy).not.toHaveBeenCalled()
  })

  it('keeps the text when only the restore fails', async () => {
    const { read, restore, log } = setup('text')
    restore.mockRejectedValue(new Error('locked'))
    expect(await read()).toEqual({ kind: 'text', text: 'text' })
    expect(log.warn).toHaveBeenCalledOnce()
  })
})
