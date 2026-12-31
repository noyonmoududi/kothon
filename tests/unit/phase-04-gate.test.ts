/** Phase 04 gate: cases the feature tests left open, and the bugs found there. */
import { DICTATION_MESSAGES, MAX_RECORDING_MS, RECORDING_MESSAGES } from '@shared/constants'
import type { NewDictation } from '@shared/history'
import type { OverlayView } from '@shared/overlay'
import { DEFAULT_SETTINGS } from '@shared/schemas'
import { endpointSchema } from '@shared/providers'
import { apiKeySchema } from '@shared/secrets'
import { encodeWav } from '@shared/wav'
import type { BrowserWindow } from 'electron'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { openDatabase, resetDatabase } from '../../src/main/db/client'
import { createDictationsRepo } from '../../src/main/db/repos/dictations'
import { createProvidersRepo } from '../../src/main/db/repos/providers'
import { createSettingsRepo } from '../../src/main/db/repos/settings'
import type { Inserter } from '../../src/main/insert/insert'
import { createOverlay, type OverlayDeps } from '../../src/main/overlay'
import { createPipeline } from '../../src/main/pipeline'
import { createProviderCatalog } from '../../src/main/providers/catalog'
import { createMockProvider, type MockBehavior } from '../../src/main/providers/mock'
import { createRegistry } from '../../src/main/providers/registry'
import { createSpeechProviders } from '../../src/main/providers/speech'
import { createRecording } from '../../src/main/recording'
import { createSecrets } from '../../src/main/secrets'

vi.mock('../../src/main/providers/dev-key', () => ({ readDevKey: () => undefined }))

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const wav = () => encodeWav([new Float32Array(16_000)])

/** The real overlay, pipeline and recording, with a fake window, provider and inserter. */
function app({ showOverlay = true } = {}) {
  vi.useFakeTimers()
  const settings = { ...DEFAULT_SETTINGS, showOverlay }
  let visible = false
  const sent: unknown[] = []
  const window = {
    isDestroyed: () => false,
    isVisible: () => visible,
    setBounds: () => {},
    showInactive: () => (visible = true),
    hide: () => (visible = false),
    webContents: {
      send: (channel: string, payload: unknown) => {
        if (channel.includes('overlay')) sent.push(payload)
      },
      isCrashed: () => false,
      once: (_event: string, loaded: () => void) => queueMicrotask(loaded),
    },
  }
  const overlay = createOverlay({
    createWindow: () => window as unknown as BrowserWindow,
    screen: {
      getCursorScreenPoint: () => ({ x: 0, y: 0 }),
      getDisplayNearestPoint: () =>
        ({ workArea: { x: 0, y: 0, width: 1920, height: 1040 } }) as ReturnType<
          OverlayDeps['screen']['getDisplayNearestPoint']
        >,
    },
    isEnabled: () => settings.showOverlay,
  })
  let answer: MockBehavior = { text: 'hello' }
  const provider = createMockProvider({ behavior: () => answer })
  const saved: NewDictation[] = []
  const insert = vi.fn<Inserter['insert']>(async () => ({ ok: true, method: 'pasted' }))
  const recording = createRecording({
    overlay,
    foregroundWindow: () => 7n,
    audioInput: () => ({ microphone: null, echoCancellation: true }),
    pipeline: createPipeline({
      chain: () => createRegistry([provider]).chain([{ id: 'mock', enabled: true, hasKey: true }]),
      getSettings: () => settings,
      ai: { generate: vi.fn() },
      inserter: { insert },
      save: (record) => void saved.push(record),
      log: { warn: vi.fn() },
    }),
  })
  overlay.prepare()
  let id = 0
  const flush = () => vi.advanceTimersByTimeAsync(0)
  return {
    settings,
    provider,
    saved,
    insert,
    recording,
    answer: (next: MockBehavior) => void (answer = next),
    visible: () => visible,
    lastView: () => sent.filter(Boolean).at(-1) as NonNullable<OverlayView> | undefined,
    async finish(usedDefault = false) {
      recording.complete(++id, wav(), usedDefault)
      await flush()
    },
    async dictate(usedDefault = false) {
      await flush()
      recording.dictation.press()
      vi.advanceTimersByTime(1000)
      recording.dictation.press()
      await this.finish(usedDefault)
    },
  }
}

describe('P04-F05 language setting', () => {
  it('changes the next dictation without a restart', async () => {
    const kothon = app()

    await kothon.dictate()
    kothon.settings.language = 'bn'
    await kothon.dictate()
    kothon.settings.language = 'en'
    await kothon.dictate()

    expect(kothon.provider.calls.map(({ lang }) => lang)).toEqual([undefined, 'bn', 'en'])
  })
})

describe('P04-F06 overlay off', () => {
  it('still shows a failure', async () => {
    const kothon = app({ showOverlay: false })
    kothon.insert.mockResolvedValueOnce({ ok: false, error: 'clipboard' })

    await kothon.dictate()

    expect(kothon.visible()).toBe(true)
    expect(kothon.lastView()).toMatchObject({
      state: 'error',
      message: DICTATION_MESSAGES.clipboard,
    })
  })

  it('BUG-035 says that the recording stopped at the length limit', async () => {
    const kothon = app({ showOverlay: false })
    kothon.recording.dictation.press()
    await vi.advanceTimersByTimeAsync(MAX_RECORDING_MS)

    await kothon.finish()

    expect(kothon.visible()).toBe(true)
    expect(kothon.lastView()?.message).toContain(RECORDING_MESSAGES.limit)
  })

  it('BUG-042 says that the recording stopped at the limit when it then failed', async () => {
    const kothon = app()
    kothon.insert.mockResolvedValueOnce({ ok: false, error: 'clipboard' })
    kothon.settings.historyEnabled = false
    kothon.recording.dictation.press()
    await vi.advanceTimersByTimeAsync(MAX_RECORDING_MS)
    await kothon.finish()

    kothon.recording.retry()
    await vi.advanceTimersByTimeAsync(0)

    expect(kothon.lastView()?.message).toContain(RECORDING_MESSAGES.limit)
  })

  it('BUG-042 says it with a failure that leaves the shortened text in the history', async () => {
    const kothon = app()
    kothon.insert.mockResolvedValueOnce({ ok: false, error: 'clipboard' })
    kothon.recording.dictation.press()
    await vi.advanceTimersByTimeAsync(MAX_RECORDING_MS)

    await kothon.finish()

    expect(kothon.lastView()).toMatchObject({
      state: 'error',
      message: `${DICTATION_MESSAGES.clipboard} ${RECORDING_MESSAGES.limit}`,
    })
  })

  it('BUG-042 gives the notes with a successful retry, even with the overlay off', async () => {
    const kothon = app({ showOverlay: false })
    kothon.answer({ status: 500 })
    kothon.recording.dictation.press()
    await vi.advanceTimersByTimeAsync(MAX_RECORDING_MS)
    await kothon.finish(true)
    expect(kothon.lastView()).toMatchObject({ state: 'error', retry: true })

    kothon.answer({ text: 'hello' })
    kothon.recording.retry()
    await vi.advanceTimersByTimeAsync(0)

    expect(kothon.visible()).toBe(true)
    expect(kothon.lastView()).toMatchObject({
      state: 'done',
      message: `${RECORDING_MESSAGES.limit} ${RECORDING_MESSAGES.defaultMicrophone}`,
    })
  })

  it('BUG-042 keeps the note when a short tap covers the failure', async () => {
    const kothon = app()
    kothon.answer({ status: 500 })
    kothon.recording.dictation.press()
    await vi.advanceTimersByTimeAsync(MAX_RECORDING_MS)
    await kothon.finish()

    kothon.recording.dictation.press()
    kothon.recording.dictation.press()
    await kothon.finish()
    kothon.answer({ text: 'hello' })
    kothon.recording.retry()
    await vi.advanceTimersByTimeAsync(0)

    expect(kothon.lastView()?.message).toBe(RECORDING_MESSAGES.limit)
  })

  it('BUG-042 does not carry the note into the next dictation', async () => {
    const kothon = app()
    kothon.answer({ status: 500 })
    kothon.recording.dictation.press()
    await vi.advanceTimersByTimeAsync(MAX_RECORDING_MS)
    await kothon.finish()

    kothon.answer({ text: 'hello' })
    await kothon.dictate()

    expect(kothon.lastView()).toMatchObject({ state: 'done', message: 'Hello' })
  })

  it('BUG-035 says that the default microphone was used', async () => {
    const kothon = app({ showOverlay: false })

    await kothon.dictate(true)

    expect(kothon.lastView()?.message).toContain(RECORDING_MESSAGES.defaultMicrophone)
  })
})

describe('P04-F06 clear all data', () => {
  it('BUG-038 keeps a dictation in its post-paste wait out of the history', async () => {
    const kothon = app()
    kothon.insert.mockImplementationOnce(async () => {
      // What `clearAllData` does, while the inserter waits to restore the clipboard.
      kothon.recording.forget()
      kothon.saved.length = 0
      return { ok: true, method: 'pasted' }
    })

    await kothon.dictate()

    expect(kothon.saved).toEqual([])
  })

  it('still saves a pasted dictation that is only cancelled', async () => {
    const kothon = app()
    kothon.insert.mockImplementationOnce(async () => {
      kothon.recording.cancel()
      return { ok: true, method: 'pasted' }
    })

    await kothon.dictate()

    expect(kothon.saved).toHaveLength(1)
  })

  it('works on a path with spaces and non-ASCII characters', () => {
    const root = mkdtempSync(join(tmpdir(), 'kothon-'))
    const folder = join(root, 'ডেটা folder é 🎤')
    mkdirSync(folder)
    const db = openDatabase(join(folder, 'kothon.db'))
    try {
      const settings = createSettingsRepo(db, { warn: vi.fn() })
      settings.update({ theme: 'dark' })
      resetDatabase(db)
      expect(settings.get().theme).toBe('system')
    } finally {
      db.close()
      rmSync(root, { recursive: true, force: true })
    }
  })
})

describe('P04-F06 deleted history leaves the files', () => {
  const MARKER = 'private-sentence-to-delete'

  /** Saves a row, deletes it, closes the app's database and reads every file it left. */
  function bytesAfter(erase: (repo: ReturnType<typeof createDictationsRepo>) => void): string {
    const folder = mkdtempSync(join(tmpdir(), 'kothon-erase-'))
    const db = openDatabase(join(folder, 'kothon.db'))
    try {
      const repo = createDictationsRepo(db)
      const record = { mode: 'dictation', providerId: 'gemini', source: 'hotkey' } as const
      repo.add({ ...record, text: MARKER, rawText: MARKER })
      // On disk before it is deleted, as it would be after a while.
      db.pragma('wal_checkpoint(TRUNCATE)')
      erase(repo)
      expect(repo.list({ query: '', limit: 10 }).total).toBe(0)
      db.close()
      return readdirSync(folder)
        .map((name) => readFileSync(join(folder, name), 'latin1'))
        .join('')
    } finally {
      if (db.open) db.close()
      rmSync(folder, { recursive: true, force: true })
    }
  }

  it.each([
    ['one deleted dictation', (repo) => repo.remove(1)],
    ['a cleared history', (repo) => repo.clear()],
    ['retention', (repo) => void repo.removeBefore('9999-01-01T00:00:00.000Z')],
  ] satisfies [string, (repo: ReturnType<typeof createDictationsRepo>) => void][])(
    'BUG-037 %s',
    (_name, erase) => {
      expect(bytesAfter(erase)).not.toContain(MARKER)
    },
  )
})

describe('P04-F06 deleted long history leaves the files', () => {
  it('BUG-037 erases text that spans several database pages', () => {
    const folder = mkdtempSync(join(tmpdir(), 'kothon-erase-'))
    const db = openDatabase(join(folder, 'kothon.db'))
    try {
      const repo = createDictationsRepo(db)
      const marker = 'গোপন বাক্য 🎤 '
      const text = marker.repeat(3000)
      const record = { mode: 'dictation', providerId: 'gemini', source: 'hotkey' } as const
      repo.add({ ...record, text, rawText: text })
      db.pragma('wal_checkpoint(TRUNCATE)')

      repo.remove(1)

      const needle = Buffer.from('গোপন')
      for (const name of readdirSync(folder)) {
        expect(readFileSync(join(folder, name)).includes(needle), name).toBe(false)
      }
    } finally {
      db.close()
      rmSync(folder, { recursive: true, force: true })
    }
  })
})

describe('P04-F02 provider test', () => {
  function catalog(timeoutMs?: number) {
    const db = openDatabase(':memory:')
    const repo = createProvidersRepo(db)
    const secrets = createSecrets(
      db,
      {
        isAsyncEncryptionAvailable: async () => true,
        encryptStringAsync: async (text) => Buffer.from(text).reverse(),
        decryptStringAsync: async (blob) => ({
          result: Buffer.from(blob).reverse().toString(),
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
    return {
      secrets,
      ...createProviderCatalog({ repo, secrets, speech, updateSettings: vi.fn(), timeoutMs }),
    }
  }

  it.each(['openai', 'deepgram', 'gemini'])(
    'BUG-039 aborts the %s request when it times out',
    async (id) => {
      let signal: AbortSignal | null | undefined
      vi.stubGlobal('fetch', (_url: unknown, init?: RequestInit) => {
        signal = init?.signal
        return new Promise(() => {})
      })
      const providers = catalog(50)
      await providers.secrets.setKey(id, 'made-up-key-1234')

      await expect(providers.test(id)).resolves.toEqual({ ok: false, reason: 'timeout' })

      expect(signal?.aborted).toBe(true)
    },
  )

  it('BUG-039 aborts a custom provider request when it times out', async () => {
    let signal: AbortSignal | null | undefined
    vi.stubGlobal('fetch', (_url: unknown, init?: RequestInit) => {
      signal = init?.signal
      return new Promise(() => {})
    })
    const providers = catalog(50)
    await providers.add({
      kind: 'custom',
      name: 'Local',
      endpoint: 'http://localhost:9/v1',
      model: 'm',
      key: 'made-up-key-1234',
    })
    const [custom] = (await providers.list()).filter(({ kind }) => kind === 'custom')

    await expect(providers.test(custom!.id)).resolves.toEqual({ ok: false, reason: 'timeout' })

    expect(signal?.aborted).toBe(true)
  })

  it.each(['openai', 'deepgram', 'gemini'])(
    'BUG-040 reports a stored bad %s key as a wrong key without a request',
    async (id) => {
      const fetch = vi.fn()
      vi.stubGlobal('fetch', fetch)
      const providers = catalog()
      await providers.secrets.setKey(id, 'made-up key-1234')

      await expect(providers.test(id)).resolves.toEqual({ ok: false, reason: 'auth' })
      expect(fetch).not.toHaveBeenCalled()
    },
  )

  // Fails while the header is built, so nothing reaches the network.
  it('BUG-040 reports a key with a stray non-ASCII character as a wrong key', async () => {
    const providers = catalog()
    await providers.secrets.setKey('openai', 'made-up-key-\u2019quoted')

    await expect(providers.test('openai')).resolves.toEqual({ ok: false, reason: 'auth' })
  })
})

describe('P04-F02 key format', () => {
  it('BUG-040 refuses a key with a character that no key has', () => {
    expect(apiKeySchema.safeParse('made-up-key-\u2019quoted').success).toBe(false)
    expect(apiKeySchema.safeParse('made-up key-1234').success).toBe(false)
    expect(apiKeySchema.safeParse(' made-up_key.1234\n').data).toBe('made-up_key.1234')
  })
})

describe('P04-F02 custom provider address', () => {
  it('BUG-041 refuses an address that ends in an empty query or fragment', () => {
    expect(endpointSchema.safeParse('https://a.example.test/v1?').success).toBe(false)
    expect(endpointSchema.safeParse('https://a.example.test/v1#').success).toBe(false)
  })
})
