import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { transcribeWithFallback, type TranscribeRequest } from '../../src/main/providers/fallback'
import { createMockProvider, type MockOptions } from '../../src/main/providers/mock'
import { createRegistry, type ProviderState } from '../../src/main/providers/registry'
import { ProviderError } from '../../src/main/providers/types'
import { STT_TIMEOUT_MS } from '../../src/shared/constants'

const TIMEOUT = STT_TIMEOUT_MS
const audio = Buffer.from('fake audio')

function setup(options: MockOptions[], states: Partial<ProviderState>[] = []) {
  const providers = options.map((option, i) => createMockProvider({ id: `p${i + 1}`, ...option }))
  const chain = createRegistry(providers).chain(
    providers.map(({ id }, i) => ({ id, enabled: true, hasKey: true, ...states[i] })),
  )
  const controller = new AbortController()
  const run = (request: Partial<TranscribeRequest> = {}) =>
    transcribeWithFallback(chain, {
      audio,
      mime: 'audio/wav',
      signal: controller.signal,
      // No timeoutMs: the dictation default applies.
      ...request,
    })
  return { providers, controller, run }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('transcribeWithFallback', () => {
  it('answers with the first provider and leaves the rest alone', async () => {
    const { providers, run } = setup([{ behavior: { text: 'hello', lang: 'en' } }, {}])
    expect(await run({ lang: 'en' })).toEqual({
      ok: true,
      providerId: 'p1',
      text: 'hello',
      lang: 'en',
      failures: [],
      skipped: [],
    })
    expect(providers[0]?.calls[0]).toMatchObject({ audio, mime: 'audio/wav', lang: 'en' })
    expect(providers[1]?.calls).toHaveLength(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('moves past 401, 429, 5xx and other errors in order and says who answered', async () => {
    const { run } = setup([
      { behavior: { status: 401 } },
      { behavior: { status: 429 } },
      { behavior: { status: 503 } },
      { behavior: { error: new TypeError('socket closed') } },
      { behavior: { error: new ProviderError('unsupported') } },
      { behavior: { text: 'hello' } },
    ])
    const result = await run()
    expect(result).toMatchObject({ ok: true, providerId: 'p6', text: 'hello' })
    expect(result.failures).toEqual([
      { providerId: 'p1', kind: 'auth' },
      { providerId: 'p2', kind: 'rate_limit' },
      { providerId: 'p3', kind: 'unknown' },
      { providerId: 'p4', kind: 'unknown' },
      { providerId: 'p5', kind: 'unsupported' },
    ])
  })

  it('times out each provider on its own and aborts its call', async () => {
    const { providers, run } = setup([{ behavior: 'hang' }, { behavior: 'hang' }, {}])
    const pending = run()
    await vi.advanceTimersByTimeAsync(TIMEOUT - 1)
    expect(providers[1]?.calls).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(providers[0]?.calls[0]?.signal.aborted).toBe(true)
    expect(providers[1]?.calls[0]?.signal.aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(TIMEOUT)
    expect(await pending).toMatchObject({
      ok: true,
      providerId: 'p3',
      failures: [
        { providerId: 'p1', kind: 'timeout' },
        { providerId: 'p2', kind: 'timeout' },
      ],
    })
    expect(vi.getTimerCount()).toBe(0)
  })

  it('reports the last error and keeps the audio when all providers fail', async () => {
    const { run } = setup([{ behavior: { status: 500 } }, { behavior: { status: 429 } }])
    const result = await run()
    expect(result).toMatchObject({ ok: false, kind: 'rate_limit' })
    expect(result.failures).toHaveLength(2)
    expect(!result.ok && result.audio).toBe(audio)
  })

  it('skips disabled providers, ones without a key and ones without the language', async () => {
    const { providers, run } = setup(
      [{}, {}, { languages: ['en'] }, {}],
      [{ enabled: false }, { hasKey: false }],
    )
    const result = await run({ lang: 'bn' })
    expect(result).toMatchObject({ ok: true, providerId: 'p4' })
    expect(result.skipped).toEqual([
      { providerId: 'p1', reason: 'disabled' },
      { providerId: 'p2', reason: 'no_key' },
      { providerId: 'p3', reason: 'unsupported_language' },
    ])
    expect(providers.slice(0, 3).flatMap((p) => p.calls)).toHaveLength(0)
  })

  it('does not skip for language when the language is not known yet', async () => {
    const { run } = setup([{ languages: ['en'] }])
    expect(await run()).toMatchObject({ ok: true, providerId: 'p1' })
  })

  it('returns unsupported, with the audio, when no provider can be tried', async () => {
    const { run } = setup([{ languages: ['en'] }])
    expect(await run({ lang: 'bn' })).toMatchObject({ ok: false, kind: 'unsupported', audio })
    expect(await setup([]).run()).toMatchObject({ ok: false, kind: 'unsupported', audio })
  })

  it('stops the chain on cancel and aborts the running call', async () => {
    const { providers, controller, run } = setup([{ behavior: 'hang' }, {}])
    const pending = run()
    controller.abort()
    expect(await pending).toMatchObject({ ok: false, kind: 'cancelled', failures: [] })
    expect(providers[0]?.calls[0]?.signal.aborted).toBe(true)
    expect(providers[1]?.calls).toHaveLength(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('calls no provider when already cancelled', async () => {
    const { providers, controller, run } = setup([{}])
    controller.abort()
    expect(await run()).toMatchObject({ ok: false, kind: 'cancelled' })
    expect(providers[0]?.calls).toHaveLength(0)
  })

  it('drops an answer that arrives together with a cancel', async () => {
    const { controller, run } = setup([{}])
    const pending = run()
    controller.abort()
    expect(await pending).toMatchObject({ ok: false, kind: 'cancelled' })
  })
})

describe('createRegistry', () => {
  it('follows the given order and leaves out unknown ids', () => {
    const registry = createRegistry([
      createMockProvider({ id: 'a' }),
      createMockProvider({ id: 'b' }),
    ])
    const states = ['b', 'gone', 'a'].map((id) => ({ id, enabled: true, hasKey: true }))
    expect(registry.chain(states).map((entry) => entry.provider.id)).toEqual(['b', 'a'])
  })

  it('refuses two providers with one id', () => {
    expect(() => createRegistry([createMockProvider(), createMockProvider()])).toThrow()
  })
})
