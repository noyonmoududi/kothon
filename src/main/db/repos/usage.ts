import type Database from 'better-sqlite3'
import type { UsageEvent } from '../../providers/usage'

export function createUsageRepo(db: Database.Database) {
  const insert = db.prepare(
    `INSERT INTO usage_events (provider, model, kind, tokens, seconds, ok, latency_ms)
     VALUES (@provider, @model, @kind, @tokens, @seconds, @ok, @latencyMs)`,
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
  }
}

export type UsageRepo = ReturnType<typeof createUsageRepo>
