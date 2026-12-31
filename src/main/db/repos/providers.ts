import type { ProviderKind } from '@shared/providers'
import type Database from 'better-sqlite3'

export interface ProviderRow {
  id: string
  kind: ProviderKind
  name: string
  enabled: boolean
  /** Custom providers only. A built-in one takes its model from the settings. */
  model: string | null
  endpoint: string | null
}

export type NewProvider = Omit<ProviderRow, 'enabled'>

/** The configured providers in priority order. Keys are handled by the secrets service. */
export function createProvidersRepo(db: Database.Database) {
  const select = db.prepare<[], Omit<ProviderRow, 'enabled'> & { enabled: number }>(
    'SELECT id, kind, name, enabled, model, endpoint FROM providers ORDER BY position, id',
  )
  const insert = db.prepare<[NewProvider]>(
    `INSERT INTO providers (id, kind, name, model, endpoint, position)
     VALUES (@id, @kind, @name, @model, @endpoint,
       (SELECT coalesce(max(position), -1) + 1 FROM providers))`,
  )
  const remove = db.prepare<[string]>('DELETE FROM providers WHERE id = ?')
  const enable = db.prepare<[number, string]>('UPDATE providers SET enabled = ? WHERE id = ?')
  const rename = db.prepare<[string, string]>('UPDATE providers SET model = ? WHERE id = ?')
  const move = db.prepare<[number, string]>('UPDATE providers SET position = ? WHERE id = ?')

  const list = (): ProviderRow[] =>
    select.all().map((row) => ({ ...row, enabled: row.enabled === 1 }))

  return {
    list,
    add: (provider: NewProvider) => void insert.run(provider),
    /** Custom providers only. */
    setModel: (id: string, model: string) => void rename.run(model, id),
    /** Takes the stored key with it. */
    remove: (id: string) => void remove.run(id),
    setEnabled: (id: string, enabled: boolean) => void enable.run(Number(enabled), id),
    /** `ids` must name every provider exactly once. */
    reorder(ids: readonly string[]): void {
      const known = new Set(list().map(({ id }) => id))
      if (new Set(ids).size !== ids.length || ids.length !== known.size) {
        throw new Error('The order does not name every provider once')
      }
      db.transaction(() => {
        ids.forEach((id, position) => {
          if (move.run(position, id).changes === 0) throw new Error('Unknown provider')
        })
      })()
    },
  }
}

export type ProvidersRepo = ReturnType<typeof createProvidersRepo>
