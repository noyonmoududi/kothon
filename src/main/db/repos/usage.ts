import type Database from 'better-sqlite3'
import type { UsageEvent } from '../../providers/usage'

/** Totals for one provider on one day of the local calendar. */
export interface DailyUsage {
  day: string
  provider: string
  calls: number
  failures: number
  seconds: number
  tokens: number
  averageLatencyMs: number
}

export function createUsageRepo(db: Database.Database) {
  const insert = db.prepare(
    `INSERT INTO usage_events (provider, model, kind, tokens, seconds, ok, latency_ms)
     VALUES (@provider, @model, @kind, @tokens, @seconds, @ok, @latencyMs)`,
  )
  const daily = db.prepare<[string], DailyUsage>(
    `SELECT date(created_at, 'localtime') AS day, provider,
       COUNT(*) AS calls,
       SUM(ok = 0) AS failures,
       TOTAL(seconds) AS seconds,
       CAST(TOTAL(tokens) AS INTEGER) AS tokens,
       CAST(ROUND(AVG(latency_ms)) AS INTEGER) AS averageLatencyMs
     FROM usage_events
     WHERE created_at >= ?
     GROUP BY day, provider
     ORDER BY day, provider`,
  )

  return {
    add({ provider, model, kind, tokens, seconds, ok, latencyMs }: UsageEvent): void {
      // Column by column, so that nothing else on the object can ever be stored.
      insert.run({
        provider,
        model,
        kind,
        tokens: tokens ?? null,
        seconds: seconds ?? null,
        ok: ok ? 1 : 0,
        latencyMs: Math.round(latencyMs),
      })
    },

    /** `since` is an ISO 8601 UTC time. */
    byDayAndProvider: (since: string): DailyUsage[] => daily.all(since),
  }
}

export type UsageRepo = ReturnType<typeof createUsageRepo>
