import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createModeHotkeys } from '../../src/main/mode-hotkeys'

const F8 = 0x77

function setup({ taken = [] as string[] } = {}) {
  const keys = new Map<string, () => void>()
  const down = new Set<number>()
  const onPress = vi.fn()
  const onConflict = vi.fn()
  const service = createModeHotkeys({
    shortcut: {
      register: (accelerator, run) => {
        if (taken.includes(accelerator) || keys.has(accelerator)) return false
        keys.set(accelerator, run)
        return true
      },
      unregister: (accelerator) => void keys.delete(accelerator),
    },
    isKeyDown: (key) => down.has(key),
    onPress,
    onConflict,
  })
  return { service, keys, down, onPress, onConflict }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('mode hotkeys', () => {
  it('switches to the mode of the pressed key and follows changes', () => {
    const { service, keys, onPress } = setup()
    service.apply({ 'smart-english': 'Control+F8', translate: 'Control+F7' })

    keys.get('Control+F7')?.()
    expect(onPress).toHaveBeenCalledExactlyOnceWith('translate')

    service.apply({ translate: 'Control+F6' })
    expect([...keys.keys()]).toEqual(['Control+F6'])
    service.destroy()
    expect(keys.size).toBe(0)
  })

  it('reports a key another app holds and keeps the others', () => {
    const { service, keys, onConflict } = setup({ taken: ['Control+F8'] })

    service.apply({ professional: 'Control+F8', translate: 'Control+F7' })

    expect(onConflict).toHaveBeenCalledExactlyOnceWith('Control+F8')
    expect([...keys.keys()]).toEqual(['Control+F7'])
    expect(service.claim('Control+F8')).toBe(false)
    expect(service.claim('Control+F7')).toBe(true)
    expect(service.claim('Control+F5')).toBe(true)
    expect(keys.has('Control+F5')).toBe(false)
  })

  it('lets the keys go while paused', () => {
    const { service, keys } = setup()
    service.apply({ translate: 'Control+F8' })

    service.setPaused(true)
    expect(keys.size).toBe(0)
    service.setPaused(false)
    expect(keys.size).toBe(1)
  })

  it('does not take the repeats of a key that was just recorded as a press', () => {
    const { service, keys, down } = setup()
    service.setCapturing(true)
    service.apply({ translate: 'Control+F8' })
    down.add(F8)

    service.setCapturing(false)
    vi.advanceTimersByTime(500)
    expect(keys.size).toBe(0)

    down.clear()
    vi.advanceTimersByTime(50)
    expect(keys.size).toBe(1)
  })
})
