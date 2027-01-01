import { z } from 'zod'

/**
 * How long a recording has run, without the time it was paused. `since` is when it last started
 * running, or `null` while paused. Each window computes the time itself, so no ticks are sent.
 */
export const recordingClockSchema = z.strictObject({
  elapsedMs: z.number().nonnegative(),
  since: z.number().nullable(),
})

export type RecordingClock = z.infer<typeof recordingClockSchema>

export const startClock = (now: number): RecordingClock => ({ elapsedMs: 0, since: now })

export const clockElapsed = (clock: RecordingClock, now: number): number =>
  clock.elapsedMs + (clock.since === null ? 0 : Math.max(0, now - clock.since))

export const isPaused = (clock: RecordingClock): boolean => clock.since === null

export const pauseClock = (clock: RecordingClock, now: number): RecordingClock =>
  isPaused(clock) ? clock : { elapsedMs: clockElapsed(clock, now), since: null }

export const resumeClock = (clock: RecordingClock, now: number): RecordingClock =>
  isPaused(clock) ? { elapsedMs: clock.elapsedMs, since: now } : clock

/** `0:07`, `12:30`, `1:02:03`. */
export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000)
  const seconds = String(total % 60).padStart(2, '0')
  const minutes = Math.floor(total / 60)
  if (minutes < 60) return `${minutes}:${seconds}`
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${seconds}`
}
