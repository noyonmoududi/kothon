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

export function openDatabase(file: string): Database.Database {
  const db = new Database(file)
  try {
    db.pragma('journal_mode = WAL')
    runMigrations(db)
  } catch (error) {
    db.close()
    throw error
  }
  return db
}
