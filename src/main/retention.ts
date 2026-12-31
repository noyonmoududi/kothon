import { RETENTION_CHECK_MS } from '@shared/constants'
import type { Logger } from './logger'

const DAY_MS = 24 * 60 * 60 * 1000

export interface RetentionDeps {
  /** How long history is kept. 0 keeps it for good. */
  days: () => number
  /** Deletes what was saved before this time, and says how many rows went. */
  removeBefore: (isoTime: string) => number
  /** Something was deleted. */
  onRemoved: () => void
  log: Pick<Logger, 'warn'>
  now?: () => number
}

/** Deletes expired history at the start, then from time to time while Kothon runs. */
export function createRetention(deps: RetentionDeps) {
  const { days, removeBefore, onRemoved, log, now = Date.now } = deps
  let timer: ReturnType<typeof setInterval> | undefined

  function run(): void {
    try {
      const kept = days()
      if (kept === 0) return
      if (removeBefore(new Date(now() - kept * DAY_MS).toISOString()) > 0) onRemoved()
    } catch (error) {
      log.warn('Old history could not be deleted', error)
    }
  }

  return {
    /** Also used after the setting changed. */
    run,
    start(): void {
      clearInterval(timer)
      timer = setInterval(run, RETENTION_CHECK_MS)
      run()
    },
    destroy: () => clearInterval(timer),
  }
}
