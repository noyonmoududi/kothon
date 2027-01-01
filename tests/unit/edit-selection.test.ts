import {
  DICTATION_MESSAGES,
  EDIT_MESSAGES,
  MAX_RECORDING_MS,
  RECORDING_TIMEOUT_MS,
} from '@shared/constants'
import type { EditView } from '@shared/edit'
import type { OverlayView } from '@shared/overlay'
import type { RecorderCommand } from '@shared/recorder'
import { encodeWav } from '@shared/wav'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSelectionEdit, type EditDeps } from '../../src/main/edit-selection'
import type { InsertResult } from '../../src/main/insert/insert'
import { ProviderError } from '../../src/main/providers/types'

const APP = 42n
const wav = (ms: number) => encodeWav([new Float32Array(ms * 16)])
const settle = () => vi.advanceTimersByTimeAsync(0)

function setup(override: Partial<EditDeps> = {}) {
  const shown: EditView[] = []
  const state = { focused: true, visible: false }
  const popup = {
    open: vi.fn(),
    show: vi.fn((view: EditView) => {
      shown.push(view)
      state.visible = true
    }),
    hide: vi.fn(() => void (state.visible = false)),
    close: vi.fn(() => void (state.visible = false)),
    isFocused: () => state.focused,
  }
  const record = vi.fn<(command: RecorderCommand) => void>()
  const insert = vi.fn<EditDeps['insert']>(async () => ({ ok: true, method: 'pasted' }))
  const rewrite = vi.fn<EditDeps['rewrite']>(async () => 'new text')
  const transcribe = vi.fn<EditDeps['transcribe']>(async () => ({ ok: true, text: 'spoken words' }))
  const notify = vi.fn<(view: NonNullable<OverlayView>) => void>()
  let id = 10
  const deps: EditDeps = {
    popup,
    record,
    insert,
    rewrite,
    transcribe,
    notify,
    copy: vi.fn(async () => {}),
    nextRecordingId: () => (id += 1),
    audioInput: () => ({ microphone: null, echoCancellation: true }),
    isBusy: () => false,
    log: { warn: vi.fn() },
    ...override,
  }
  const edit = createSelectionEdit(deps)
  return {
    ...deps,
    edit,
    popup,
    state,
    shown,
    record,
    insert,
    rewrite,
    transcribe,
    notify,
    last: () => shown.at(-1),
    open: (text = 'old text') => edit.open(APP, { kind: 'text', text }),
    async run(instruction = 'make it polite') {
      edit.action({ action: 'run', instruction })
      await settle()
    },
    async speak(ms = 1000) {
      edit.action({ action: 'listen' })
      vi.advanceTimersByTime(ms)
      edit.action({ action: 'listen' })
      edit.complete(id, wav(ms))
      await settle()
    },
    id: () => id,
  }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('editing selected text', () => {
  it('shows the selection with the microphone off, and the result before anything is pasted', async () => {
    const t = setup()
    t.open()
    expect(t.last()).toMatchObject({ state: 'ready', selection: 'old text' })
    expect(t.record).not.toHaveBeenCalled()

    await t.run()
    expect(t.rewrite).toHaveBeenCalledWith('make it polite', 'old text', expect.any(AbortSignal))
    expect(t.last()).toMatchObject({ state: 'ready', result: 'new text' })
    expect(t.insert).not.toHaveBeenCalled()

    t.edit.action({ action: 'replace' })
    t.edit.action({ action: 'replace' })
    await settle()
    expect(t.insert).toHaveBeenCalledExactlyOnceWith('new text', APP)
    expect(t.popup.hide.mock.invocationCallOrder[0]).toBeLessThan(
      t.insert.mock.invocationCallOrder[0]!,
    )
    expect(t.popup.close).toHaveBeenCalled()
    expect(t.notify).not.toHaveBeenCalled()
  })

  it('replaces nothing without a result on screen', async () => {
    const t = setup()
    t.open()
    t.edit.action({ action: 'replace' })
    t.edit.action({ action: 'copy' })
    await settle()
    expect(t.insert).not.toHaveBeenCalled()
    expect(t.copy).not.toHaveBeenCalled()
  })

  it('offers nothing to run when the selection is too long', async () => {
    const t = setup()
    t.edit.open(APP, { kind: 'too-long' })
    expect(t.last()).toMatchObject({ state: 'unavailable', message: EDIT_MESSAGES.tooLong })
    await t.run()
    t.edit.action({ action: 'listen' })
    expect(t.rewrite).not.toHaveBeenCalled()
    expect(t.record).not.toHaveBeenCalled()
  })

  it('runs a spoken prompt and puts it in the text box', async () => {
    const t = setup()
    t.open()
    // The hotkey works like the microphone button while the popup has the keyboard.
    t.edit.press()
    expect(t.edit.isListening()).toBe(true)
    expect(t.last()?.state).toBe('listening')
    vi.advanceTimersByTime(1000)
    t.edit.press()
    expect(t.last()?.state).toBe('transcribing')
    t.edit.complete(t.id(), wav(1000))
    await settle()
    expect(t.record.mock.calls.map(([command]) => command.type)).toEqual(['start', 'stop'])
    expect(t.rewrite).toHaveBeenCalledWith('spoken words', 'old text', expect.any(AbortSignal))
    expect(t.last()).toMatchObject({ instruction: 'spoken words', spoken: 1, result: 'new text' })
  })

  it('ignores audio that belongs to a dictation', async () => {
    const t = setup()
    t.open()
    t.edit.press()
    vi.advanceTimersByTime(1000)
    t.edit.press()
    t.edit.complete(t.id() - 1, wav(1000))
    await settle()
    expect(t.transcribe).not.toHaveBeenCalled()
  })

  it('keeps the result when the next spoken prompt fails', async () => {
    const t = setup()
    t.open()
    await t.run()
    t.transcribe.mockResolvedValue({ ok: false, message: 'No speech was heard.' })
    await t.speak()
    expect(t.last()).toMatchObject({
      state: 'ready',
      result: 'new text',
      message: 'No speech was heard.',
    })
  })

  it('sends nothing for an accidental tap', async () => {
    const t = setup()
    t.open()
    await t.speak(100)
    expect(t.transcribe).not.toHaveBeenCalled()
    expect(t.last()?.state).toBe('ready')
  })

  it('stops listening at the length limit and gives up on audio that never comes', async () => {
    const t = setup()
    t.open()
    t.edit.action({ action: 'listen' })
    vi.advanceTimersByTime(MAX_RECORDING_MS)
    expect(t.last()?.state).toBe('transcribing')
    vi.advanceTimersByTime(RECORDING_TIMEOUT_MS)
    expect(t.last()).toMatchObject({ state: 'ready', message: expect.any(String) })
  })

  it('reports a microphone that fails', async () => {
    const t = setup()
    t.open()
    t.edit.action({ action: 'listen' })
    t.edit.failed(t.id(), 'no-device')
    expect(t.last()).toMatchObject({
      state: 'ready',
      message: expect.stringContaining('microphone'),
    })
  })

  it('says what went wrong when the AI fails, and drops the older result', async () => {
    const t = setup()
    t.open()
    await t.run()
    t.rewrite.mockRejectedValue(new ProviderError('auth', 'secret detail'))
    await t.run('again')
    expect(t.last()).toMatchObject({ state: 'ready', message: EDIT_MESSAGES.failed.auth })
    expect(t.last()?.result).toBeUndefined()
    expect(JSON.stringify(vi.mocked(t.log.warn).mock.calls)).not.toContain('secret detail')
  })

  it('aborts on cancel and ignores the late answer', async () => {
    const t = setup()
    let answer: (text: string) => void = () => {}
    t.rewrite.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
    t.open()
    await t.run()
    const shown = t.shown.length
    t.edit.action({ action: 'cancel' })
    expect(t.rewrite.mock.calls[0]?.[2].aborted).toBe(true)
    answer('late')
    await settle()
    expect(t.shown).toHaveLength(shown)
    expect(t.popup.close).toHaveBeenCalled()
    expect(t.insert).not.toHaveBeenCalled()
  })

  it('releases the microphone on cancel', async () => {
    const t = setup()
    t.open()
    t.edit.action({ action: 'listen' })
    t.edit.action({ action: 'cancel' })
    expect(t.record).toHaveBeenLastCalledWith({ type: 'cancel', id: t.id() })
    expect(t.edit.isListening()).toBe(false)
  })

  it('brings the result back when it could be neither pasted nor copied', async () => {
    const t = setup()
    t.insert.mockResolvedValueOnce({ ok: false, error: 'clipboard' } satisfies InsertResult)
    t.open()
    await t.run()
    t.edit.action({ action: 'replace' })
    await settle()
    expect(t.last()).toMatchObject({ result: 'new text', message: EDIT_MESSAGES.lost })
    t.edit.action({ action: 'replace' })
    await settle()
    expect(t.insert).toHaveBeenCalledTimes(2)
  })

  it('says so when the text was only copied, even with the overlay turned off', async () => {
    const t = setup()
    t.insert.mockResolvedValue({ ok: true, method: 'copied', reason: 'focus' })
    t.open()
    await t.run()
    t.edit.action({ action: 'replace' })
    await settle()
    expect(t.notify).toHaveBeenCalledWith(
      expect.objectContaining({ urgent: true, message: expect.stringContaining('copied') }),
    )
  })

  it('copies the result and stays open', async () => {
    const t = setup()
    t.open()
    await t.run()
    t.edit.action({ action: 'copy' })
    await settle()
    expect(t.copy).toHaveBeenCalledWith('new text')
    expect(t.last()).toMatchObject({ result: 'new text', message: EDIT_MESSAGES.copied })
  })

  it('stays out of the way of a dictation', () => {
    const t = setup({ isBusy: () => true })
    t.open()
    t.edit.action({ action: 'listen' })
    expect(t.record).not.toHaveBeenCalled()
    expect(t.last()?.message).toBe(DICTATION_MESSAGES.busy)
  })

  it('starts over when it is opened again', async () => {
    const t = setup()
    t.open()
    await t.run()
    t.open('other text')
    expect(t.last()).toMatchObject({ selection: 'other text', instruction: '', spoken: 0 })
    expect(t.last()?.result).toBeUndefined()
  })
})

describe('quick prompts of the edit window', () => {
  it('offers the prompts the user chose, and none when they are hidden', () => {
    const mine = [{ label: 'Friendly', instruction: 'Make it warm.' }]
    const a = setup({ prompts: () => mine })
    a.open()
    expect(a.last()?.prompts).toEqual(mine)

    const b = setup({ prompts: () => [] })
    b.open()
    expect(b.last()?.prompts).toEqual([])
  })

  it('opens the settings page and closes the popup when asked to edit the prompts', () => {
    const openSettings = vi.fn()
    const t = setup({ openSettings })
    t.open()
    t.edit.action({ action: 'settings' })
    expect(openSettings).toHaveBeenCalledOnce()
    expect(t.popup.close).toHaveBeenCalled()
  })
})

describe('pausing a spoken prompt', () => {
  it('holds the time and the audio, and stops counting towards the limit while paused', () => {
    const t = setup()
    t.open()
    t.edit.action({ action: 'listen' })
    expect(t.last()?.clock?.since).not.toBeNull()

    vi.advanceTimersByTime(4000)
    t.edit.action({ action: 'pause' })
    expect(t.record).toHaveBeenLastCalledWith({ type: 'pause', id: t.id() })
    expect(t.last()?.clock).toEqual({ elapsedMs: 4000, since: null })

    vi.advanceTimersByTime(10 * 60_000)
    expect(t.last()?.state).toBe('listening')

    t.edit.action({ action: 'resume' })
    expect(t.record).toHaveBeenLastCalledWith({ type: 'resume', id: t.id() })
    expect(t.last()?.clock?.elapsedMs).toBe(4000)
    expect(t.last()?.clock?.since).not.toBeNull()
  })

  it('ignores pause and resume when nothing is being heard', () => {
    const t = setup()
    t.open()
    t.edit.action({ action: 'pause' })
    t.edit.action({ action: 'resume' })
    expect(t.record).not.toHaveBeenCalled()
  })
})
