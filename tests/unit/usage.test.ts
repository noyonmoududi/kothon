import { DEFAULT_SETTINGS } from '@shared/schemas'
import { encodeWav } from '@shared/wav'
import { describe, expect, it, vi } from 'vitest'
import { openDatabase } from '../../src/main/db/client'
import { createUsageRepo } from '../../src/main/db/repos/usage'
import { createPipeline } from '../../src/main/pipeline'
import { createMockProvider, type MockBehavior } from '../../src/main/providers/mock'
import { createRegistry } from '../../src/main/providers/registry'
import { trackUsage, withUsage, type UsageEvent } from '../../src/main/providers/usage'

const audio = Buffer.from(encodeWav([new Float32Array(32_000)]))
const call = { provider: 'p', model: 'm', kind: 'stt' as const }

function database() {
  const db = openDatabase(':memory:')
  return { db, repo: createUsageRepo(db) }
}
const rows = (db: ReturnType<typeof database>['db']) =>
  db.prepare('SELECT * FROM usage_events ORDER BY id').all() as Record<string, unknown>[]

/** A pipeline over counted mock providers, writing to a real database. */
function setup(behaviors: MockBehavior[]) {
  const { db, repo } = database()
  const providers = behaviors.map((behavior, index) =>
    withUsage(createMockProvider({ id: `p${index}`, behavior }), () => `model-${index}`, repo.add),
  )
  const registry = createRegistry(providers)
  const pipeline = createPipeline({
    chain: () => registry.chain(providers.map(({ id }) => ({ id, enabled: true, hasKey: true }))),
    getSettings: () => DEFAULT_SETTINGS,
    inserter: { insert: async () => ({ ok: true, method: 'pasted' }) },
    ai: { generate: vi.fn() },
    save: vi.fn(),
    log: { warn: vi.fn() },
  })
  const run = (signal = new AbortController().signal) =>
    pipeline.run({ audio, targetWindow: 1n, signal })
  return { db, repo, run, providers }
}

describe('usage of a dictation', () => {
  it('records each provider that was tried, with its result', async () => {
    const { db, run } = setup([{ status: 500 }, { text: 'a very private sentence' }])

    await run()

    expect(rows(db)).toEqual([
      expect.objectContaining({ provider: 'p0', model: 'model-0', kind: 'stt', ok: 0 }),
      expect.objectContaining({ provider: 'p1', model: 'model-1', kind: 'stt', ok: 1 }),
    ])
    expect(rows(db).map((row) => row['seconds'])).toEqual([2, 2])
  })

  it('stores no text and no audio', async () => {
    const { db, run } = setup([{ text: 'a very private sentence' }])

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
    const { db, run } = setup(['hang'])
    const controller = new AbortController()
    const running = run(controller.signal)

    controller.abort()
    await running

    expect(rows(db)).toEqual([expect.objectContaining({ ok: 0 })])
  })

  it('records a connection test', async () => {
    const { db, providers } = setup([{ text: 'x' }])

    await providers[0]!.test(new AbortController().signal)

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

  it('follows a provider whose languages change', () => {
    let languages: ('en' | 'bn')[] = ['en']
    const provider = {
      ...createMockProvider(),
      get languages() {
        return languages
      },
    }
    const counted = withUsage(provider, () => 'm', vi.fn())

    languages = ['en', 'bn']

    expect(counted.languages).toEqual(['en', 'bn'])
  })
})

describe('usage totals', () => {
  it('adds up by day and provider', () => {
    const { db, repo } = database()
    repo.add({ ...call, seconds: 2, ok: true, latencyMs: 100 })
    repo.add({ ...call, seconds: 3, ok: false, latencyMs: 300 })
    repo.add({ ...call, provider: 'q', tokens: 40, ok: true, latencyMs: 50 })
    // Midday, so that the local calendar day is the same in every time zone nearby.
    db.exec("UPDATE usage_events SET created_at = '2026-12-30T12:00:00.000Z'")
    db.exec("UPDATE usage_events SET created_at = '2026-12-01T12:00:00.000Z' WHERE provider = 'q'")

    expect(repo.byDayAndProvider('2026-01-01')).toEqual([
      {
        day: '2026-12-01',
        provider: 'q',
        calls: 1,
        failures: 0,
        seconds: 0,
        tokens: 40,
        averageLatencyMs: 50,
      },
      {
        day: '2026-12-30',
        provider: 'p',
        calls: 2,
        failures: 1,
        seconds: 5,
        tokens: 0,
        averageLatencyMs: 200,
      },
    ])
    expect(repo.byDayAndProvider('2026-12-15')).toHaveLength(1)
  })
})
