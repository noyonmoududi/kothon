import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { migrations, openDatabase } from '../../src/main/db/client'
import { createDictationsRepo } from '../../src/main/db/repos/dictations'
import type { NewDictation } from '../../src/shared/history'

const record = (text: string): NewDictation => ({
  text,
  rawText: text.toLowerCase(),
  lang: 'en',
  mode: 'dictation',
  providerId: 'gemini',
  source: 'hotkey',
})

const folders: string[] = []
afterEach(() =>
  folders.splice(0).forEach((folder) => rmSync(folder, { recursive: true, force: true })),
)

function open(file = ':memory:') {
  const db = openDatabase(file)
  return { db, repo: createDictationsRepo(db) }
}
const all = { query: '', limit: 100 }
const texts = (page: { items: { text: string }[] }) => page.items.map((item) => item.text)

describe('dictation history', () => {
  it('returns every field, newest first', () => {
    const { repo } = open()
    repo.add(record('First'))
    repo.add({ ...record('দ্বিতীয়'), lang: undefined, source: 'file', fileName: 'a.wav' })

    const { items, total } = repo.list(all)

    expect(total).toBe(2)
    expect(texts({ items })).toEqual(['দ্বিতীয়', 'First'])
    expect(items[1]).toEqual({
      ...record('First'),
      id: 1,
      createdAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/),
    })
    expect(items[0]).toMatchObject({ source: 'file', fileName: 'a.wav' })
    expect(items[0]).not.toHaveProperty('lang')
  })

  it('searches without regard to case and takes wildcards literally', () => {
    const { repo } = open()
    for (const text of ['Send the Report', '100% sure', 'a_b', 'back\\slash', 'বাংলা লেখা']) {
      repo.add(record(text))
    }
    const found = (query: string) => texts(repo.list({ query, limit: 100 }))

    expect(found('report')).toEqual(['Send the Report'])
    expect(found('%')).toEqual(['100% sure'])
    expect(found('_')).toEqual(['a_b'])
    expect(found('\\')).toEqual(['back\\slash'])
    expect(found('লেখা')).toEqual(['বাংলা লেখা'])
    expect(found('missing')).toEqual([])
  })

  it('BUG-029 normalizes the text of rows saved by an older version', () => {
    const { db, repo } = open()
    repo.add(record('x'))
    db.prepare('UPDATE dictations SET text = ?').run('\u09DC \u09DD \u09DF')
    db.exec(migrations[3]!)

    expect(repo.get(1)?.text).toBe('\u09DC \u09DD \u09DF'.normalize('NFC'))
  })

  it('survives a restart', () => {
    const folder = mkdtempSync(join(tmpdir(), 'kothon-history-'))
    folders.push(folder)
    const file = join(folder, 'kothon.db')
    const first = open(file)
    first.repo.add(record('Kept'))
    first.db.close()

    const second = open(file)

    expect(texts(second.repo.list(all))).toEqual(['Kept'])
    second.db.close()
  })

  it('really removes deleted rows', () => {
    const { db, repo } = open()
    for (const text of ['One', 'Two', 'Three']) repo.add(record(text))
    const rows = () => db.prepare('SELECT COUNT(*) FROM dictations').pluck().get()

    repo.remove(2)
    expect(rows()).toBe(2)
    expect(repo.get(2)).toBeUndefined()
    expect(texts(repo.list(all))).toEqual(['Three', 'One'])

    repo.clear()
    expect(rows()).toBe(0)
  })

  it('searches 5,000 rows instantly', () => {
    const { db, repo } = open()
    const sentence = 'the quick brown fox jumps over the lazy dog and keeps running '.repeat(4)
    db.transaction(() => {
      for (let index = 0; index < 5000; index++) repo.add(record(`${sentence}${index}`))
    })()

    const started = performance.now()
    const page = repo.list({ query: 'dog and keeps', limit: 50 })
    const rare = repo.list({ query: ' 4999', limit: 50 })
    const none = repo.list({ query: 'nowhere', limit: 50 })
    const elapsed = performance.now() - started

    expect([page.total, page.items.length, rare.total, none.total]).toEqual([5000, 50, 1, 0])
    // Three searches. A keystroke should feel immediate, well under 100 ms each.
    expect(elapsed).toBeLessThan(300)
  })
})
