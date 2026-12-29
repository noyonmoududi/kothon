import { describe, expect, it, vi } from 'vitest'
import { createDictation } from '../../src/main/dictation'

function setup() {
  const effects = { start: vi.fn(), stop: vi.fn(), cancel: vi.fn() }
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
