import type Database from 'better-sqlite3'
import { DEFAULT_SETTINGS } from '@shared/schemas'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { openDatabase } from '../../src/main/db/client'
import { createSettingsRepo, type SettingsMigration } from '../../src/main/db/repos/settings'

let db: Database.Database
const log = { warn: vi.fn() }

beforeEach(() => {
  db = openDatabase(':memory:')
  log.warn.mockClear()
})

const store = (key: string, value: string) =>
  db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value)

describe('settings repo', () => {
  it('returns the defaults from an empty database', () => {
    expect(createSettingsRepo(db, log).get()).toEqual(DEFAULT_SETTINGS)
  })

  it('keeps updates across instances and leaves other settings alone', () => {
    createSettingsRepo(db, log).update({ theme: 'dark' })

    expect(createSettingsRepo(db, log).get()).toEqual({ ...DEFAULT_SETTINGS, theme: 'dark' })
  })

  it.each([
    ['a wrong type', '"purple-ish"'],
    ['broken JSON', '{secret-value'],
  ])('falls back to the default for %s and logs the name only', (_name, stored) => {
    const repo = createSettingsRepo(db, log)
    repo.update({ closeToTray: false })
    store('theme', stored)

    expect(repo.get()).toEqual({ ...DEFAULT_SETTINGS, closeToTray: false })
    expect(log.warn).toHaveBeenCalledWith(expect.any(String), { setting: 'theme' })
    expect(JSON.stringify(log.warn.mock.calls)).not.toMatch(/purple|secret/)
  })

  it('refuses to write an invalid value', () => {
    const repo = createSettingsRepo(db, log)

    expect(() => repo.update({ theme: 'blue' as never })).toThrow()
    expect(repo.get()).toEqual(DEFAULT_SETTINGS)
  })

  it('migrates stored values forward once after a version bump', () => {
    createSettingsRepo(db, log, [])
    store('dark', 'true')
    const migration = vi.fn<SettingsMigration>((stored) => {
      if (stored.get('dark') === 'true') stored.set('theme', '"dark"')
      stored.delete('dark')
    })

    expect(createSettingsRepo(db, log, [migration]).get().theme).toBe('dark')
    createSettingsRepo(db, log, [migration])

    expect(migration).toHaveBeenCalledOnce()
    expect(db.prepare("SELECT value FROM settings WHERE key = 'dark'").get()).toBeUndefined()
  })

  it('does not run migrations on a new database', () => {
    const migration = vi.fn()

    createSettingsRepo(db, log, [migration])

    expect(migration).not.toHaveBeenCalled()
  })
})
