import { describe, expect, it, vi } from 'vitest'
import { createDictation } from '../../src/main/dictation'
import { createHotkeyRouter } from '../../src/main/hotkey-router'
import type { Selection } from '../../src/main/insert/selection'

const APP = 42n
const settle = () => new Promise((resolve) => setTimeout(resolve))

function setup(selection: Selection = { kind: 'none' }) {
  const effects = { start: vi.fn(), stop: vi.fn(), cancel: vi.fn(), busy: vi.fn() }
  const dictation = createDictation(effects)
  const edit = { open: vi.fn(), press: vi.fn(), close: vi.fn(), isFocused: vi.fn(() => false) }
  const readSelection = vi.fn(async () => selection)
  const router = createHotkeyRouter({
    dictation,
    edit,
    readSelection,
    foregroundWindow: () => APP,
  })
  return { effects, dictation, edit, readSelection, router }
}

const TEXT: Selection = { kind: 'text', text: 'old' }

describe('the one hotkey', () => {
  it('opens the popup when text is selected, and does not listen', async () => {
    const { router, edit, dictation } = setup(TEXT)
    router.press()
    await settle()
    expect(edit.open).toHaveBeenCalledExactlyOnceWith(APP, TEXT)
    expect(dictation.state()).toBe('idle')
  })

  it('dictates when nothing is selected, and stops without looking again', async () => {
    const { router, edit, dictation, readSelection } = setup()
    router.press()
    await settle()
    expect(dictation.state()).toBe('listening')
    router.press()
    expect(dictation.state()).toBe('processing')
    expect(readSelection).toHaveBeenCalledOnce()
    expect(edit.open).not.toHaveBeenCalled()
  })

  it('is the microphone button while the popup has the keyboard', () => {
    const { router, edit, readSelection } = setup(TEXT)
    edit.isFocused.mockReturnValue(true)
    router.press()
    expect(edit.press).toHaveBeenCalledOnce()
    expect(readSelection).not.toHaveBeenCalled()
  })

  it('ignores a second press while the selection is being read', async () => {
    const { router, effects } = setup()
    router.press()
    router.press()
    await settle()
    expect(effects.start).toHaveBeenCalledOnce()
    expect(effects.stop).not.toHaveBeenCalled()
  })

  it('records while the key is held, and never starts again on its repeats', async () => {
    const { router, effects, dictation } = setup()
    router.keyDown('hold')
    router.keyDown('hold')
    await settle()
    router.keyDown('hold')
    expect(dictation.state()).toBe('listening')
    router.keyUp('hold')
    expect(dictation.state()).toBe('processing')
    expect(effects.start).toHaveBeenCalledOnce()
  })

  it.each([
    ['hold', 'processing'],
    ['both', 'listening'],
  ] as const)('sees a release during the check in %s mode', async (mode, state) => {
    const { router, dictation } = setup()
    router.keyDown(mode)
    router.keyUp(mode)
    await settle()
    expect(dictation.state()).toBe(state)
  })

  it('does nothing for a press that was cancelled during the check', async () => {
    const { router, edit, dictation } = setup(TEXT)
    router.press()
    router.cancel()
    await settle()
    expect(edit.open).not.toHaveBeenCalled()
    expect(dictation.state()).toBe('idle')
  })
})
