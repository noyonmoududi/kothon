import { DEFAULT_SETTINGS } from '@shared/schemas'
import { encodeWav } from '@shared/wav'
import { describe, expect, it, vi } from 'vitest'
import { openDatabase } from '../../src/main/db/client'
import { createUsageRepo } from '../../src/main/db/repos/usage'
import { createPipeline } from '../../src/main/pipeline'
import { createMockProvider, type MockBehavior } from '../../src/main/providers/mock'
import { createSpeech } from '../../src/main/providers/speech'
import { trackUsage, withUsage, type UsageEvent } from '../../src/main/providers/usage'

const audio = Buffer.from(encodeWav([new Float32Array(32_000)]))
const call = { provider: 'p', model: 'm', kind: 'stt' as const }

function database() {
  const db = openDatabase(':memory:')
  return { db, repo: createUsageRepo(db) }
}
const rows = (db: ReturnType<typeof database>['db']) =>
  db.prepare('SELECT * FROM usage_events ORDER BY id').all() as Record<string, unknown>[]

/** A pipeline over a counted mock provider, writing to a real database. */
function setup(behavior: MockBehavior, hasKey = true) {
  const { db, repo } = database()
  const speech = createSpeech({
    provider: withUsage(createMockProvider({ behavior }), () => 'model-a', repo.add),
    hasKey: () => hasKey,
  })
  const pipeline = createPipeline({
    transcribe: speech.transcribe,
    getSettings: () => DEFAULT_SETTINGS,
    inserter: { insert: async () => ({ ok: true, method: 'pasted' }) },
    ai: { generate: vi.fn() },
    save: vi.fn(),
    log: { warn: vi.fn() },
  })
  const run = (signal = new AbortController().signal) =>
    pipeline.run({ audio, targetWindow: 1n, signal })
  return { db, run, speech }
}

describe('usage of a dictation', () => {
  it.each([
    [{ status: 500 }, 0],
    [{ text: 'a very private sentence' }, 1],
  ])('records the call with its result: %o', async (behavior, ok) => {
    const { db, run } = setup(behavior)

    await run()

    expect(rows(db)).toEqual([
      expect.objectContaining({
        provider: 'gemini',
        model: 'model-a',
        kind: 'stt',
        ok,
        seconds: 2,
      }),
    ])
  })

  it('records nothing when there is no key to make a call with', async () => {
    const { db, run, speech } = setup({ text: 'x' }, false)

    await run()
    await speech.test()

    expect(rows(db)).toEqual([])
  })

  it('stores no text and no audio', async () => {
    const { db, run } = setup({ text: 'a very private sentence' })

    await run()

    expect(Object.keys(rows(db)[0]!)).toEqual([
      'id',
      'provider',
      'model',
      'kind',
      'tokens',
      'seconds',
      'ok',
      'latency_ms',
      'created_at',
    ])
    expect(JSON.stringify(rows(db))).not.toMatch(/private|RIFF/i)
  })

  it('records a cancelled call to a provider that never answers', async () => {
    const { db, run } = setup('hang')
    const controller = new AbortController()
    const running = run(controller.signal)

    controller.abort()
    await running

    expect(rows(db)).toEqual([expect.objectContaining({ ok: 0 })])
  })

  it('records a connection test', async () => {
    const { db, speech } = setup({ text: 'x' })

    await speech.test()

    expect(rows(db)).toEqual([expect.objectContaining({ kind: 'test', ok: 1, seconds: null })])
  })
})

describe('usage wrapper', () => {
  it('records a failure with its latency and passes the error on', async () => {
    const events: UsageEvent[] = []
    let time = 100
    const failure = new Error('secret details')

    await expect(
      trackUsage(
        (event) => events.push(event),
        call,
        async () => {
          time = 350
          throw failure
        },
        () => time,
      ),
    ).rejects.toBe(failure)

    expect(events).toEqual([{ ...call, ok: false, latencyMs: 250 }])
  })

  it('records tokens and records only once', async () => {
    const record = vi.fn()
    const controller = new AbortController()

    await trackUsage(
      record,
      { ...call, signal: controller.signal, tokens: () => 12 },
      async () => 1,
    )
    controller.abort()

    expect(record).toHaveBeenCalledOnce()
    expect(record.mock.calls[0]![0]).toMatchObject({ ok: true, tokens: 12 })
  })

  it('never fails the call when the record cannot be written', async () => {
    const record = () => {
      throw new Error('disk full')
    }

    await expect(trackUsage(record, call, async () => 'answer')).resolves.toBe('answer')
  })
})
