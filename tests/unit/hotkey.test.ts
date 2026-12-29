import { parseAccelerator } from '@shared/hotkey'
import { settingsSchema } from '@shared/schemas'
import { describe, expect, it, vi } from 'vitest'
import { createDictation } from '../../src/main/dictation'
import { createHotkeyService, hotkeyConflictMessage } from '../../src/main/hotkey'

function fakeShortcut() {
  const keys = new Map<string, () => void>()
  return {
    keys,
    register: vi.fn((key: string, callback: () => void) => {
      keys.set(key, callback)
      return true
    }),
    unregister: vi.fn((key: string) => void keys.delete(key)),
    /** A fake key event: reaches the app only if the key is registered. */
    press: (key: string) => keys.get(key)?.(),
  }
}

function setup() {
  const shortcut = fakeShortcut()
  const onPress = vi.fn()
  const onConflict = vi.fn()
  const service = createHotkeyService({ shortcut, onPress, onConflict })
  return { shortcut, onPress, onConflict, service }
}

describe('hotkey service', () => {
  it('drives the state machine from key presses', () => {
    const shortcut = fakeShortcut()
    const dictation = createDictation({ start: vi.fn(), stop: vi.fn(), cancel: vi.fn() })
    createHotkeyService({ shortcut, onPress: dictation.press, onConflict: vi.fn() }).apply(
      'Control+Shift+Space',
    )

    shortcut.press('Control+Shift+Space')
    expect(dictation.state()).toBe('listening')
    shortcut.press('Control+Shift+Space')
    expect(dictation.state()).toBe('processing')
  })

  it('moves to a new key and releases the old one', () => {
    const { shortcut, service, onPress } = setup()
    service.apply('Control+Shift+Space')
    service.apply('Alt+F9')

    shortcut.press('Control+Shift+Space')
    shortcut.press('Alt+F9')

    expect(onPress).toHaveBeenCalledOnce()
  })

  it('ignores the key while paused and listens again after resume', () => {
    const { shortcut, service, onPress } = setup()
    service.apply('Control+Shift+Space')

    service.setPaused(true)
    shortcut.press('Control+Shift+Space')
    service.apply('Alt+F9')
    shortcut.press('Alt+F9')
    expect(onPress).not.toHaveBeenCalled()

    service.setPaused(false)
    shortcut.press('Alt+F9')
    expect(onPress).toHaveBeenCalledOnce()
  })

  it.each([
    ['the key is taken', () => false],
    [
      'Electron rejects the key',
      () => {
        throw new Error('bad accelerator')
      },
    ],
  ])('reports a conflict when %s, and retries on resume', (_name, register) => {
    const { shortcut, service, onConflict } = setup()
    shortcut.register.mockImplementationOnce(register)

    service.apply('Control+Shift+Space')
    expect(onConflict).toHaveBeenCalledWith('Control+Shift+Space')

    service.setPaused(true)
    expect(shortcut.unregister).not.toHaveBeenCalled()
    service.setPaused(false)
    expect(shortcut.keys.has('Control+Shift+Space')).toBe(true)
  })

  it('says which key is taken and what to do', () => {
    expect(hotkeyConflictMessage('Control+Shift+Space')).toMatch(
      /^The hotkey Ctrl\+Shift\+Space is already in use.*Resume hotkey/,
    )
  })
})

describe('accelerators', () => {
  it('parses modifiers and the key', () => {
    expect(parseAccelerator('Control+Shift+Space')).toEqual({
      ctrl: true,
      shift: true,
      alt: false,
      meta: false,
      key: 'Space',
    })
  })

  it.each(['Space', 'Control+', 'Control+Enter', 'Hyper+A', 'Control+F25', ''])(
    'rejects %j',
    (value) => {
      expect(settingsSchema.shape.hotkey.safeParse(value).success).toBe(false)
    },
  )
})
