/// <reference types="vite/client" />
import Database from 'better-sqlite3'

const files = import.meta.glob<string>('./migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** SQL of every migration, in file name order. Never edit an applied one. */
export const migrations = Object.keys(files)
  .sort()
  .map((name) => files[name] as string)

/** `user_version` counts the applied migrations. Each one is applied in full or not at all. */
export function runMigrations(db: Database.Database, pending: string[] = migrations): void {
  const applied = db.pragma('user_version', { simple: true }) as number
  pending.slice(applied).forEach((sql, index) => {
    db.transaction(() => {
      db.exec(sql)
      db.pragma(`user_version = ${applied + index + 1}`)
    })()
  })
}

/**
 * Deletes every table and builds the database again, as on a first start. Then the file is
 * rewritten, so nothing deleted can still be read from it.
 */
export function resetDatabase(db: Database.Database): void {
  const tables = db
    .prepare<[], string>(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\'`,
    )
    .pluck()
  // Tables can then be dropped in any order. It cannot change inside a transaction.
  db.pragma('foreign_keys = OFF')
  try {
    db.transaction(() => {
      for (const table of tables.all()) db.exec(`DROP TABLE "${table}"`)
      db.pragma('user_version = 0')
      runMigrations(db)
    })()
  } finally {
    db.pragma('foreign_keys = ON')
  }
  db.exec('VACUUM')
  db.pragma('wal_checkpoint(TRUNCATE)')
}

export function openDatabase(file: string): Database.Database {
  const db = new Database(file)
  try {
    db.pragma('journal_mode = WAL')
    // Overwrites what is deleted, so it cannot be read from the file any more.
    db.pragma('secure_delete = ON')
    runMigrations(db)
  } catch (error) {
    db.close()
    throw error
  }
  return db
}
