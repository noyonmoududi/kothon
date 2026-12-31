import { DEFAULT_SETTINGS, type Settings } from '@shared/schemas'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { openDatabase } from '../../src/main/db/client'
import { createProvidersRepo } from '../../src/main/db/repos/providers'
import { createSettingsRepo } from '../../src/main/db/repos/settings'
import { createProviderCatalog } from '../../src/main/providers/catalog'
import { createSpeechProviders } from '../../src/main/providers/speech'

vi.mock('../../src/main/providers/dev-key', () => ({ readDevKey: () => undefined }))

afterEach(() => void vi.unstubAllGlobals())

/** Every built-in provider plus a custom one, with keys, on real repositories. */
function setup() {
  const db = openDatabase(':memory:')
  const repo = createProvidersRepo(db)
  repo.add({
    id: 'custom-1',
    kind: 'custom',
    name: 'My server',
    model: 'first-model',
    endpoint: 'https://stt.example.test/v1',
  })
  const settings = createSettingsRepo(db, { warn: vi.fn() })
  const secrets = {
    hasKey: () => true,
    getKey: async () => 'test-key-not-real',
    status: async () => ({ hasKey: true, last4: 'real' }),
    setKey: vi.fn(),
  }
  const speech = createSpeechProviders({
    app: { isPackaged: true, getAppPath: () => 'unused' },
    getSettings: settings.get,
    list: repo.list,
    secrets,
  })
  const catalog = createProviderCatalog({
    repo,
    secrets,
    speech,
    updateSettings: settings.update,
  })
  const provider = (id: string) => speech.chain().find((each) => each.id === id)!.provider
  return { catalog, settings, provider }
}

/** Answers every request the same way and keeps what was asked for. */
function mockHttp(status: number, body: unknown) {
  const requests: string[] = []
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init)
    requests.push(`${request.url} ${await request.text()}`)
    return Response.json(body, { status })
  })
  return requests
}

const transcribe = (provider: ReturnType<ReturnType<typeof setup>['provider']>) =>
  provider.transcribe(Buffer.from('audio'), 'audio/wav', {
    signal: new AbortController().signal,
  })

const MODEL_KEYS = {
  gemini: 'geminiSttModel',
  deepgram: 'deepgramSttModel',
  openai: 'openaiSttModel',
} as const satisfies Record<string, keyof Settings>

describe('models', () => {
  it('have defaults for text AI, Live and embeddings', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({
      textModel: 'gemini-3.5-flash-lite',
      liveModel: 'gemini-live-1',
      embeddingModel: 'gemini-embedding-2',
    })
  })

  it.each(['gemini', 'deepgram', 'openai', 'custom-1'])(
    '%s uses a changed model in its next request',
    async (id) => {
      const { catalog, provider } = setup()
      const before = provider(id)
      const requests = mockHttp(500, {})

      await catalog.setModel(id, 'changed-model')
      // Both the provider built before the change and a new one.
      for (const each of [before, provider(id)]) await transcribe(each).catch(() => {})

      expect(requests).toHaveLength(2)
      for (const request of requests) expect(request).toContain('changed-model')
    },
  )

  it('stores a built-in model as a setting and shows it in the list', async () => {
    const { catalog, settings } = setup()

    for (const [id, key] of Object.entries(MODEL_KEYS)) {
      const list = await catalog.setModel(id, `${id}-changed`)
      expect(settings.get()[key]).toBe(`${id}-changed`)
      expect(list.find((each) => each.id === id)?.model).toBe(`${id}-changed`)
    }
  })

  it.each([
    ['gemini', 404, 'models/nope is not found'],
    ['deepgram', 400, 'Bad Request: Model not found'],
    ['openai', 404, 'The model `nope` does not exist'],
    ['custom-1', 400, 'Invalid model'],
  ])('%s reports a rejected model name as a model error', async (id, status, message) => {
    const { catalog, provider } = setup()
    await catalog.setModel(id, 'nope')
    mockHttp(status, { error: { code: status, message } })

    await expect(transcribe(provider(id))).rejects.toMatchObject({ kind: 'model' })
  })

  it('reports a rejected model in the connection test', async () => {
    const { catalog } = setup()
    mockHttp(404, { error: { message: 'The model `nope` does not exist' } })

    await expect(catalog.test('openai')).resolves.toEqual({ ok: false, reason: 'model' })
    await expect(catalog.test('gemini')).resolves.toEqual({ ok: false, reason: 'model' })
  })

  it('does not blame the model for another error', async () => {
    const { provider } = setup()
    mockHttp(404, { error: { message: 'Not found' } })

    await expect(transcribe(provider('custom-1'))).rejects.toMatchObject({ kind: 'unknown' })
  })
})
