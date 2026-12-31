import { OPENAI_MAX_BYTES } from '@shared/constants'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDeepgramProvider } from '../../src/main/providers/deepgram'
import { transcribeWithFallback } from '../../src/main/providers/fallback'
import { createMockProvider } from '../../src/main/providers/mock'
import { createOpenAIProvider } from '../../src/main/providers/openai'
import type { STTProvider } from '../../src/main/providers/types'

const KEY = 'test-key-not-real'
const AUDIO = Buffer.from('RIFF-fake-audio')

const deepgram = (key: string | undefined = KEY, model = 'nova-3') =>
  createDeepgramProvider({ getApiKey: () => key, getModel: () => model })
const openai = (key: string | undefined = KEY) =>
  createOpenAIProvider({ getApiKey: () => key, getModel: () => 'openai-test-model' })

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const deepgramAnswer = (transcript: string, languages?: string[]) =>
  json({ results: { channels: [{ alternatives: [{ transcript, languages }] }] } })

/** Replaces the network and records every request. */
function mockHttp(handle: (request: Request) => Response | Promise<Response>) {
  const calls: Request[] = []
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init)
    calls.push(request.clone())
    return handle(request)
  })
  return calls
}

const transcribe = (provider: STTProvider, lang?: 'en' | 'bn', audio = AUDIO) =>
  provider.transcribe(audio, 'audio/wav', { lang, signal: new AbortController().signal })

const chain = (...providers: STTProvider[]) =>
  providers.map((provider) => ({ id: provider.id, enabled: true, hasKey: true, provider }))

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Deepgram speech provider', () => {
  it('sends the audio and returns the text', async () => {
    const calls = mockHttp(() => deepgramAnswer('  আমি যাচ্ছি \n'))

    await expect(transcribe(deepgram(), 'bn')).resolves.toEqual({ text: 'আমি যাচ্ছি' })

    const [call] = calls
    const url = new URL(call!.url)
    expect(url.origin + url.pathname).toBe('https://api.deepgram.com/v1/listen')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      model: 'nova-3',
      smart_format: 'true',
      mip_opt_out: 'true',
      language: 'bn',
    })
    expect(call!.headers.get('authorization')).toBe(`Token ${KEY}`)
    expect(call!.headers.get('content-type')).toBe('audio/wav')
    expect(Buffer.from(await call!.arrayBuffer())).toEqual(AUDIO)
  })

  it('uses the multilingual mode without a language hint and reports one language', async () => {
    const calls = mockHttp(() => deepgramAnswer('hello', ['en']))
    await expect(transcribe(deepgram())).resolves.toEqual({ text: 'hello', lang: 'en' })
    expect(new URL(calls[0]!.url).searchParams.get('language')).toBe('multi')
  })

  it('reports no language for mixed speech', async () => {
    mockHttp(() => deepgramAnswer('hello', ['bn', 'en']))
    await expect(transcribe(deepgram())).resolves.toEqual({ text: 'hello' })
  })

  it('has no Bangla with an older model and detects the language instead', async () => {
    const calls = mockHttp(() => deepgramAnswer('hello'))
    const older = deepgram(KEY, 'nova-2')

    expect(older.languages).toEqual(['en'])
    await expect(transcribe(older, 'bn')).rejects.toMatchObject({ kind: 'unsupported' })
    expect(calls).toHaveLength(0)

    await transcribe(older)
    expect(new URL(calls[0]!.url).searchParams.get('detect_language')).toBe('true')
  })

  it('tests the key with a project lookup', async () => {
    const calls = mockHttp(() => json({ projects: [] }))
    await deepgram().test(new AbortController().signal)
    expect(calls[0]?.method).toBe('GET')
    expect(calls[0]?.url).toBe('https://api.deepgram.com/v1/projects')
  })
})

describe('OpenAI speech provider', () => {
  it('uploads the audio and returns the text', async () => {
    const calls = mockHttp(() => json({ text: ' hello ', languages: [{ code: 'en' }] }))

    await expect(transcribe(openai(), 'en')).resolves.toEqual({ text: 'hello', lang: 'en' })

    const [call] = calls
    expect(call!.url).toBe('https://api.openai.com/v1/audio/transcriptions')
    expect(call!.headers.get('authorization')).toBe(`Bearer ${KEY}`)
    const form = await call!.formData()
    expect(form.get('model')).toBe('openai-test-model')
    expect(form.getAll('languages[]')).toEqual(['en'])
    expect(form.get('file')).toMatchObject({ name: 'audio.wav', size: AUDIO.byteLength })
  })

  it('refuses Bangla and audio over the size limit without a request', async () => {
    const calls = mockHttp(() => json({ text: 'x' }))
    await expect(transcribe(openai(), 'bn')).rejects.toMatchObject({ kind: 'unsupported' })
    const large = Buffer.alloc(OPENAI_MAX_BYTES + 1)
    await expect(transcribe(openai(), 'en', large)).rejects.toMatchObject({ kind: 'unsupported' })
    expect(calls).toHaveLength(0)
  })

  it('tests the key with a model lookup', async () => {
    const calls = mockHttp(() => json({ id: 'openai-test-model' }))
    await openai().test(new AbortController().signal)
    expect(calls[0]?.url).toBe('https://api.openai.com/v1/models/openai-test-model')
  })
})

describe.each([
  ['deepgram', deepgram, () => deepgramAnswer('  ')],
  ['openai', openai, () => json({ text: '  ' })],
])('%s failures', (_id, create, emptyAnswer) => {
  it.each([
    [401, 'auth'],
    [429, 'rate_limit'],
    [500, 'unknown'],
    [503, 'unknown'],
  ])('maps HTTP %i to %s without retrying', async (status, kind) => {
    const calls = mockHttp(() => json({ error: `bad ${KEY}` }, status))

    const error = (await transcribe(create()).catch((e: unknown) => e)) as Error

    expect(error).toMatchObject({ name: 'ProviderError', kind })
    expect(`${error.message} ${error.stack}`).not.toContain(KEY)
    expect(calls).toHaveLength(1)
  })

  it('is ended by the fallback timeout and aborts the request', async () => {
    let aborted = false
    mockHttp(
      ({ signal }) =>
        new Promise<never>((_, reject) => {
          signal.addEventListener('abort', () => {
            aborted = true
            reject(signal.reason as Error)
          })
        }),
    )

    const result = await transcribeWithFallback(chain(create()), {
      audio: AUDIO,
      mime: 'audio/wav',
      signal: new AbortController().signal,
      timeoutMs: 100,
    })

    expect(result).toMatchObject({ ok: false, kind: 'timeout' })
    expect(aborted).toBe(true)
  })

  it('returns empty text for silence, but fails on an unreadable answer', async () => {
    mockHttp(emptyAnswer)
    await expect(transcribe(create())).resolves.toMatchObject({ text: '' })
    mockHttp(() => new Response('<html>'))
    await expect(transcribe(create())).rejects.toMatchObject({ kind: 'unknown' })
  })

  it('reports a missing key without a request', async () => {
    const calls = mockHttp(emptyAnswer)
    await expect(create('').test(new AbortController().signal)).rejects.toMatchObject({
      kind: 'auth',
    })
    await expect(transcribe(create(''))).rejects.toMatchObject({ kind: 'auth' })
    expect(calls).toHaveLength(0)
  })
})

describe('Bangla audio', () => {
  it('skips a provider without Bangla', async () => {
    const calls = mockHttp(() => deepgramAnswer('আমি'))
    const english = createMockProvider({ id: 'english-only', languages: ['en'] })

    const result = await transcribeWithFallback(chain(english, openai(), deepgram()), {
      audio: AUDIO,
      mime: 'audio/wav',
      lang: 'bn',
      signal: new AbortController().signal,
    })

    expect(result).toMatchObject({
      ok: true,
      providerId: 'deepgram',
      skipped: [
        { providerId: 'english-only', reason: 'unsupported_language' },
        { providerId: 'openai', reason: 'unsupported_language' },
      ],
    })
    expect(english.calls).toHaveLength(0)
    expect(calls).toHaveLength(1)
  })
})
