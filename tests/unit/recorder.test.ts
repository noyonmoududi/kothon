import { describe, expect, it, vi } from 'vitest'
import type { Capture } from '../../src/renderer/overlay/capture'
import { createRecorder } from '../../src/renderer/overlay/recorder'

const fakeCapture = () => ({
  analyser: {} as AnalyserNode,
  stop: vi.fn(async () => [new Float32Array(160)]),
  close: vi.fn(),
  setPaused: vi.fn(),
})
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

function setup(open: (onLost: () => void) => Promise<Capture>) {
  const fns = { onRecorded: vi.fn(), onFailed: vi.fn(), onAnalyser: vi.fn() }
  return { ...fns, recorder: createRecorder({ open, ...fns }) }
}

describe('recorder', () => {
  it('records from start to stop and returns a WAV', async () => {
    const capture = fakeCapture()
    const { recorder, onRecorded, onAnalyser } = setup(async () => capture)

    recorder.handle({ type: 'start', id: 1 })
    await settle()
    expect(onAnalyser).toHaveBeenLastCalledWith(capture.analyser)
    recorder.handle({ type: 'stop', id: 1 })
    await settle()

    expect(onRecorded).toHaveBeenCalledWith(1, expect.any(ArrayBuffer), false)
    expect(onRecorded.mock.calls[0]?.[1].byteLength).toBe(44 + 320)
    expect(onAnalyser).toHaveBeenLastCalledWith(undefined)
  })

  it('still delivers when stop arrives before the microphone has opened', async () => {
    const capture = fakeCapture()
    const { recorder, onRecorded } = setup(async () => capture)

    recorder.handle({ type: 'start', id: 1 })
    recorder.handle({ type: 'stop', id: 1 })
    await settle()

    expect(onRecorded).toHaveBeenCalledOnce()
  })

  it('closes the microphone and delivers nothing on cancel', async () => {
    const capture = fakeCapture()
    const { recorder, onRecorded } = setup(async () => capture)

    recorder.handle({ type: 'start', id: 1 })
    recorder.handle({ type: 'cancel', id: 1 })
    await settle()

    expect(capture.close).toHaveBeenCalled()
    expect(onRecorded).not.toHaveBeenCalled()
  })

  it('reports a microphone that cannot be opened or that disappears', async () => {
    const denied = new DOMException('no', 'NotAllowedError')
    const failing = setup(() => Promise.reject(denied))
    failing.recorder.handle({ type: 'start', id: 1 })
    await settle()
    expect(failing.onFailed).toHaveBeenCalledWith(1, denied)

    let lose = () => {}
    const capture = fakeCapture()
    const lost = setup(async (onLost) => {
      lose = onLost
      return capture
    })
    lost.recorder.handle({ type: 'start', id: 2 })
    await settle()
    lose()
    await settle()
    expect(lost.onFailed).toHaveBeenCalledWith(
      2,
      expect.objectContaining({ name: 'DeviceLostError' }),
    )
    expect(capture.close).toHaveBeenCalled()
  })
})

describe('pausing the recorder', () => {
  it('pauses and resumes the open capture, and ignores another recording', async () => {
    const capture = fakeCapture()
    const { recorder } = setup(async () => capture)
    recorder.handle({ type: 'start', id: 1 })
    await settle()

    recorder.handle({ type: 'pause', id: 1 })
    recorder.handle({ type: 'pause', id: 2 })
    await settle()
    recorder.handle({ type: 'resume', id: 1 })
    await settle()

    expect(capture.setPaused.mock.calls).toEqual([[true], [false]])
  })
})
