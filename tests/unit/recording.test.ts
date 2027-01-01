import { MAX_RECORDING_MS, RECORDING_TIMEOUT_MS } from '@shared/constants'
import {
  MAX_RECORDING_BYTES,
  recordingCompleteSchema,
  recordingFailedSchema,
} from '@shared/recorder'
import { encodeWav, wavDurationMs } from '@shared/wav'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { saveDebugRecording } from '../../src/main/debug-recording'
import type { Pipeline } from '../../src/main/pipeline'
import { createRecording } from '../../src/main/recording'
import { failureReason } from '../../src/renderer/overlay/recorder'

const wav = (ms: number) => encodeWav([new Float32Array(ms * 16)])

function setup() {
  const input = { microphone: null, echoCancellation: true }
  const overlay = { show: vi.fn(), hide: vi.fn(), record: vi.fn() }
  const pipeline = {
    run: vi.fn<Pipeline['run']>(async ({ note }) => ({
      view: { state: 'done', ...(note && { message: note }) },
      canRetry: false,
    })),
  }
  const recording = createRecording({
    overlay,
    foregroundWindow: () => 42n,
    pipeline,
    audioInput: () => input,
  })
  const { dictation } = recording
  return {
    input,
    overlay,
    recording,
    dictation,
    views: () => overlay.show.mock.calls.map(([view]) => view),
    commands: () => overlay.record.mock.calls.map(([command]) => command.type),
    async record(ms: number, heard = ms) {
      dictation.press()
      vi.advanceTimersByTime(ms)
      dictation.press()
      recording.complete(1, wav(heard))
      await vi.advanceTimersByTimeAsync(0)
    },
  }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('recording', () => {
  it('remembers the foreground window and keeps the audio in memory', async () => {
    const { recording, record, views, dictation, commands } = setup()

    await record(1000)

    expect(recording.targetWindow()).toBe(42n)
    expect(recording.lastRecording()?.byteLength).toBe(44 + 32_000)
    expect(views().map((view) => view.state)).toEqual(['listening', 'processing', 'done'])
    expect(commands()).toEqual(['start', 'stop'])
    expect(dictation.state()).toBe('idle')
  })

  it.each([
    [299, false],
    [300, true],
  ])('a press of %i ms is used: %s', async (ms, used) => {
    const { recording, record, overlay, dictation } = setup()

    await record(ms)

    expect(recording.lastRecording() !== undefined).toBe(used)
    expect(overlay.hide).toHaveBeenCalledTimes(used ? 0 : 1)
    expect(dictation.state()).toBe('idle')
  })

  it('keeps a real press even when the microphone opened late, but not silence', async () => {
    const late = setup()
    await late.record(400, 150)
    expect(late.recording.lastRecording()).toBeDefined()

    const nothing = setup()
    await nothing.record(400, 0)
    expect(nothing.recording.lastRecording()).toBeUndefined()
  })

  it('stops at 5 minutes and says so', async () => {
    const { recording, dictation, views, commands } = setup()
    dictation.press()

    vi.advanceTimersByTime(MAX_RECORDING_MS - 1)
    expect(dictation.state()).toBe('listening')
    vi.advanceTimersByTime(1)
    expect(dictation.state()).toBe('processing')
    expect(commands()).toEqual(['start', 'stop'])

    recording.complete(1, wav(1000))
    await vi.advanceTimersByTimeAsync(0)
    expect(views().at(-1)).toEqual({ state: 'done', message: 'Recording stopped at 5 minutes.' })
  })

  it.each([
    ['permission-denied', /Microphone access is blocked/],
    ['no-device', /No microphone found/],
    ['device-lost', /disconnected/],
    ['unknown', /could not be started/],
  ] as const)('shows a clear error for %s', (reason, message) => {
    const { recording, dictation, views } = setup()
    dictation.press()

    recording.failed(1, reason)

    expect(views().at(-1)).toEqual({ state: 'error', message: expect.stringMatching(message) })
    expect(dictation.state()).toBe('idle')
  })

  it('does not restart from the repeats of a key still held after a failure', () => {
    const { recording, dictation, commands } = setup()
    dictation.keyDown('hold')

    recording.failed(1, 'no-device')
    dictation.keyDown('hold')

    expect(dictation.state()).toBe('idle')
    expect(commands()).toEqual(['start', 'cancel'])
  })

  it('gives up if the audio never arrives', () => {
    const { dictation, views } = setup()
    dictation.press()
    dictation.press()

    vi.advanceTimersByTime(RECORDING_TIMEOUT_MS)

    expect(dictation.state()).toBe('idle')
    expect(views().at(-1)).toMatchObject({ state: 'error' })
  })

  it('drops the audio of a recording cancelled while processing', () => {
    const { recording, dictation, views, commands, overlay } = setup()
    dictation.press()
    vi.advanceTimersByTime(1000)
    dictation.press()

    dictation.cancel()
    recording.complete(1, wav(1000))
    vi.advanceTimersByTime(RECORDING_TIMEOUT_MS)

    expect(commands()).toEqual(['start', 'stop', 'cancel'])
    expect(overlay.hide).toHaveBeenCalledOnce()
    expect(recording.lastRecording()).toBeUndefined()
    expect(views().map((view) => view.state)).toEqual(['listening', 'processing'])
  })

  it('ignores audio and errors from an earlier or cancelled recording', () => {
    const { recording, dictation, views } = setup()
    dictation.press()
    dictation.cancel()
    recording.complete(1, wav(1000))
    dictation.press()
    dictation.press()
    recording.complete(1, wav(1000))
    recording.failed(1, 'unknown')

    expect(recording.lastRecording()).toBeUndefined()
    expect(dictation.state()).toBe('processing')
    expect(views().some((view) => view.state === 'error')).toBe(false)
  })
})

describe('audio payload validation', () => {
  it('accepts a recording up to the length limit', () => {
    expect(recordingCompleteSchema.safeParse({ id: 1, audio: wav(10) }).success).toBe(true)
    const longest = new ArrayBuffer(MAX_RECORDING_BYTES)
    expect(recordingCompleteSchema.safeParse({ id: 1, audio: longest }).success).toBe(true)
  })

  it.each([
    ['too large', { id: 1, audio: new ArrayBuffer(MAX_RECORDING_BYTES + 1) }],
    ['shorter than a header', { id: 1, audio: new ArrayBuffer(43) }],
    ['not an ArrayBuffer', { id: 1, audio: 'RIFF' }],
    ['a bad id', { id: 0, audio: new ArrayBuffer(44) }],
    ['an extra field', { id: 1, audio: new ArrayBuffer(44), path: 'x' }],
  ])('rejects audio that is %s', (_name, payload) => {
    expect(recordingCompleteSchema.safeParse(payload).success).toBe(false)
  })

  it('rejects an unknown failure reason', () => {
    expect(recordingFailedSchema.safeParse({ id: 1, reason: 'other' }).success).toBe(false)
  })

  it('reads the duration only from its own WAV format', () => {
    expect(wavDurationMs(wav(1500))).toBe(1500)
    expect(wavDurationMs(new ArrayBuffer(100))).toBeNull()
    expect(wavDurationMs(wav(10).slice(0, 100))).toBeNull()
  })

  it.each([
    ['NotAllowedError', 'permission-denied'],
    ['NotFoundError', 'no-device'],
    ['DeviceLostError', 'device-lost'],
    ['NotReadableError', 'unknown'],
  ])('maps %s to %s', (name, reason) => {
    expect(failureReason(new DOMException('x', name))).toBe(reason)
  })
})

describe('debug recording', () => {
  it('writes into a folder with spaces, Bangla and emoji in its name', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'kothon test বাংলা 🎤 '))
    try {
      const path = await saveDebugRecording(wav(10), directory)

      expect((await readFile(path as string)).byteLength).toBe(44 + 320)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('writes the audio only when asked and only if there is some', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'kothon-test-'))
    try {
      expect(await saveDebugRecording(undefined, directory)).toBeUndefined()
      const path = await saveDebugRecording(wav(10), directory)

      expect(path).toBe(join(directory, 'kothon-last-recording.wav'))
      expect((await readFile(path as string)).byteLength).toBe(44 + 320)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})

describe('microphone setting', () => {
  it('sends the setting in force with each recording start', async () => {
    const { input, overlay, record } = setup()
    input.echoCancellation = false

    await record(1000)

    expect(overlay.record).toHaveBeenNthCalledWith(1, { type: 'start', id: 1, input })
  })

  it('says when the default microphone stood in for the chosen one', async () => {
    const { recording, dictation, views } = setup()

    dictation.press()
    vi.advanceTimersByTime(1000)
    dictation.press()
    recording.complete(1, wav(1000), true)
    await vi.advanceTimersByTimeAsync(0)

    expect(views().at(-1)?.message).toMatch(/not connected, so the default one was used/)
  })
})

describe('pausing a dictation', () => {
  it('shows the paused time, does not count the pause towards the limit, and stops normally', async () => {
    const { recording, dictation, overlay, commands } = setup()
    dictation.press()
    vi.advanceTimersByTime(MAX_RECORDING_MS - 1000)

    recording.pause()
    expect(commands()).toEqual(['start', 'pause'])
    expect(overlay.show).toHaveBeenLastCalledWith({
      state: 'listening',
      clock: { elapsedMs: MAX_RECORDING_MS - 1000, since: null },
    })

    // Far longer than the limit, and still listening.
    vi.advanceTimersByTime(2 * MAX_RECORDING_MS)
    expect(dictation.state()).toBe('listening')

    recording.resume()
    expect(commands()).toEqual(['start', 'pause', 'resume'])
    vi.advanceTimersByTime(1000)
    expect(dictation.state()).toBe('processing')
    expect(commands().at(-1)).toBe('stop')
  })

  it('ends with the Stop button and ignores pause when nothing is recording', () => {
    const { recording, dictation, commands } = setup()
    recording.pause()
    recording.stopListening()
    expect(commands()).toEqual([])

    dictation.press()
    recording.stopListening()
    expect(dictation.state()).toBe('processing')
  })
})
