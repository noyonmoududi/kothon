import { parseAccelerator, readHotkey } from '@shared/hotkey'
import { settingsSchema } from '@shared/schemas'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDictation } from '../../src/main/dictation'
import { createHotkeyService, hotkeyConflictMessage, type HotkeyDeps } from '../../src/main/hotkey'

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

const toggle = (accelerator: string) => ({ accelerator, mode: 'toggle' as const })

function build(overrides: Partial<HotkeyDeps> = {}) {
  const shortcut = fakeShortcut()
  const fns = {
    onPress: vi.fn(),
    onKeyDown: vi.fn(),
    onKeyUp: vi.fn(),
    onConflict: vi.fn(),
    onHookFailure: vi.fn(),
  }
  const hook = { start: vi.fn(), stop: vi.fn() }
  const isKeyDown = vi.fn(() => false)
  const service = createHotkeyService({ shortcut, hook, isKeyDown, ...fns, ...overrides })
  return { shortcut, hook, isKeyDown, service, ...fns }
}
const setup = build

describe('hotkey service', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('counts a held, repeating key once until it is released', () => {
    const { shortcut, isKeyDown, service, onPress } = setup()
    isKeyDown.mockReturnValue(true)
    service.apply(toggle('Control+Shift+Space'))

    shortcut.press('Control+Shift+Space')
    vi.advanceTimersByTime(500)
    shortcut.press('Control+Shift+Space')
    expect(onPress).toHaveBeenCalledOnce()

    isKeyDown.mockReturnValue(false)
    vi.advanceTimersByTime(30)
    shortcut.press('Control+Shift+Space')
    expect(onPress).toHaveBeenCalledTimes(2)
    expect(isKeyDown).toHaveBeenCalledWith(0x20)
  })

  it('drives the state machine from key presses', () => {
    const dictation = createDictation({
      start: vi.fn(),
      stop: vi.fn(),
      cancel: vi.fn(),
      busy: vi.fn(),
    })
    const { shortcut, service } = build({ onPress: dictation.press })
    service.apply(toggle('Control+Shift+Space'))

    shortcut.press('Control+Shift+Space')
    expect(dictation.state()).toBe('listening')
    vi.advanceTimersByTime(30)
    shortcut.press('Control+Shift+Space')
    expect(dictation.state()).toBe('processing')
  })

  it('moves to a new key and releases the old one', () => {
    const { shortcut, service, onPress } = setup()
    service.apply(toggle('Control+Shift+Space'))
    service.apply(toggle('Alt+F9'))

    shortcut.press('Control+Shift+Space')
    shortcut.press('Alt+F9')

    expect(onPress).toHaveBeenCalledOnce()
  })

  it('ignores the key while paused and listens again after resume', () => {
    const { shortcut, service, onPress } = setup()
    service.apply(toggle('Control+Shift+Space'))

    service.setPaused(true)
    shortcut.press('Control+Shift+Space')
    service.apply(toggle('Alt+F9'))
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

    service.apply(toggle('Control+Shift+Space'))
    expect(onConflict).toHaveBeenCalledWith('Control+Shift+Space')

    service.setPaused(true)
    expect(shortcut.unregister).not.toHaveBeenCalled()
    service.setPaused(false)
    expect(shortcut.keys.has('Control+Shift+Space')).toBe(true)
  })

  it('BUG-036 lets the current key through while new keys are recorded', () => {
    const { shortcut, isKeyDown, service, onPress } = setup()
    service.apply(toggle('Control+F9'))

    service.setCapturing(true)
    shortcut.press('Control+F9')
    expect(onPress).not.toHaveBeenCalled()
    expect(service.claim('Control+F9')).toBe(true)
    expect(shortcut.keys.size).toBe(0)

    // Still held when the recording ends, so Windows would repeat it.
    isKeyDown.mockReturnValue(true)
    service.setCapturing(false)
    vi.advanceTimersByTime(500)
    expect(shortcut.keys.size).toBe(0)

    isKeyDown.mockReturnValue(false)
    vi.advanceTimersByTime(30)
    shortcut.press('Control+F9')
    expect(onPress).toHaveBeenCalledOnce()
  })

  it('BUG-036 starts a newly recorded key once recording ends, but not while paused', () => {
    const { shortcut, service } = setup()
    service.apply(toggle('Control+F9'))
    service.setCapturing(true)
    service.apply(toggle('Alt+F9'))
    service.setPaused(true)

    service.setCapturing(false)
    expect(shortcut.keys.size).toBe(0)

    service.setPaused(false)
    expect([...shortcut.keys.keys()]).toEqual(['Alt+F9'])
  })

  it('BUG-043 ends a held recording when the recorder takes the hotkey away', () => {
    const effects = { start: vi.fn(), stop: vi.fn(), cancel: vi.fn(), busy: vi.fn() }
    const dictation = createDictation(effects)
    const hook = { start: vi.fn(), stop: vi.fn() }
    const { service } = build({
      hook,
      isKeyDown: () => false,
      onKeyDown: dictation.keyDown,
      onKeyUp: dictation.keyUp,
    })
    service.apply({ accelerator: 'Control+F9', mode: 'hold' })
    hook.start.mock.calls[0]![1].down()

    // A mouse click on the recorder while the key is held, then the key is let go.
    service.setCapturing(true)
    vi.advanceTimersByTime(500)

    expect(dictation.state()).not.toBe('listening')
  })

  it.each([
    ['ends', 'a long press', 1000, 'processing'],
    ['keeps', 'a short tap', 100, 'listening'],
  ])('BUG-043 %s a recording in both mode after %s', (_verb, _press, heldMs, state) => {
    const dictation = createDictation({
      start: vi.fn(),
      stop: vi.fn(),
      cancel: vi.fn(),
      busy: vi.fn(),
    })
    const hook = { start: vi.fn(), stop: vi.fn() }
    const { service } = build({
      hook,
      isKeyDown: () => true,
      onKeyDown: dictation.keyDown,
      onKeyUp: dictation.keyUp,
    })
    service.apply({ accelerator: 'Control+F9', mode: 'both' })
    hook.start.mock.calls[0]![1].down()
    vi.advanceTimersByTime(heldMs)

    service.setCapturing(true)

    expect(dictation.state()).toBe(state)
  })

  it('BUG-043 stays released when recording restarts while a key is still held', () => {
    const { shortcut, isKeyDown, service, onPress } = setup()
    service.apply(toggle('Control+F9'))
    isKeyDown.mockReturnValue(true)
    service.setCapturing(true)
    service.setCapturing(false)

    // Waiting for the release here, which the second recording takes over.
    service.setCapturing(true)
    vi.advanceTimersByTime(500)

    expect(shortcut.keys.size).toBe(0)
    expect(onPress).not.toHaveBeenCalled()
  })

  it('claims only a free key and leaves the current one working', () => {
    const { shortcut, service, onPress } = setup()
    service.apply(toggle('Control+F9'))

    expect(service.claim('Control+F9')).toBe(true)
    expect(service.claim('Alt+F9')).toBe(true)
    shortcut.register.mockImplementationOnce(() => false)
    expect(service.claim('Alt+F8')).toBe(false)

    expect([...shortcut.keys.keys()]).toEqual(['Control+F9'])
    shortcut.press('Control+F9')
    expect(onPress).toHaveBeenCalledOnce()
  })

  it('starts the wanted key when claiming it again after a conflict', () => {
    const { shortcut, service, onPress } = setup()
    shortcut.register.mockImplementationOnce(() => false)
    service.apply(toggle('Control+F9'))

    expect(service.claim('Control+F9')).toBe(true)
    shortcut.press('Control+F9')
    expect(onPress).toHaveBeenCalledOnce()
  })

  it('says which key is taken and what to do', () => {
    expect(hotkeyConflictMessage('Control+Shift+Space')).toMatch(
      /^The hotkey Ctrl\+Shift\+Space is already in use.*Resume hotkey/,
    )
  })
})

describe('hold and both modes', () => {
  const config = { accelerator: 'Control+Shift+Space', mode: 'hold' as const }

  it('delivers key down and up, and keeps the key from the active app', () => {
    const { shortcut, hook, service, onPress, onKeyDown, onKeyUp } = setup()
    service.apply(config)
    const listeners = hook.start.mock.calls[0]?.[1] as { down: () => void; up: () => void }

    listeners.down()
    shortcut.press('Control+Shift+Space')
    listeners.up()

    expect(onKeyDown).toHaveBeenCalledWith('hold')
    expect(onKeyUp).toHaveBeenCalledWith('hold')
    expect(onPress).not.toHaveBeenCalled()
    expect(shortcut.keys.size).toBe(1)
  })

  it.each(['hold', 'both'] as const)(
    'BUG-013 %s: a key release the hook never saw still ends the press',
    (mode) => {
      vi.useFakeTimers()
      try {
        const { hook, isKeyDown, service, onKeyUp } = setup()
        service.apply({ ...config, mode })
        const listeners = hook.start.mock.calls[0]?.[1] as { down: () => void }
        isKeyDown.mockReturnValue(true)

        listeners.down()
        vi.advanceTimersByTime(1000)
        expect(onKeyUp).not.toHaveBeenCalled()

        isKeyDown.mockReturnValue(false)
        vi.advanceTimersByTime(30)
        expect(onKeyUp).toHaveBeenCalledExactlyOnceWith(mode)
        expect(vi.getTimerCount()).toBe(0)
      } finally {
        vi.useRealTimers()
      }
    },
  )

  it('falls back to toggle when the hook fails to load', () => {
    const { shortcut, hook, service, onPress, onHookFailure } = setup()
    const error = new Error('no native module')
    hook.start.mockImplementation(() => {
      throw error
    })

    service.apply(config)
    shortcut.press('Control+Shift+Space')

    expect(onHookFailure).toHaveBeenCalledWith(error)
    expect(onPress).toHaveBeenCalledOnce()
  })

  it('stops the hook while paused and does not watch keys in toggle mode', () => {
    const { hook, service } = setup()
    service.apply(config)

    service.setPaused(true)
    expect(hook.stop).toHaveBeenCalled()

    hook.start.mockClear()
    service.apply(toggle('Control+Shift+Space'))
    service.setPaused(false)
    expect(hook.start).not.toHaveBeenCalled()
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

describe('reading a hotkey from pressed keys', () => {
  const none = { ctrlKey: false, altKey: false, shiftKey: false, metaKey: false }

  it.each([
    [{ ctrlKey: true, keyCode: 0x78 }, 'Control+F9'],
    [
      { ctrlKey: true, altKey: true, shiftKey: true, metaKey: true, keyCode: 0x20 },
      'Control+Alt+Shift+Super+Space',
    ],
    [{ altKey: true, keyCode: 0x37 }, 'Alt+7'],
    [{ metaKey: true, keyCode: 0x44 }, 'Super+D'],
    [{ shiftKey: true, keyCode: 0x87 }, 'Shift+F24'],
  ])('%j is %s', (keys, accelerator) => {
    expect(readHotkey({ ...none, ...keys })).toEqual({ ok: true, accelerator })
    expect(parseAccelerator(accelerator)).not.toBeNull()
  })

  it.each([
    ['a letter alone', { keyCode: 0x41 }, 'invalid'],
    ['a capital letter', { shiftKey: true, keyCode: 0x41 }, 'invalid'],
    ['a function key alone', { keyCode: 0x78 }, 'invalid'],
    ['a key that cannot be registered', { ctrlKey: true, keyCode: 0x0d }, 'invalid'],
    ['paste', { ctrlKey: true, keyCode: 0x56 }, 'reserved'],
    ['close window', { altKey: true, keyCode: 0x73 }, 'reserved'],
  ])('refuses %s', (_name, keys, reason) => {
    expect(readHotkey({ ...none, ...keys })).toMatchObject({ ok: false, reason })
  })
})
