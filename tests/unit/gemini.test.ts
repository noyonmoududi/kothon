import { GEMINI_INLINE_MAX_BYTES } from '@shared/constants'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readDevKey } from '../../src/main/providers/dev-key'
import { transcribeWithFallback } from '../../src/main/providers/fallback'
import { createGeminiProvider } from '../../src/main/providers/gemini'

const KEY = 'test-key-not-real'
const AUDIO = Buffer.from('RIFF-fake-audio')

const gemini = (key: string | undefined = KEY) =>
  createGeminiProvider({ getApiKey: () => key, getModel: () => 'gemini-test-model' })

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  })

const answer = (text: string) =>
  json({
    id: 'i1',
    status: 'completed',
    steps: [{ type: 'model_output', content: [{ type: 'text', text }] }],
  })

interface Call {
  url: string
  method: string
  body: string
}

/** Replaces the network. Every request the SDK makes is recorded. */
function mockHttp(handle: (call: Call, signal: AbortSignal) => Response | Promise<Response>) {
  const calls: Call[] = []
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init)
    const call = { url: request.url, method: request.method, body: await request.clone().text() }
    calls.push(call)
    return handle(call, request.signal)
  })
  return calls
}

const transcribe = (audio = AUDIO, signal = new AbortController().signal, lang?: 'bn') =>
  gemini().transcribe(audio, 'audio/wav', { lang, signal })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Gemini speech provider', () => {
  it('sends the audio inline and returns the text', async () => {
    const calls = mockHttp(() => answer('  আমি যাচ্ছি \n'))

    await expect(transcribe(AUDIO, undefined, 'bn')).resolves.toEqual({ text: 'আমি যাচ্ছি' })

    expect(calls).toHaveLength(1)
    expect(calls[0]?.url).toContain('/v1beta/interactions')
    expect(calls[0]?.url).not.toContain(KEY)
    expect(JSON.parse(calls[0]!.body)).toMatchObject({
      model: 'gemini-test-model',
      store: false,
      input: [{ type: 'audio', mime_type: 'audio/wav', data: AUDIO.toString('base64') }],
      generation_config: {
        transcription_config: { mode: 'verbatim', language_codes: ['bn-BD'] },
      },
    })
  })

  it('leaves the language to the model when none is asked for', async () => {
    const calls = mockHttp(() => answer('hello'))
    await transcribe()
    expect(calls[0]?.body).not.toContain('language_codes')
  })

  it.each([
    [401, 'auth'],
    [403, 'auth'],
    [429, 'rate_limit'],
    [500, 'unknown'],
    [503, 'unknown'],
  ])('maps HTTP %i to %s without retrying', async (status, kind) => {
    const calls = mockHttp(() => json({ error: { code: status, message: 'no' } }, status))

    await expect(transcribe()).rejects.toMatchObject({ name: 'ProviderError', kind })
    expect(calls).toHaveLength(1)
  })

  it('reads an invalid key answered with 400 as an auth failure', async () => {
    mockHttp(() => json({ error: { code: 400, message: 'API key not valid.' } }, 400))
    await expect(transcribe()).rejects.toMatchObject({ kind: 'auth' })
  })

  it('returns empty text for silence, but fails on an unfinished answer', async () => {
    mockHttp(() => answer('  '))
    await expect(transcribe()).resolves.toEqual({ text: '' })
    mockHttp(() => json({ id: 'i1', status: 'completed', steps: [] }))
    await expect(transcribe()).resolves.toEqual({ text: '' })
    mockHttp(() => json({ id: 'i1', status: 'incomplete', steps: [] }))
    await expect(transcribe()).rejects.toMatchObject({ kind: 'unknown' })
  })

  it('is ended by the fallback timeout and aborts the request', async () => {
    let aborted = false
    mockHttp(
      (_call, signal) =>
        new Promise<never>((_, reject) => {
          signal.addEventListener('abort', () => {
            aborted = true
            reject(signal.reason as Error)
          })
        }),
    )

    const result = await transcribeWithFallback(
      [{ id: 'gemini', enabled: true, hasKey: true, provider: gemini() }],
      { audio: AUDIO, mime: 'audio/wav', signal: new AbortController().signal, timeoutMs: 100 },
    )

    expect(result).toMatchObject({ ok: false, kind: 'timeout' })
    expect(aborted).toBe(true)
  })

  it('uploads oversized audio through the Files API and deletes it afterwards', async () => {
    const calls = mockHttp(({ url, method }) => {
      if (method === 'DELETE') return json({})
      if (url.includes('/interactions')) return answer('long talk')
      const file = { name: 'files/abc', uri: 'https://files.test/abc', mimeType: 'audio/wav' }
      if (url.includes('upload_id')) {
        return json({ file }, 200, { 'x-goog-upload-status': 'final' })
      }
      return json({}, 200, { 'x-goog-upload-url': 'https://upload.test/?upload_id=1' })
    })

    const large = Buffer.alloc(GEMINI_INLINE_MAX_BYTES + 1)
    await expect(transcribe(large)).resolves.toEqual({ text: 'long talk' })

    const interaction = calls.find((call) => call.url.includes('/interactions'))
    expect(JSON.parse(interaction!.body)).toMatchObject({
      input: [{ type: 'audio', uri: 'https://files.test/abc' }],
    })
    expect(interaction!.body.length).toBeLessThan(1000)
    await vi.waitFor(() =>
      expect(calls.some((c) => c.method === 'DELETE' && c.url.includes('files/abc'))).toBe(true),
    )
  })

  it('never puts the key in an error or on the console', async () => {
    const output = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) =>
      vi.spyOn(console, level).mockImplementation(() => {}),
    )
    mockHttp(() => json({ error: { code: 401, message: `bad key ${KEY}` } }, 401))

    const error = (await transcribe().catch((e: unknown) => e)) as Error

    expect(`${error.message} ${error.stack} ${JSON.stringify(error)}`).not.toContain(KEY)
    expect(error.cause).toBeUndefined()
    expect(JSON.stringify(output.flatMap((spy) => spy.mock.calls))).not.toContain(KEY)
  })

  it('tests the key with a model lookup', async () => {
    const calls = mockHttp(() => json({ name: 'models/gemini-test-model' }))
    await gemini().test(new AbortController().signal)
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ method: 'GET' })
    expect(calls[0]?.url).toContain('/v1beta/models/gemini-test-model')
  })

  it('reports a failed test and a missing key as typed errors', async () => {
    const calls = mockHttp(() => json({ error: { code: 403, message: 'no' } }, 403))
    await expect(gemini().test(new AbortController().signal)).rejects.toMatchObject({
      kind: 'auth',
    })
    await expect(gemini('').test(new AbortController().signal)).rejects.toMatchObject({
      kind: 'auth',
    })
    expect(calls).toHaveLength(1)
  })
})

describe('development key', () => {
  const app = (isPackaged: boolean) => ({ isPackaged, getAppPath: () => '/app' })

  it('is read from the env file when running from source', () => {
    expect(readDevKey(app(false), 'GEMINI_API_KEY', () => `GEMINI_API_KEY=${KEY}\n`)).toBe(KEY)
  })

  it('is never read by an installed app', () => {
    const read = vi.fn(() => `GEMINI_API_KEY=${KEY}`)
    expect(readDevKey(app(true), 'GEMINI_API_KEY', read)).toBeUndefined()
    expect(read).not.toHaveBeenCalled()
  })

  it('is absent without a file or a value', () => {
    const missing = () => {
      throw new Error('ENOENT')
    }
    expect(readDevKey(app(false), 'GEMINI_API_KEY', missing)).toBeUndefined()
    expect(readDevKey(app(false), 'GEMINI_API_KEY', () => 'GEMINI_API_KEY=')).toBeUndefined()
  })
})
