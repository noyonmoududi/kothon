import {
  DEFAULT_SETTINGS,
  settingsSchema,
  type Settings,
  type SettingsPatch,
} from '@shared/schemas'
import type Database from 'better-sqlite3'
import type { Logger } from '../../logger'

/** Changes the stored JSON values from one settings version to the next. */
export type SettingsMigration = (stored: Map<string, string>) => void

/** Append one entry whenever a stored setting is renamed or changes shape. */
const settingsMigrations: SettingsMigration[] = []

const VERSION_KEY = 'version'

export function createSettingsRepo(
  db: Database.Database,
  log: Pick<Logger, 'warn'>,
  migrations: SettingsMigration[] = settingsMigrations,
) {
  const select = db.prepare<[], { key: string; value: string }>('SELECT key, value FROM settings')
  const upsert = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  )
  const remove = db.prepare('DELETE FROM settings WHERE key = ?')
  const readAll = () => new Map(select.all().map((row) => [row.key, row.value]))

  function migrate(): void {
    const stored = readAll()
    const version = migrations.length + 1
    const from = Number(stored.get(VERSION_KEY) ?? version)

    db.transaction(() => {
      const next = new Map(stored)
      migrations.slice(Math.max(from - 1, 0)).forEach((migration) => migration(next))
      for (const key of stored.keys()) if (!next.has(key)) remove.run(key)
      for (const [key, value] of next) upsert.run(key, value)
      upsert.run(VERSION_KEY, String(Math.max(from, version)))
    })()
  }

  function get(): Settings {
    const stored = readAll()
    const result: Record<string, unknown> = { ...DEFAULT_SETTINGS }

    for (const [key, schema] of Object.entries(settingsSchema.shape)) {
      const json = stored.get(key)
      if (json === undefined) continue
      try {
        result[key] = schema.parse(JSON.parse(json))
      } catch {
        // The stored value is left out of the log: it may be anything.
        log.warn('Invalid stored setting, using the default', { setting: key })
      }
    }
    return settingsSchema.parse(result)
  }

  function update(patch: SettingsPatch): Settings {
    const next = settingsSchema.partial().parse(patch)
    db.transaction(() => {
      for (const [key, value] of Object.entries(next)) {
        if (value !== undefined) upsert.run(key, JSON.stringify(value))
      }
    })()
    return get()
  }

  migrate()
  return { get, update }
}

export type SettingsRepo = ReturnType<typeof createSettingsRepo>
