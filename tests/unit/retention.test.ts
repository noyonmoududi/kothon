import { RETENTION_CHECK_MS } from '@shared/constants'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openDatabase, resetDatabase } from '../../src/main/db/client'
import { createDictationsRepo } from '../../src/main/db/repos/dictations'
import { createSettingsRepo } from '../../src/main/db/repos/settings'
import { createRetention } from '../../src/main/retention'

const START = Date.parse('2026-03-01T12:00:00.000Z')
const DAY = 24 * 60 * 60 * 1000

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
})
afterEach(() => vi.useRealTimers())

function setup(days: number) {
  const db = openDatabase(':memory:')
  const dictations = createDictationsRepo(db)
  const insert = db.prepare(
    `INSERT INTO dictations (text, raw_text, mode, provider_id, source, created_at)
     VALUES (?, 'raw', 'dictation', 'gemini', 'hotkey', ?)`,
  )
  const settings = { days }
  const onRemoved = vi.fn()
  const retention = createRetention({
    days: () => settings.days,
    removeBefore: dictations.removeBefore,
    onRemoved,
    log: { warn: vi.fn() },
  })
  return {
    settings,
    onRemoved,
    retention,
    /** Saved this many days before the start. */
    add: (text: string, age: number) => insert.run(text, new Date(START - age * DAY).toISOString()),
    texts: () => dictations.list({ query: '', limit: 100 }).items.map(({ text }) => text),
  }
}

describe('retention', () => {
  it('deletes rows older than the period at the start', () => {
    const { retention, add, texts, onRemoved } = setup(7)
    add('old', 8)
    add('recent', 6)

    retention.start()

    expect(texts()).toEqual(['recent'])
    expect(onRemoved).toHaveBeenCalledOnce()
    retention.destroy()
  })

  it('deletes rows as they expire while running, until destroyed', () => {
    const { retention, add, texts } = setup(7)
    add('almost', 7 - 1 / 48)
    retention.start()
    expect(texts()).toEqual(['almost'])

    vi.advanceTimersByTime(RETENTION_CHECK_MS)

    expect(texts()).toEqual([])
    retention.destroy()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('keeps everything when the period is 0, and follows a changed period', () => {
    const { retention, settings, add, texts, onRemoved } = setup(0)
    add('ancient', 4000)
    retention.run()
    expect(texts()).toEqual(['ancient'])
    expect(onRemoved).not.toHaveBeenCalled()

    settings.days = 30
    retention.run()

    expect(texts()).toEqual([])
  })
})

describe('clear all data', () => {
  it('empties every table and leaves no text in the files', () => {
    vi.useRealTimers()
    const folder = mkdtempSync(join(tmpdir(), 'kothon-reset-'))
    const file = join(folder, 'kothon.db')
    const db = openDatabase(file)
    try {
      const settings = createSettingsRepo(db, { warn: vi.fn() })
      const dictations = createDictationsRepo(db)
      settings.update({ theme: 'dark', historyRetentionDays: 30 })
      dictations.add({
        text: 'a-private-sentence',
        rawText: 'a-private-sentence',
        mode: 'dictation',
        providerId: 'gemini',
        source: 'hotkey',
      })
      db.exec(`INSERT INTO usage_events (provider, model, kind, ok, latency_ms)
        VALUES ('gemini', 'm', 'stt', 1, 1)`)
      db.prepare("UPDATE providers SET encrypted_key = ? WHERE id = 'gemini'").run(
        Buffer.from('made-up-cipher'),
      )
      db.exec("INSERT INTO providers (id, kind, name) VALUES ('mine', 'custom', 'Mine')")
      db.exec("CREATE TABLE later_feature (note TEXT); INSERT INTO later_feature VALUES ('x')")

      resetDatabase(db)

      expect(dictations.list({ query: '', limit: 10 }).total).toBe(0)
      expect(db.prepare('SELECT COUNT(*) FROM usage_events').pluck().get()).toBe(0)
      expect(db.prepare('SELECT id, encrypted_key AS key FROM providers').all()).toEqual(
        ['gemini', 'deepgram', 'openai'].map((id) => ({ id, key: null })),
      )
      expect(settings.get()).toMatchObject({ theme: 'system', historyRetentionDays: 0 })
      const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").pluck().all()
      expect(tables).not.toContain('later_feature')
      const bytes = readFileSync(file).toString('latin1')
      expect(bytes).not.toContain('a-private-sentence')
      expect(bytes).not.toContain('made-up-cipher')
    } finally {
      db.close()
      rmSync(folder, { recursive: true, force: true })
    }
  })
})
