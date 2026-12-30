import { describe, expect, it, vi } from 'vitest'
import { createDictation } from '../../src/main/dictation'

function setup() {
  const effects = { start: vi.fn(), stop: vi.fn(), cancel: vi.fn(), busy: vi.fn() }
  return { effects, dictation: createDictation(effects) }
}

describe('dictation state machine', () => {
  it('starts on the first press and stops on the second', () => {
    const { effects, dictation } = setup()

    dictation.press()
    expect(dictation.state()).toBe('listening')
    expect(effects.start).toHaveBeenCalledOnce()

    dictation.press()
    expect(dictation.state()).toBe('processing')
    expect(effects.stop).toHaveBeenCalledOnce()
  })

  it('ignores presses while processing and listens again after finish', () => {
    const { effects, dictation } = setup()
    dictation.press()
    dictation.press()

    dictation.press()
    expect(effects.start).toHaveBeenCalledOnce()
    expect(effects.stop).toHaveBeenCalledOnce()

    dictation.finish()
    dictation.press()
    expect(effects.start).toHaveBeenCalledTimes(2)
  })

  it('cancels only when something is running, and ignores finish while listening', () => {
    const { effects, dictation } = setup()
    dictation.cancel()
    expect(effects.cancel).not.toHaveBeenCalled()

    dictation.press()
    dictation.finish()
    expect(dictation.state()).toBe('listening')

    dictation.cancel()
    expect(dictation.state()).toBe('idle')
    expect(effects.cancel).toHaveBeenCalledOnce()
  })
})

describe('hold and tap timing', () => {
  function timed() {
    const effects = { start: vi.fn(), stop: vi.fn(), cancel: vi.fn(), busy: vi.fn() }
    let time = 0
    const dictation = createDictation(effects, () => time)
    const pressFor = (mode: 'toggle' | 'hold' | 'both', ms: number) => {
      dictation.keyDown(mode)
      time += ms
      dictation.keyUp(mode)
    }
    return { effects, dictation, pressFor }
  }

  it('hold records only while the key is down, ignoring repeats', () => {
    const { effects, dictation } = timed()

    dictation.keyDown('hold')
    dictation.keyDown('hold')
    expect(dictation.state()).toBe('listening')
    expect(effects.stop).not.toHaveBeenCalled()

    dictation.keyUp('hold')
    expect(dictation.state()).toBe('processing')
    expect(effects.start).toHaveBeenCalledOnce()
    expect(effects.stop).toHaveBeenCalledOnce()
  })

  it.each([
    [50, 'listening'],
    [450, 'listening'],
    [451, 'processing'],
  ])('both: a press of %i ms leaves it %s', (ms, state) => {
    const { dictation, pressFor } = timed()

    pressFor('both', ms)

    expect(dictation.state()).toBe(state)
  })

  it('both: the second tap stops, however long it is held', () => {
    const { effects, dictation, pressFor } = timed()
    pressFor('both', 100)

    pressFor('both', 900)

    expect(dictation.state()).toBe('processing')
    expect(effects.stop).toHaveBeenCalledOnce()
  })

  it('toggle ignores the release, and cancel forgets a held key', () => {
    const { effects, dictation, pressFor } = timed()
    pressFor('toggle', 900)
    expect(dictation.state()).toBe('listening')

    dictation.keyDown('both')
    dictation.cancel()
    dictation.keyDown('both')

    expect(dictation.state()).toBe('listening')
    expect(effects.start).toHaveBeenCalledTimes(2)
  })
})

describe('a press while processing', () => {
  it.each(['toggle', 'hold', 'both'] as const)('gives a hint in %s mode', (mode) => {
    const effects = { start: vi.fn(), stop: vi.fn(), cancel: vi.fn(), busy: vi.fn() }
    const dictation = createDictation(effects)
    dictation.press()
    dictation.press()

    dictation.keyDown(mode)

    expect(effects.busy).toHaveBeenCalledOnce()
    expect(effects.start).toHaveBeenCalledOnce()
    expect(dictation.state()).toBe('processing')
  })

  it('resumes processing only when idle', () => {
    const effects = { start: vi.fn(), stop: vi.fn(), cancel: vi.fn(), busy: vi.fn() }
    const dictation = createDictation(effects)

    expect(dictation.resume()).toBe(true)
    expect(dictation.state()).toBe('processing')
    expect(dictation.resume()).toBe(false)
  })
})
