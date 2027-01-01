import { channels, type IpcResult } from '@shared/ipc'
import {
  addProviderSchema,
  endpointSchema,
  type AddProviderResult,
  type ProviderTest,
} from '@shared/providers'
import { DEFAULT_SETTINGS } from '@shared/schemas'
import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { migrations, openDatabase, runMigrations } from '../../src/main/db/client'
import { createProvidersRepo } from '../../src/main/db/repos/providers'
import { registerIpcHandlers } from '../../src/main/ipc-handlers'
import { createProviderCatalog } from '../../src/main/providers/catalog'
import { transcribeWithFallback } from '../../src/main/providers/fallback'
import { createSpeechProviders } from '../../src/main/providers/speech'
import { createSecrets } from '../../src/main/secrets'

vi.mock('../../src/main/providers/dev-key', () => ({ readDevKey: () => undefined }))

const GOOD = 'good-key-1234'
const BAD = 'bad-key-99999'
const CUSTOM = {
  kind: 'custom' as const,
  name: 'My server',
  endpoint: 'https://stt.example.test/v1/',
  model: 'whisper-test',
  key: GOOD,
}

/** Stands in for every speech service: the good key is accepted, any other one is not. */
const fetchMock = vi.fn(async (url: string | URL, init: RequestInit = {}) => {
  const headers = new Headers(init.headers)
  if (!headers.get('authorization')?.endsWith(GOOD)) return new Response('{}', { status: 401 })
  return Response.json({ text: `answer from ${new URL(url).host}` })
})

beforeEach(() => vi.stubGlobal('fetch', fetchMock))
afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockClear()
})

const flip = (data: Buffer) => Buffer.from(data.map((byte) => byte ^ 0x5a))

function setup({ available = true } = {}) {
  const db = openDatabase(':memory:')
  const repo = createProvidersRepo(db)
  const secrets = createSecrets(
    db,
    {
      isAsyncEncryptionAvailable: async () => available,
      encryptStringAsync: async (text) => flip(Buffer.from(text)),
      decryptStringAsync: async (blob) => ({
        result: flip(blob).toString(),
        shouldReEncrypt: false,
      }),
    },
    { warn: vi.fn() },
  )
  const speech = createSpeechProviders({
    app: { isPackaged: true, getAppPath: () => 'unused' },
    getSettings: () => DEFAULT_SETTINGS,
    list: repo.list,
    secrets,
  })
  const catalog = createProviderCatalog({ repo, secrets, speech, updateSettings: vi.fn() })
  const handlers = new Map<string, (event: unknown, payload: unknown) => unknown>()
  registerIpcHandlers({ handle: (name, handler) => void handlers.set(name, handler as never) }, {
    providers: catalog,
    secrets,
    overlayContents: () => undefined,
    editContents: () => undefined,
    editAction: vi.fn(),
  } as never)
  const invoke = async <T>(name: string, payload: unknown) =>
    (await handlers.get(name)?.({}, payload)) as IpcResult<T>
  const addCustom = async () => {
    await catalog.add(addProviderSchema.parse(CUSTOM))
    return repo.list().at(-1)!.id
  }
  const transcribe = () =>
    transcribeWithFallback(speech.chain(), {
      audio: Buffer.from('audio'),
      mime: 'audio/wav',
      signal: new AbortController().signal,
    })
  return { db, repo, secrets, speech, catalog, invoke, addCustom, transcribe }
}

const ids = (list: { id: string }[]) => list.map(({ id }) => id)

describe('provider list', () => {
  it('starts with the built-in providers, without keys', async () => {
    const list = await setup().catalog.list()

    expect(ids(list)).toEqual(['gemini', 'deepgram', 'openai'])
    expect(list.every(({ enabled, hasKey }) => enabled && !hasKey)).toBe(true)
    expect(list.map(({ languages }) => languages)).toEqual([['en', 'bn'], ['en', 'bn'], ['en']])
  })

  it('keeps a key saved before the list existed', () => {
    const db = new Database(':memory:')
    runMigrations(db, migrations.slice(0, 5))
    db.prepare("INSERT INTO providers (id, encrypted_key) VALUES ('openai', ?)").run(
      Buffer.from('blob'),
    )

    runMigrations(db)

    expect(db.prepare("SELECT * FROM providers WHERE id = 'openai'").get()).toMatchObject({
      encrypted_key: Buffer.from('blob'),
      name: 'OpenAI',
      position: 2,
    })
  })

  it('shows an auth error for a wrong key and a success for a correct one', async () => {
    const { secrets, invoke } = setup()
    const test = () => invoke<ProviderTest>(channels.providersTest.name, { providerId: 'openai' })

    await expect(test()).resolves.toEqual({ ok: true, data: { ok: false, reason: 'no_key' } })
    await secrets.setKey('openai', BAD)
    await expect(test()).resolves.toEqual({ ok: true, data: { ok: false, reason: 'auth' } })
    await secrets.setKey('openai', GOOD)
    await expect(test()).resolves.toEqual({ ok: true, data: { ok: true } })
  })

  it('ends a test that never answers', async () => {
    const { repo, secrets, speech } = setup()
    await secrets.setKey('openai', GOOD)
    fetchMock.mockImplementationOnce(() => new Promise(() => {}))
    const catalog = createProviderCatalog({
      repo,
      secrets,
      speech,
      updateSettings: vi.fn(),
      timeoutMs: 20,
    })

    await expect(catalog.test('openai')).resolves.toEqual({ ok: false, reason: 'timeout' })
  })

  it('lets the new first provider answer after a reorder', async () => {
    const { catalog, secrets, addCustom, transcribe } = setup()
    const custom = await addCustom()
    await secrets.setKey('openai', GOOD)

    await expect(transcribe()).resolves.toMatchObject({ ok: true, providerId: 'openai' })
    await catalog.reorder([custom, 'gemini', 'deepgram', 'openai'])

    await expect(transcribe()).resolves.toMatchObject({
      ok: true,
      providerId: custom,
      text: 'answer from stt.example.test',
    })
  })

  it('skips a provider that is turned off', async () => {
    const { catalog, secrets, transcribe } = setup()
    await secrets.setKey('openai', GOOD)

    await catalog.setEnabled('openai', false)

    const result = await transcribe()
    expect(result.ok).toBe(false)
    expect(result.skipped).toContainEqual({ providerId: 'openai', reason: 'disabled' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends a custom provider only to its own address, without following redirects', async () => {
    const { catalog, addCustom } = setup()
    const custom = await addCustom()

    await catalog.test(custom)

    const [url, init] = fetchMock.mock.calls[0]!
    expect(String(url)).toBe('https://stt.example.test/v1/models')
    expect(init).toMatchObject({ redirect: 'error' })
  })

  it('removes a provider together with its key, and can add a built-in one again', async () => {
    const { db, catalog, secrets } = setup()
    await secrets.setKey('gemini', GOOD)

    await expect(catalog.remove('gemini').then(ids)).resolves.toEqual(['deepgram', 'openai'])
    const blobs = db.prepare('SELECT count(encrypted_key) FROM providers').pluck().get()
    expect(blobs).toBe(0)

    await catalog.add({ kind: 'gemini' })
    await expect(catalog.list().then(ids)).resolves.toEqual(['deepgram', 'openai', 'gemini'])
  })

  it('refuses a second copy of a built-in provider', async () => {
    await expect(setup().catalog.add({ kind: 'openai' })).resolves.toMatchObject({ saved: false })
  })

  it('adds nothing when the key cannot be encrypted', async () => {
    const { repo, invoke } = setup({ available: false })

    const result = await invoke<AddProviderResult>(channels.providersAdd.name, CUSTOM)

    expect(result).toMatchObject({ ok: true, data: { saved: false } })
    expect(repo.list()).toHaveLength(3)
  })

  it('never answers with a key', async () => {
    const { invoke } = setup()

    const added = await invoke(channels.providersAdd.name, CUSTOM)
    const listed = await invoke(channels.providersList.name, {})

    expect(listed).toMatchObject({ ok: true })
    expect(JSON.stringify([added, listed])).not.toContain(GOOD)
    expect(JSON.stringify(listed)).toContain('"last4":"1234"')
  })

  it.each([
    ['a missing name', ['gemini', 'deepgram']],
    ['a repeated name', ['gemini', 'gemini', 'openai']],
    ['an unknown name', ['gemini', 'deepgram', 'other']],
  ])('rejects an order with %s and keeps the old one', async (_name, order) => {
    const { invoke, catalog } = setup()

    await expect(invoke(channels.providersReorder.name, { ids: order })).resolves.toMatchObject({
      ok: false,
    })
    await expect(catalog.list().then(ids)).resolves.toEqual(['gemini', 'deepgram', 'openai'])
  })
})

describe('custom provider address', () => {
  it.each(['https://api.example.test/v1', 'http://localhost:8000/v1', 'http://127.0.0.1/v1'])(
    'accepts %s',
    (address) => expect(endpointSchema.safeParse(address).success).toBe(true),
  )

  it.each([
    'http://api.example.test/v1',
    'https://user:pass@example.test/v1',
    'https://example.test/v1?key=x',
    'file:///c:/keys',
    'example.test',
  ])('refuses %s', (address) => expect(endpointSchema.safeParse(address).success).toBe(false))
})
