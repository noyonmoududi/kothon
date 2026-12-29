import { EventEmitter } from 'node:events'
import { parseAccelerator, virtualKey } from '@shared/hotkey'
import { UiohookKey } from 'uiohook-napi'
import { describe, expect, it, vi } from 'vitest'
import { createKeyHook } from '../../src/main/key-hook'

function setup() {
  const uIOhook = Object.assign(new EventEmitter(), { start: vi.fn(), stop: vi.fn() })
  const held = { ctrl: true, alt: false, shift: true, meta: false }
  const hook = createKeyHook(
    () => ({ uIOhook: uIOhook as never, UiohookKey }),
    () => ({ ...held }),
  )
  const listeners = { down: vi.fn(), up: vi.fn() }
  const accelerator = parseAccelerator('Control+Shift+Space')
  if (!accelerator) throw new Error('bad accelerator')
  const event = (keycode: number) => ({ keycode })
  return { uIOhook, hook, listeners, accelerator, event, held }
}

describe('virtual keys', () => {
  it.each([
    ['Space', 0x20],
    ['A', 0x41],
    ['7', 0x37],
    ['F1', 0x70],
    ['F24', 0x87],
  ])('%s', (key, code) => {
    expect(virtualKey(key)).toBe(code)
  })
})

describe('key hook', () => {
  it('has a key code for every key an accelerator can name', () => {
    const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789']
    const functionKeys = Array.from({ length: 24 }, (_, index) => `F${index + 1}`)

    const unknown = ['Space', ...letters, ...functionKeys].filter(
      (key) => typeof UiohookKey[key as keyof typeof UiohookKey] !== 'number',
    )

    expect(unknown).toEqual([])
  })

  it('reports only the exact combination going down', () => {
    const { uIOhook, hook, listeners, accelerator, event, held } = setup()
    hook.start(accelerator, listeners)

    uIOhook.emit('keydown', event(UiohookKey.A))
    held.shift = false
    uIOhook.emit('keydown', event(UiohookKey.Space))
    held.shift = true
    held.alt = true
    uIOhook.emit('keydown', event(UiohookKey.Space))
    held.alt = false
    expect(listeners.down).not.toHaveBeenCalled()

    uIOhook.emit('keydown', event(UiohookKey.Space))
    expect(listeners.down).toHaveBeenCalledOnce()
  })

  it('treats the release of any key in the combination as key up', () => {
    const { uIOhook, hook, listeners, accelerator, event } = setup()
    hook.start(accelerator, listeners)

    uIOhook.emit('keyup', event(UiohookKey.A))
    expect(listeners.up).not.toHaveBeenCalled()
    uIOhook.emit('keyup', event(UiohookKey.CtrlRight))
    uIOhook.emit('keyup', event(UiohookKey.Space))
    expect(listeners.up).toHaveBeenCalledTimes(2)
  })

  it('removes its listeners on stop', () => {
    const { uIOhook, hook, listeners, accelerator } = setup()
    hook.start(accelerator, listeners)

    hook.stop()
    hook.stop()

    expect(uIOhook.stop).toHaveBeenCalledOnce()
    expect(uIOhook.listenerCount('keydown') + uIOhook.listenerCount('keyup')).toBe(0)
  })

  it('throws and leaves nothing behind when the hook cannot start', () => {
    const { uIOhook, hook, listeners, accelerator } = setup()
    uIOhook.start.mockImplementation(() => {
      throw new Error('blocked')
    })

    expect(() => hook.start(accelerator, listeners)).toThrow('blocked')
    expect(uIOhook.listenerCount('keydown')).toBe(0)
  })
})
