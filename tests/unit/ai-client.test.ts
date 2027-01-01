import type { GoogleGenAI } from '@google/genai'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { createAiClient } from '../../src/main/ai/client'
import type { UsageEvent } from '../../src/main/providers/usage'

type Create = GoogleGenAI['interactions']['create']
const schema = z.strictObject({ text: z.string().min(1) })
const answer = (output_text: string, status = 'completed') => ({
  status,
  output_text,
  usage: { total_tokens: 42 },
})

function setup(respond: () => Promise<unknown> = async () => answer('{"text":"Hi."}')) {
  const settings = { model: 'model-a', key: 'secret-key' as string | undefined }
  const events: UsageEvent[] = []
  const create = vi.fn<
    (body: Record<string, unknown>, options: { signal: AbortSignal }) => Promise<unknown>
  >(() => respond())
  const client = createAiClient({
    getApiKey: () => settings.key,
    getModel: () => settings.model,
    record: (event) => void events.push(event),
    timeoutMs: 1000,
    connect: () => ({ create: create as unknown as Create }),
  })
  const controller = new AbortController()
  const run = () =>
    client.generate({ system: 'rules', input: 'private words', schema, signal: controller.signal })
  return { settings, events, create, controller, run }
}

afterEach(() => vi.useRealTimers())

describe('AI client', () => {
  it('returns the checked answer, stores nothing at Google and records the tokens', async () => {
    const { create, events, run } = setup()

    await expect(run()).resolves.toEqual({ text: 'Hi.' })

    expect(create.mock.calls[0]?.[0]).toMatchObject({
      model: 'model-a',
      system_instruction: 'rules',
      input: 'private words',
      store: false,
      response_format: { type: 'text', mime_type: 'application/json' },
    })
    expect(events).toMatchObject([
      { provider: 'gemini', model: 'model-a', kind: 'llm', ok: true, tokens: 42 },
    ])
  })

  it('uses a changed model for the next request', async () => {
    const { create, settings, run } = setup()
    await run()
    settings.model = 'model-b'
    await run()

    expect(create.mock.calls.map(([body]) => body['model'])).toEqual(['model-a', 'model-b'])
  })

  it('times out even if the request ignores its signal', async () => {
    vi.useFakeTimers()
    const { create, events, run } = setup(() => new Promise(() => {}))
    const result = expect(run()).rejects.toMatchObject({ kind: 'timeout' })

    await vi.advanceTimersByTimeAsync(1000)

    await result
    expect(create.mock.calls[0]?.[1].signal.aborted).toBe(true)
    expect(events).toMatchObject([{ ok: false }])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('stops when cancelled', async () => {
    const { controller, run } = setup(() => new Promise(() => {}))
    const result = expect(run()).rejects.toMatchObject({ kind: 'cancelled' })
    await Promise.resolve()
    controller.abort()
    await result
  })

  it.each([
    ['not JSON', answer('private words')],
    ['another shape', answer('{"text":1}')],
    ['extra fields', answer('{"text":"Hi.","note":"x"}')],
    ['nothing', answer('')],
    ['a cut off answer', answer('{"text":"Hi."}', 'incomplete')],
  ])('refuses malformed output without a retry or quoting it: %s', async (_name, response) => {
    const { create, run } = setup(async () => response)

    const error = await run().catch((reason: unknown) => reason)

    expect(error).toMatchObject({ kind: 'unknown' })
    expect(String(error)).not.toContain('private words')
    expect(create).toHaveBeenCalledOnce()
  })

  it('keeps only the kind of a service error, and needs a key', async () => {
    const { settings, run, create } = setup(async () => {
      throw Object.assign(new Error('secret-key private words'), { status: 429 })
    })
    const error = await run().catch((reason: unknown) => reason)
    expect(error).toMatchObject({ kind: 'rate_limit' })
    expect(String(error)).not.toMatch(/secret-key|private/)

    settings.key = undefined
    await expect(run()).rejects.toMatchObject({ kind: 'no_key' })
    expect(create).toHaveBeenCalledOnce()
  })
})
