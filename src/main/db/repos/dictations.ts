import {
  dictationSchema,
  newDictationSchema,
  type Dictation,
  type HistoryPage,
  type HistoryRequest,
  type NewDictation,
} from '@shared/history'
import type Database from 'better-sqlite3'

const COLUMNS = `id, text, raw_text AS rawText, lang, mode, provider_id AS providerId, source,
  file_name AS fileName, created_at AS createdAt`
const MATCHES = `text LIKE ? ESCAPE '\\'`

/** `%` and `_` in a search are ordinary characters. */
const pattern = (query: string) => `%${query.normalize('NFC').replace(/[\\%_]/g, '\\$&')}%`

/** A stored row, with empty columns left out. */
const toDictation = (row: Record<string, unknown>): Dictation =>
  dictationSchema.parse(Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null)))

export function createDictationsRepo(db: Database.Database) {
  const insert = db.prepare(
    `INSERT INTO dictations (text, raw_text, lang, mode, provider_id, source, file_name)
     VALUES (@text, @rawText, @lang, @mode, @providerId, @source, @fileName)`,
  )
  const select = db.prepare<[string, number], Record<string, unknown>>(
    `SELECT ${COLUMNS} FROM dictations WHERE ${MATCHES} ORDER BY id DESC LIMIT ?`,
  )
  const count = db.prepare<[string], number>(`SELECT COUNT(*) FROM dictations WHERE ${MATCHES}`)
  const byId = db.prepare<[number], Record<string, unknown>>(
    `SELECT ${COLUMNS} FROM dictations WHERE id = ?`,
  )
  const remove = db.prepare<[number]>('DELETE FROM dictations WHERE id = ?')
  const clear = db.prepare('DELETE FROM dictations')
  const removeOlder = db.prepare<[string]>('DELETE FROM dictations WHERE created_at < ?')

  /** The write-ahead log can still hold the text, so it is emptied after a deletion. */
  const emptyLog = () => void db.pragma('wal_checkpoint(TRUNCATE)')

  return {
    add(record: NewDictation): void {
      const { lang = null, fileName = null, text, ...rest } = newDictationSchema.parse(record)
      // Some Bangla letters can be written as one or two code points that look the same.
      // Search normalizes the query in the same way.
      insert.run({ ...rest, text: text.normalize('NFC'), lang, fileName })
    },

    /** Newest first. */
    list({ query, limit }: HistoryRequest): HistoryPage {
      const like = pattern(query)
      return {
        items: select.all(like, limit).map(toDictation),
        total: count.pluck().get(like) ?? 0,
      }
    },

    get(id: number): Dictation | undefined {
      const row = byId.get(id)
      return row && toDictation(row)
    },

    remove(id: number): void {
      remove.run(id)
      emptyLog()
    },
    clear(): void {
      clear.run()
      emptyLog()
    },
    /** Takes an ISO time, the format of `created_at`. */
    removeBefore(isoTime: string): number {
      const { changes } = removeOlder.run(isoTime)
      if (changes > 0) emptyLog()
      return changes
    },
  }
}

export type DictationsRepo = ReturnType<typeof createDictationsRepo>
