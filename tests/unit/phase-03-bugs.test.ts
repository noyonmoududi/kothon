/** Regression tests for the phase 03 bugs in docs/BUGS.md. `it.fails` marks one still open. */
import Database from 'better-sqlite3'
import { DICTATION_MESSAGES } from '@shared/constants'
import type { OverlayView } from '@shared/overlay'
import { DEFAULT_SETTINGS, type Settings } from '@shared/schemas'
import { encodeWav } from '@shared/wav'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { migrations, openDatabase, runMigrations } from '../../src/main/db/client'
import { createDictationsRepo } from '../../src/main/db/repos/dictations'
import { createClipboard, type ClipboardDeps } from '../../src/main/insert/clipboard'
import { createInserter, type Inserter, type InputTarget } from '../../src/main/insert/insert'
import { createPipeline } from '../../src/main/pipeline'
import { createDeepgramProvider } from '../../src/main/providers/deepgram'
import { createGeminiProvider } from '../../src/main/providers/gemini'
import { createMockProvider, type MockBehavior } from '../../src/main/providers/mock'
import { createRegistry } from '../../src/main/providers/registry'
import type { STTProvider } from '../../src/main/providers/types'
import { createRecording } from '../../src/main/recording'

const APP = 100n
const OTHER = 200n

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

/** An inserter whose old clipboard is still being read when `during` happens. */
function slowSave(during: (state: { front: bigint; held: boolean }) => void) {
  const state = { front: APP, held: false }
  const sendPaste = vi.fn(() => true)
  const target: InputTarget = {
    foregroundWindow: () => state.front,
    focusWindow: (window) => void (state.front = window),
    isElevated: () => false,
    modifierHeld: () => state.held,
    sendPaste,
  }
  const inserter = createInserter({
    clipboard: {
      readText: async () => 'dictated',
      writeText: async () => {},
      save: async () => {
        during(state)
        return async () => {}
      },
    },
    target,
    log: { warn: vi.fn() },
    delay: async () => {},
  })
  return { inserter, sendPaste }
}

describe('paste after the last check', () => {
  const request = { text: 'dictated', mode: 'paste' as const, targetWindow: APP }

  it('BUG-019 does not paste when another window came to the front', async () => {
    const { inserter, sendPaste } = slowSave((state) => void (state.front = OTHER))
    await inserter.insert(request)
    expect(sendPaste).not.toHaveBeenCalled()
  })

  it('BUG-019 does not paste while a modifier is down again', async () => {
    const { inserter, sendPaste } = slowSave((state) => void (state.held = true))
    await inserter.insert(request)
    expect(sendPaste).not.toHaveBeenCalled()
  })

  it('BUG-019 does not paste after a cancel', async () => {
    const controller = new AbortController()
    const { inserter, sendPaste } = slowSave(() => controller.abort())
    await inserter.insert({ ...request, signal: controller.signal })
    expect(sendPaste).not.toHaveBeenCalled()
  })
})

function setup(providers: STTProvider[], keyed: (id: string) => boolean = () => true) {
  const settings: Settings = { ...DEFAULT_SETTINGS }
  const registry = createRegistry(providers)
  const insert = vi.fn<Inserter['insert']>(async () => ({ ok: true, method: 'pasted' }))
  const save = vi.fn()
  const pipeline = createPipeline({
    chain: () =>
      registry.chain(providers.map(({ id }) => ({ id, enabled: true, hasKey: keyed(id) }))),
    getSettings: () => settings,
    ai: { generate: vi.fn() },
    inserter: { insert },
    save,
    log: { warn: vi.fn() },
  })
  const run = () =>
    pipeline.run({
      audio: Buffer.from(encodeWav([new Float32Array(16_000)])),
      targetWindow: APP,
      signal: new AbortController().signal,
    })
  return { settings, insert, save, pipeline, run }
}

const message = (view: OverlayView) => view?.message

describe('providers and messages', () => {
  it('BUG-018 keeps audio and key on Google when a base URL variable is set', async () => {
    vi.stubEnv('GOOGLE_GEMINI_BASE_URL', 'https://other.invalid')
    const hosts: string[] = []
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      hosts.push(new URL(new Request(input, init).url).host)
      return new Response('{}', { status: 500 })
    })
    const gemini = createGeminiProvider({ getApiKey: () => 'fake-key', getModel: () => 'model' })

    await gemini
      .transcribe(Buffer.from('audio'), 'audio/wav', { signal: new AbortController().signal })
      .catch(() => {})

    expect(hosts).toEqual(['generativelanguage.googleapis.com'])
  })

  it('BUG-021 says no speech was heard for an empty transcript', async () => {
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response(
          JSON.stringify({ results: { channels: [{ alternatives: [{ transcript: '' }] }] } }),
        ),
    )
    const { run } = setup([
      createDeepgramProvider({ getApiKey: () => 'fake-key', getModel: () => 'nova-3' }),
    ])

    expect(message((await run()).view)).toBe(DICTATION_MESSAGES.noSpeech)
  })

  it('BUG-025 does not claim the text is in history when saving failed', async () => {
    const { run, insert, save } = setup([createMockProvider()])
    insert.mockResolvedValue({ ok: false, error: 'clipboard' })
    save.mockImplementation(() => {
      throw new Error('disk full')
    })

    expect(message((await run()).view)).not.toContain('in your history')
  })

  it('BUG-028 does not report a missing key when the keyed provider lacks Bangla', async () => {
    const { run, settings } = setup(
      [
        createMockProvider({ id: 'gemini' }),
        createMockProvider({ id: 'openai', languages: ['en'] }),
      ],
      (id) => id === 'openai',
    )
    settings.language = 'bn'

    expect(message((await run()).view)).not.toBe(DICTATION_MESSAGES.noKey)
  })
})

describe('provider timeout', () => {
  it.each([
    [1, 15_250],
    [300, 90_000],
  ])('BUG-020 gives each provider longer for %i s of audio', async (seconds, timeoutMs) => {
    vi.useFakeTimers()
    const provider = createMockProvider({ behavior: 'hang' })
    const { pipeline } = setup([provider])
    const running = pipeline.run({
      audio: Buffer.from(encodeWav([new Float32Array(seconds * 16_000)])),
      targetWindow: APP,
      signal: new AbortController().signal,
    })

    await vi.advanceTimersByTimeAsync(timeoutMs - 1)
    expect(provider.calls[0]!.signal.aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(provider.calls[0]!.signal.aborted).toBe(true)
    expect((await running).canRetry).toBe(true)
  })
})

describe('Retry and clipboard', () => {
  it('BUG-024 keeps the failed audio through an accidental tap', async () => {
    vi.useFakeTimers()
    let answer: MockBehavior = { status: 500 }
    const provider = createMockProvider({ behavior: () => answer })
    const { pipeline } = setup([provider])
    const recording = createRecording({
      overlay: { show: vi.fn(), hide: vi.fn(), record: vi.fn() },
      foregroundWindow: () => APP,
      pipeline,
      audioInput: () => ({ microphone: null, echoCancellation: true }),
    })
    const record = async (id: number, ms: number) => {
      recording.dictation.press()
      vi.advanceTimersByTime(ms)
      recording.dictation.press()
      recording.complete(id, encodeWav([new Float32Array(16_000)]))
      await vi.advanceTimersByTimeAsync(0)
    }
    await record(1, 1000)
    await record(2, 100)
    answer = { text: 'second time' }

    recording.retry()
    await vi.advanceTimersByTimeAsync(0)

    expect(provider.calls).toHaveLength(2)
  })

  it('BUG-026 does not clear the clipboard when no format could be read', async () => {
    const clear = vi.fn()
    const item = {
      types: ['text/plain'],
      getType: async () => {
        throw new Error('locked')
      },
    }
    const clipboard = createClipboard({
      clipboard: { read: async () => [item], clear },
      Item: class {},
    } as unknown as ClipboardDeps)

    await (
      await clipboard.save()
    )()

    expect(clear).not.toHaveBeenCalled()
  })
})

describe('history search', () => {
  it('BUG-029 finds Bangla however the letter was composed', () => {
    const db = openDatabase(':memory:')
    try {
      const repo = createDictationsRepo(db)
      // YYA as one code point is saved, YA with a nukta is searched for. They look the same.
      const saved = 'সম\u09DF'
      repo.add({
        text: saved,
        rawText: saved,
        mode: 'dictation',
        providerId: 'gemini',
        source: 'hotkey',
      })

      expect(repo.list({ query: 'সম\u09AF\u09BC', limit: 10 }).total).toBe(1)
    } finally {
      db.close()
    }
  })
})

/** An inserter on a one-value clipboard. `onWrite` runs once the dictated text is on it. */
function afterWrite(onWrite: (world: { cancel: () => void; holdKey: () => void }) => void) {
  const controller = new AbortController()
  let content = 'old'
  let held = false
  const pasted: string[] = []
  const inserter = createInserter({
    clipboard: {
      readText: async () => content,
      writeText: async (value) => {
        content = value
        onWrite({ cancel: () => controller.abort(), holdKey: () => void (held = true) })
      },
      save: async () => {
        const old = content
        return async () => void (content = old)
      },
    },
    target: {
      foregroundWindow: () => APP,
      focusWindow: () => {},
      isElevated: () => false,
      modifierHeld: () => held,
      sendPaste: () => {
        pasted.push(content)
        return true
      },
    },
    log: { warn: vi.fn() },
    // While the key is down the user copies something, then lets go.
    delay: async () => {
      if (!held) return
      content = 'copied by the user'
      held = false
    },
  })
  const insert = (mode: 'paste' | 'both') =>
    inserter.insert({ text: 'dictated', mode, targetWindow: APP, signal: controller.signal })
  return { insert, pasted, content: () => content }
}

describe('paste after the clipboard was written', () => {
  it('BUG-019 puts the old clipboard back after a late cancel', async () => {
    const world = afterWrite(({ cancel }) => cancel())

    expect(await world.insert('paste')).toEqual({ ok: false, error: 'cancelled' })
    expect(world.pasted).toEqual([])
    expect(world.content()).toBe('old')
  })

  it('BUG-031 never pastes something the user copied in the meantime', async () => {
    const world = afterWrite(({ holdKey }) => holdKey())

    await world.insert('paste')

    expect(world.pasted).not.toContain('copied by the user')
  })

  it('BUG-032 leaves the clipboard alone after a late cancel in both mode', async () => {
    const world = afterWrite(({ cancel }) => cancel())

    await world.insert('both')

    expect(world.content()).toBe('old')
  })
})

describe('Retry target', () => {
  it('BUG-024 retries into the window of the failed dictation, not of the tap', async () => {
    vi.useFakeTimers()
    let front = APP
    const targets: bigint[] = []
    const run = async ({ targetWindow }: { targetWindow: bigint }) => {
      targets.push(targetWindow)
      return { view: { state: 'error' as const, message: 'failed' }, canRetry: true }
    }
    const recording = createRecording({
      overlay: { show: vi.fn(), hide: vi.fn(), record: vi.fn() },
      foregroundWindow: () => front,
      pipeline: { run },
      audioInput: () => ({ microphone: null, echoCancellation: true }),
    })
    const record = async (id: number, ms: number) => {
      recording.dictation.press()
      vi.advanceTimersByTime(ms)
      recording.dictation.press()
      recording.complete(id, encodeWav([new Float32Array(16_000)]))
      await vi.advanceTimersByTimeAsync(0)
    }
    await record(1, 1000)
    front = OTHER
    await record(2, 100)

    recording.retry()
    await vi.advanceTimersByTimeAsync(0)

    expect(targets).toEqual([APP, APP])
  })
})

describe('side effects of the fixes', () => {
  it('BUG-030 does not take an answer with a failed step for silence', async () => {
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response(
          JSON.stringify({
            status: 'completed',
            steps: [{ type: 'model_output', error: { code: 13, message: 'internal' } }],
          }),
          { headers: { 'content-type': 'application/json' } },
        ),
    )
    const gemini = createGeminiProvider({ getApiKey: () => 'fake-key', getModel: () => 'model' })

    await expect(
      gemini.transcribe(Buffer.from('audio'), 'audio/wav', {
        signal: new AbortController().signal,
      }),
    ).rejects.toMatchObject({ kind: 'unknown' })
  })

  it('BUG-033 stays quick with 5,000 long Bangla dictations', () => {
    const db = openDatabase(':memory:')
    try {
      const repo = createDictationsRepo(db)
      const text = 'আমি বাংলায় লিখি। '.repeat(60)
      db.transaction(() => {
        for (let index = 0; index < 5000; index++) {
          repo.add({
            text,
            rawText: text,
            mode: 'dictation',
            providerId: 'gemini',
            source: 'hotkey',
          })
        }
      })()

      const started = performance.now()
      repo.list({ query: 'nowhere', limit: 50 })

      expect(performance.now() - started).toBeLessThan(100)
    } finally {
      db.close()
    }
  }, 30_000)
})

describe('history saved by an older version', () => {
  /** A database from before migration 004, upgraded as the app does it. */
  function upgraded(text: string) {
    const db = new Database(':memory:')
    runMigrations(db, migrations.slice(0, 3))
    db.prepare(
      `INSERT INTO dictations (text, raw_text, mode, provider_id, source)
       VALUES (?, ?, 'dictation', 'gemini', 'hotkey')`,
    ).run(text, text)
    runMigrations(db)
    return db
  }
  const found = (text: string, query: string) => {
    const db = upgraded(text)
    try {
      return createDictationsRepo(db).list({ query, limit: 10 }).total
    } finally {
      db.close()
    }
  }

  it('BUG-029 finds the three Bangla letters after the upgrade', () => {
    expect(found('\u09DC\u09DD\u09DF', '\u09DC\u09DD\u09DF')).toBe(1)
  })

  it.fails('BUG-034 finds a vowel sign that was saved as two code points', () => {
    // KA with the O sign written as its two halves, searched for as one code point.
    expect(found('\u0995\u09C7\u09BE', '\u0995\u09CB')).toBe(1)
  })
})
