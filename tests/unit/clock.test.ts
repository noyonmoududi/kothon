import { describe, expect, it } from 'vitest'
import {
  clockElapsed,
  formatClock,
  isPaused,
  pauseClock,
  resumeClock,
  startClock,
} from '../../src/shared/clock'

describe('recording clock', () => {
  it('does not count the time it was paused', () => {
    let clock = startClock(1000)
    expect(clockElapsed(clock, 4000)).toBe(3000)

    clock = pauseClock(clock, 4000)
    expect(isPaused(clock)).toBe(true)
    expect(clockElapsed(clock, 60_000)).toBe(3000)

    clock = resumeClock(clock, 60_000)
    expect(clockElapsed(clock, 62_000)).toBe(5000)
  })

  it('ignores a second pause or resume', () => {
    const paused = pauseClock(startClock(0), 2000)
    expect(pauseClock(paused, 9000)).toBe(paused)
    const running = resumeClock(paused, 10_000)
    expect(resumeClock(running, 20_000)).toBe(running)
  })

  it('never goes backwards', () => {
    expect(clockElapsed(startClock(5000), 4000)).toBe(0)
  })

  it('formats minutes, seconds and hours', () => {
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(7400)).toBe('0:07')
    expect(formatClock(750_000)).toBe('12:30')
    expect(formatClock(3_723_000)).toBe('1:02:03')
  })
})
