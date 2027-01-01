import { STT_TIMEOUT_MS } from '@shared/constants'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMockProvider, type MockBehavior } from '../../src/main/providers/mock'
import { createSpeech } from '../../src/main/providers/speech'
import { ProviderError } from '../../src/main/providers/types'

const audio = Buffer.from('fake audio')

function setup(behavior: MockBehavior = { text: 'hello', lang: 'en' }, hasKey = true) {
  const provider = createMockProvider({ behavior })
  const controller = new AbortController()
  const speech = createSpeech({ provider, hasKey: () => hasKey })
  const run = () =>
    speech.transcribe({ audio, mime: 'audio/wav', lang: 'en', signal: controller.signal })
  return { provider, controller, speech, run }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('transcribe', () => {
  it('passes the audio on and returns the answer', async () => {
    const { provider, run } = setup()

    expect(await run()).toEqual({ ok: true, text: 'hello', lang: 'en' })
    expect(provider.calls[0]).toMatchObject({ audio, mime: 'audio/wav', lang: 'en' })
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each([
    [{ status: 401 }, 'auth'],
    [{ status: 429 }, 'rate_limit'],
    [{ status: 503 }, 'unknown'],
    [{ error: new TypeError('socket closed') }, 'unknown'],
    [{ error: new ProviderError('model') }, 'model'],
  ])('reports %o as %s', async (behavior, kind) => {
    expect(await setup(behavior).run()).toEqual({ ok: false, kind })
  })

  it('makes no call without a key', async () => {
    const { provider, run } = setup(undefined, false)

    expect(await run()).toEqual({ ok: false, kind: 'no_key' })
    expect(provider.calls).toHaveLength(0)
  })

  it('times out and aborts the call', async () => {
    const { provider, run } = setup('hang')
    const pending = run()

    await vi.advanceTimersByTimeAsync(STT_TIMEOUT_MS - 1)
    expect(provider.calls[0]?.signal.aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(1)

    expect(provider.calls[0]?.signal.aborted).toBe(true)
    expect(await pending).toEqual({ ok: false, kind: 'timeout' })
    expect(vi.getTimerCount()).toBe(0)
  })

  it('stops on cancel and aborts the running call', async () => {
    const { provider, controller, run } = setup('hang')
    const pending = run()

    controller.abort()

    expect(await pending).toEqual({ ok: false, kind: 'cancelled' })
    expect(provider.calls[0]?.signal.aborted).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('makes no call when already cancelled', async () => {
    const { provider, controller, run } = setup()
    controller.abort()

    expect(await run()).toEqual({ ok: false, kind: 'cancelled' })
    expect(provider.calls).toHaveLength(0)
  })

  it('drops an answer that arrives together with a cancel', async () => {
    const { controller, run } = setup()
    const pending = run()
    controller.abort()

    expect(await pending).toEqual({ ok: false, kind: 'cancelled' })
  })
})

describe('connection test', () => {
  it('reports success, a refused key and a missing key', async () => {
    expect(await setup().speech.test()).toEqual({ ok: true })
    expect(await setup({ status: 401 }).speech.test()).toEqual({ ok: false, reason: 'auth' })
    expect(await setup(undefined, false).speech.test()).toEqual({ ok: false, reason: 'no_key' })
  })
})
