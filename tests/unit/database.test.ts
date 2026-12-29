import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { migrations, openDatabase, runMigrations } from '../../src/main/db/client'

const tables = (db: Database.Database) =>
  db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").pluck().all()
const version = (db: Database.Database) => db.pragma('user_version', { simple: true })

describe('migrations', () => {
  let folder: string
  let file: string

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'kothon-db-'))
    file = join(folder, 'kothon.db')
  })
  afterEach(() => rmSync(folder, { recursive: true, force: true }))

  it('creates the database and runs every migration on a fresh start', () => {
    const db = openDatabase(file)

    expect(migrations.length).toBeGreaterThan(0)
    expect(version(db)).toBe(migrations.length)
    expect(tables(db)).toContain('settings')
    expect(db.pragma('journal_mode', { simple: true })).toBe('wal')
    db.close()
  })

  it('does not run an applied migration again', () => {
    openDatabase(file).close()

    const db = openDatabase(file)

    expect(version(db)).toBe(migrations.length)
    db.close()
  })

  it('runs only the new migrations of an older database', () => {
    const db = new Database(':memory:')
    runMigrations(db, ['CREATE TABLE one (id)'])

    runMigrations(db, ['CREATE TABLE one (id)', 'CREATE TABLE two (id)'])

    expect(version(db)).toBe(2)
    expect(tables(db)).toEqual(['one', 'two'])
    db.close()
  })

  it('rolls a failed migration back completely and keeps the earlier ones', () => {
    const db = new Database(':memory:')
    const broken = 'CREATE TABLE half (id); INSERT INTO missing VALUES (1);'

    expect(() => runMigrations(db, ['CREATE TABLE one (id)', broken])).toThrow()

    expect(version(db)).toBe(1)
    expect(tables(db)).toEqual(['one'])
    db.close()
  })
})
