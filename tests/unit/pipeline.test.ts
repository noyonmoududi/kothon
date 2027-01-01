import type { NewDictation } from '@shared/history'
import { DICTATION_MESSAGES, OVERLAY_RETRY_MS } from '@shared/constants'
import type { OverlayView } from '@shared/overlay'
import { DEFAULT_SETTINGS, type Settings } from '@shared/schemas'
import { encodeWav } from '@shared/wav'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AiClient, AiRequest } from '../../src/main/ai/client'
import type { Inserter } from '../../src/main/insert/insert'
import { createPipeline } from '../../src/main/pipeline'
import { createMockProvider, type MockBehavior } from '../../src/main/providers/mock'
import { createSpeech } from '../../src/main/providers/speech'
import { ProviderError } from '../../src/main/providers/types'
import { lightPunctuation } from '../../src/main/punctuation'
import { createRecording } from '../../src/main/recording'

const wav = () => encodeWav([new Float32Array(16_000)])
const flush = () => vi.advanceTimersByTimeAsync(0)

function setup(first: MockBehavior = { text: 'hello from kothon' }, hasKey = true) {
  let answer = first
  const provider = createMockProvider({ behavior: () => answer })
  const settings: Settings = { ...DEFAULT_SETTINGS }
  const inserted: string[] = []
  const insert = vi.fn<Inserter['insert']>(async ({ text }) => {
    inserted.push(text)
    return { ok: true, method: 'pasted' }
  })
  const saved: NewDictation[] = []
  const save = vi.fn((record: NewDictation) => void saved.push(record))
  const generate = vi.fn<(request: AiRequest<unknown>) => Promise<unknown>>(async () => ({
    text: 'Hello from the AI.',
  }))
  const warn = vi.fn()
  const pipeline = createPipeline({
    ai: { generate: generate as unknown as AiClient['generate'] },
    transcribe: createSpeech({ provider, hasKey: () => hasKey }).transcribe,
    getSettings: () => settings,
    inserter: { insert },
    save,
    log: { warn },
  })
  const overlay = { show: vi.fn(), hide: vi.fn(), record: vi.fn() }
  const recording = createRecording({
    overlay,
    foregroundWindow: () => 7n,
    audioInput: () => ({ microphone: null, echoCancellation: true }),
    pipeline,
  })
  let id = 0

  return {
    answer: (next: MockBehavior) => void (answer = next),
    provider,
    settings,
    insert,
    inserted,
    saved,
    save,
    overlay,
    recording,
    generate,
    warn,
    view: () => overlay.show.mock.calls.at(-1)?.[0] as NonNullable<OverlayView>,
    async dictate() {
      recording.dictation.press()
      vi.advanceTimersByTime(1000)
      recording.dictation.press()
      recording.complete(++id, wav())
      await flush()
    },
  }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('dictation pipeline', () => {
  it('inserts the punctuated text into the target window and saves it', async () => {
    const { dictate, insert, saved, view, recording } = setup()

    await dictate()

    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'Hello from kothon.', mode: 'paste', targetWindow: 7n }),
    )
    expect(saved).toEqual([
      {
        text: 'Hello from kothon.',
        rawText: 'hello from kothon',
        lang: 'en',
        mode: 'dictation',
        providerId: 'gemini',
        source: 'hotkey',
      },
    ])
    expect(view()).toEqual({
      state: 'done',
      message: 'Hello from kothon.',
      provider: 'Gemini',
      language: 'Detected: English',
    })
    expect(recording.dictation.state()).toBe('idle')
  })

  it('asks for a key when none is saved, and offers no retry', async () => {
    const { dictate, provider, view } = setup(undefined, false)

    await dictate()

    expect(provider.calls).toHaveLength(0)
    expect(view()).toEqual({ state: 'error', message: DICTATION_MESSAGES.failed.no_key })
  })

  it('detects Bangla', async () => {
    const { dictate, view, inserted } = setup({ text: 'আমি বাংলায় লিখি' })

    await dictate()

    expect(inserted).toEqual(['আমি বাংলায় লিখি।'])
    expect(view()).toMatchObject({ provider: 'Gemini', language: 'Detected: Bangla' })
  })

  it('passes a fixed language to the provider and claims no detection', async () => {
    const { dictate, settings, provider, view } = setup()
    settings.language = 'bn'

    await dictate()

    expect(provider.calls[0]!.lang).toBe('bn')
    expect(view().language).toBeUndefined()
  })

  it('shows why the text was only copied', async () => {
    const { dictate, insert, view } = setup()
    insert.mockResolvedValueOnce({ ok: true, method: 'copied', reason: 'elevated' })

    await dictate()

    expect(view()).toMatchObject({ state: 'done', notice: true })
    expect(view().message).toContain('administrator')
  })

  it('keeps the text in history when the clipboard fails', async () => {
    const { dictate, insert, saved, view } = setup()
    insert.mockResolvedValueOnce({ ok: false, error: 'clipboard' })

    await dictate()

    expect(saved).toHaveLength(1)
    expect(view().state).toBe('error')
  })

  it('still inserts when history cannot be written', async () => {
    const { dictate, save, inserted, view } = setup()
    save.mockImplementationOnce(() => {
      throw new Error('disk full')
    })

    await dictate()

    expect(inserted).toHaveLength(1)
    expect(view().state).toBe('done')
  })

  it('inserts and saves nothing when no speech was heard', async () => {
    const { dictate, insert, save, view } = setup({ text: '  ' })

    await dictate()

    expect(insert).not.toHaveBeenCalled()
    expect(save).not.toHaveBeenCalled()
    expect(view().message).toBe('No speech was heard.')
  })
})

describe('retry', () => {
  it('sends the same audio again after speech to text failed', async () => {
    const { dictate, answer, provider, inserted, view, recording } = setup({ status: 500 })

    await dictate()
    expect(view()).toMatchObject({ state: 'error', retry: true })
    expect(inserted).toEqual([])

    answer({ text: 'second time' })
    recording.retry()
    await flush()

    expect(provider.calls[1]!.audio).toEqual(provider.calls[0]!.audio)
    expect(inserted).toEqual(['Second time'])
    expect(view().state).toBe('done')
  })

  it('is offered only once', async () => {
    const { dictate, provider, view, recording } = setup({ status: 500 })
    await dictate()

    recording.retry()
    await flush()

    expect(view().retry).toBeUndefined()
    recording.retry()
    expect(provider.calls).toHaveLength(2)
  })

  it.each([
    ['the button has gone', () => vi.advanceTimersByTime(OVERLAY_RETRY_MS)],
    ['it was dismissed', (recording: { cancel: () => void }) => recording.cancel()],
  ])('drops the audio once %s', async (_name, drop) => {
    const { dictate, provider, recording } = setup({ status: 500 })
    await dictate()

    drop(recording)
    recording.retry()

    expect(provider.calls).toHaveLength(1)
  })
})

describe('cancel while processing', () => {
  it('stops the provider call and inserts nothing', async () => {
    const { dictate, provider, insert, save, overlay, recording } = setup('hang')
    await dictate()

    recording.cancel()
    await flush()

    expect(provider.calls[0]!.signal.aborted).toBe(true)
    expect(insert).not.toHaveBeenCalled()
    expect(save).not.toHaveBeenCalled()
    expect(overlay.hide).toHaveBeenCalled()
    expect(recording.dictation.state()).toBe('idle')
  })

  it('saves nothing when the insert was stopped by the cancel', async () => {
    const { dictate, insert, save, recording } = setup()
    insert.mockImplementationOnce(async () => {
      recording.cancel()
      return { ok: false, error: 'cancelled' }
    })

    await dictate()

    expect(save).not.toHaveBeenCalled()
  })

  it('answers a second press with a hint', async () => {
    const { dictate, view, recording } = setup('hang')
    await dictate()

    recording.dictation.press()

    expect(view()).toEqual({ state: 'processing', message: 'Still working on the last one.' })
  })
})

describe('start from the tray', () => {
  it('reads the target window when the user stops', async () => {
    let front = 0n
    const run = vi.fn(async () => ({ view: null, canRetry: false }))
    const recording = createRecording({
      overlay: { show: vi.fn(), hide: vi.fn(), record: vi.fn() },
      foregroundWindow: () => front,
      pipeline: { run },
      audioInput: () => ({ microphone: null, echoCancellation: true }),
    })

    front = 1n
    recording.startListening()
    recording.startListening()
    expect(recording.dictation.state()).toBe('listening')
    front = 2n
    vi.advanceTimersByTime(1000)
    recording.dictation.press()

    expect(recording.targetWindow()).toBe(2n)
  })
})

describe('light punctuation', () => {
  it.each([
    ['hello world how are you', 'Hello world how are you.'],
    ['  too   many spaces , here ', 'Too many spaces, here.'],
    ['already done?', 'Already done?'],
    ['weather today', 'Weather today'],
    ['iPhone is in the bag', 'iPhone is in the bag.'],
    ['আমি বাংলায় লিখি', 'আমি বাংলায় লিখি।'],
    ['first line\nsecond line', 'First line\nsecond line.'],
    ['send it to the team 👍', 'Send it to the team 👍'],
    ['', ''],
  ])('turns %j into %j', (input, output) => {
    expect(lightPunctuation(input)).toBe(output)
  })
})

describe('history turned off', () => {
  it('inserts the text and saves no row', async () => {
    const { dictate, settings, inserted, saved } = setup()
    settings.historyEnabled = false

    await dictate()

    expect(inserted).toHaveLength(1)
    expect(saved).toEqual([])
  })

  it('does not point to the history when the text could not be delivered', async () => {
    const { dictate, settings, insert, view } = setup()
    settings.historyEnabled = false
    insert.mockResolvedValueOnce({ ok: false, error: 'clipboard' })

    await dictate()

    expect(view()).toMatchObject({ message: expect.not.stringContaining('history'), retry: true })
  })
})

describe('modes', () => {
  it('sends nothing to the AI in Dictation mode', async () => {
    const { dictate, generate, inserted } = setup()

    await dictate()

    expect(generate).not.toHaveBeenCalled()
    expect(inserted).toEqual(['Hello from kothon.'])
  })

  it('uses a switched mode for the next dictation, with one AI request', async () => {
    const { dictate, generate, inserted, saved, settings, view } = setup()
    await dictate()
    settings.mode = 'smart-english'

    await dictate()

    expect(generate).toHaveBeenCalledOnce()
    expect(generate.mock.calls[0]?.[0].input).toContain('Hello from kothon.')
    expect(inserted).toEqual(['Hello from kothon.', 'Hello from the AI.'])
    expect(saved.map(({ mode }) => mode)).toEqual(['dictation', 'smart-english'])
    expect(saved[1]).toMatchObject({ rawText: 'hello from kothon', text: 'Hello from the AI.' })
    expect(view()).toMatchObject({ state: 'done', message: 'Hello from the AI.' })
  })

  it.each(['timeout', 'unknown'] as const)(
    'inserts the raw transcript and says so when the AI fails: %s',
    async (kind) => {
      const { dictate, generate, inserted, saved, settings, view, warn } = setup()
      settings.mode = 'professional'
      generate.mockRejectedValueOnce(new ProviderError(kind, 'hello from kothon'))

      await dictate()

      expect(inserted).toEqual(['Hello from kothon.'])
      expect(saved).toMatchObject([{ text: 'Hello from kothon.', mode: 'dictation' }])
      // Urgent, so it shows even with the overlay turned off.
      expect(view()).toMatchObject({
        state: 'done',
        message: DICTATION_MESSAGES.aiFailed,
        notice: true,
        urgent: true,
      })
      expect(warn.mock.calls).toEqual([[`AI processing failed: ${kind}`]])
    },
  )

  it('inserts nothing when cancelled during AI processing', async () => {
    const { dictate, generate, inserted, recording, saved, settings } = setup()
    settings.mode = 'translate'
    generate.mockImplementationOnce(
      ({ signal }) =>
        new Promise((_resolve, reject) =>
          signal.addEventListener('abort', () => reject(new ProviderError('cancelled'))),
        ),
    )
    await dictate()

    recording.cancel()
    await flush()

    expect(inserted).toEqual([])
    expect(saved).toEqual([])
  })
})
