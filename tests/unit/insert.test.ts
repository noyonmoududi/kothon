import { describe, expect, it, vi } from 'vitest'
import { createClipboard, type ClipboardDeps } from '../../src/main/insert/clipboard'
import { createInserter, type InputTarget } from '../../src/main/insert/insert'

const TEXT = 'আমি বাংলায় লিখি। ক্ষ জ্ঞ\nThumbs up 👍🏽 👨‍👩‍👧'
const APP = 100n
const OTHER = 200n

class FakeItem {
  constructor(readonly data: Record<string, unknown>) {}
  get types() {
    return Object.keys(this.data)
  }
  async getType(type: string) {
    return this.data[type]
  }
}

function setup(target: Partial<InputTarget> = {}) {
  const state = {
    items: [
      new FakeItem({
        'text/plain': new Blob(['old'], { type: 'text/plain' }),
        'text/html': new Blob(['<b>old</b>'], { type: 'text/html' }),
      }),
    ],
    front: APP,
    pasted: [] as string[],
  }
  const text = async () => {
    const value = state.items[0]?.data['text/plain']
    return value instanceof Blob ? value.text() : ''
  }
  const clipboard = {
    read: async () => state.items,
    readText: text,
    write: async (items: FakeItem[]) => void (state.items = items),
    writeText: async (value: string) =>
      void (state.items = [new FakeItem({ 'text/plain': new Blob([value]) })]),
    clear: () => void (state.items = []),
  }
  let paste: Promise<void> = Promise.resolve()
  const fake: InputTarget = {
    foregroundWindow: () => state.front,
    focusWindow: vi.fn((window: bigint) => void (state.front = window)),
    isElevated: () => false,
    modifierHeld: () => false,
    // Like a real app, the target reads the clipboard after the keys have been sent.
    sendPaste: vi.fn(() => {
      paste = text().then((value) => void state.pasted.push(value))
      return true
    }),
    ...target,
  }
  const delay = vi.fn(async () => {
    await paste
  })
  const log = { warn: vi.fn() }
  const inserter = createInserter({
    clipboard: createClipboard({ clipboard, Item: FakeItem } as unknown as ClipboardDeps),
    target: fake,
    log,
    delay,
  })
  const insert = async (mode: 'paste' | 'clipboard' | 'both', signal?: AbortSignal) => {
    const request = { text: TEXT, mode, targetWindow: APP, ...(signal && { signal }) }
    const result = await inserter.insert(request)
    await paste
    return result
  }
  const content = async () =>
    Promise.all(
      state.items.flatMap((item) =>
        item.types.map(async (type) => [type, await (item.data[type] as Blob).text()]),
      ),
    )
  return { state, clipboard, target: fake, log, delay, insert, content }
}

const OLD = [
  ['text/plain', 'old'],
  ['text/html', '<b>old</b>'],
]

describe('insert service', () => {
  it('pastes Bangla and emoji unchanged and restores every format of the old clipboard', async () => {
    const { state, insert, content } = setup()
    expect(await insert('paste')).toEqual({ ok: true, method: 'pasted' })
    expect(state.pasted).toEqual([TEXT])
    expect(await content()).toEqual(OLD)
  })

  it('leaves an empty clipboard empty', async () => {
    const { state, insert } = setup()
    state.items = []
    await insert('paste')
    expect(state.items).toEqual([])
  })

  it('leaves the text on the clipboard in both mode', async () => {
    const { state, clipboard, insert } = setup()
    expect(await insert('both')).toEqual({ ok: true, method: 'pasted' })
    expect(state.pasted).toEqual([TEXT])
    expect(await clipboard.readText()).toBe(TEXT)
  })

  it('only copies in clipboard mode', async () => {
    const { clipboard, target, insert } = setup()
    expect(await insert('clipboard')).toEqual({ ok: true, method: 'copied' })
    expect(target.sendPaste).not.toHaveBeenCalled()
    expect(await clipboard.readText()).toBe(TEXT)
  })

  it('keeps what the user copied while the paste was running', async () => {
    const { clipboard, delay, insert } = setup()
    delay.mockImplementation(() => clipboard.writeText('newer'))
    await insert('paste')
    expect(await clipboard.readText()).toBe('newer')
  })

  it('returns to the remembered window before pasting', async () => {
    const { state, target, insert } = setup()
    state.front = OTHER
    expect(await insert('paste')).toEqual({ ok: true, method: 'pasted' })
    expect(target.focusWindow).toHaveBeenCalledWith(APP)
  })

  it.each([
    ['elevated', { isElevated: () => true }],
    ['focus', { foregroundWindow: () => OTHER }],
    ['keys', { modifierHeld: () => true }],
    ['blocked', { sendPaste: () => false }],
    [
      'focus',
      {
        isElevated: () => {
          throw new Error('win32')
        },
      },
    ],
  ])('falls back to the clipboard: %s', async (reason, override) => {
    const { state, clipboard, insert } = setup(override)
    expect(await insert('paste')).toEqual({ ok: true, method: 'copied', reason })
    expect(state.pasted).toEqual([])
    expect(await clipboard.readText()).toBe(TEXT)
  })

  it('still pastes when the old clipboard cannot be read', async () => {
    const { state, clipboard, insert, log } = setup()
    clipboard.read = async () => {
      throw new Error('locked')
    }
    expect(await insert('paste')).toEqual({ ok: true, method: 'pasted' })
    expect(state.pasted).toEqual([TEXT])
    expect(log.warn).toHaveBeenCalledOnce()
  })

  it('returns a typed error when the clipboard cannot be written', async () => {
    const { clipboard, insert } = setup()
    clipboard.writeText = async () => {
      throw new Error('locked')
    }
    expect(await insert('paste')).toEqual({ ok: false, error: 'clipboard' })
  })

  it('changes nothing when cancelled, before or while waiting for the window', async () => {
    const controller = new AbortController()
    const { state, target, insert, content } = setup({
      modifierHeld: () => {
        controller.abort()
        return false
      },
    })
    expect(await insert('paste', controller.signal)).toEqual({ ok: false, error: 'cancelled' })
    expect(await insert('clipboard', controller.signal)).toEqual({ ok: false, error: 'cancelled' })
    expect(state.pasted).toEqual([])
    expect(target.sendPaste).not.toHaveBeenCalled()
    expect(await content()).toEqual(OLD)
  })
})
