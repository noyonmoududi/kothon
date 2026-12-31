import type { KeyStatus, SetKeyResult } from '@shared/secrets'
import type Database from 'better-sqlite3'
import type { SafeStorage } from 'electron'
import type { Logger } from './logger'

export type Encryptor = Pick<
  SafeStorage,
  'isAsyncEncryptionAvailable' | 'encryptStringAsync' | 'decryptStringAsync'
>

export const ENCRYPTION_UNAVAILABLE =
  'Windows encryption is not available, so the key was not saved. Kothon never stores a key unencrypted. Restart Windows and try again.'

/** API keys, encrypted for the Windows user account. Only the encrypted blob is stored. */
export function createSecrets(
  db: Database.Database,
  safeStorage: Encryptor,
  log: Pick<Logger, 'warn'>,
) {
  const select = db
    .prepare<[string], Buffer | null>('SELECT encrypted_key FROM providers WHERE id = ?')
    .pluck()
  const upsert = db.prepare<[string, Buffer]>(
    'INSERT INTO providers (id, encrypted_key) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET encrypted_key = excluded.encrypted_key',
  )
  // Matches the old blob, so a key deleted or replaced meanwhile is left alone.
  const reEncrypt = db.prepare<[Buffer, string, Buffer]>(
    'UPDATE providers SET encrypted_key = ? WHERE id = ? AND encrypted_key = ?',
  )
  const clear = db.prepare<[string]>('UPDATE providers SET encrypted_key = NULL WHERE id = ?')

  /** The plaintext key, for provider calls in main. It must never cross IPC or be logged. */
  async function getKey(id: string): Promise<string | undefined> {
    const blob = select.get(id)
    if (!blob) return undefined
    try {
      const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(blob)
      if (shouldReEncrypt) {
        reEncrypt.run(await safeStorage.encryptStringAsync(result), id, blob)
      }
      return result
    } catch {
      // The error is left out of the log: it may quote what was being decrypted.
      log.warn('Could not decrypt a stored key', { provider: id })
      return undefined
    }
  }

  async function status(id: string): Promise<KeyStatus> {
    const key = await getKey(id)
    // Read again: the key may have been deleted while it was being decrypted.
    if (!select.get(id)) return { hasKey: false }
    return key === undefined ? { hasKey: true } : { hasKey: true, last4: key.slice(-4) }
  }

  async function setKey(id: string, key: string): Promise<SetKeyResult> {
    if (!(await safeStorage.isAsyncEncryptionAvailable())) {
      return { saved: false, explanation: ENCRYPTION_UNAVAILABLE }
    }
    upsert.run(id, await safeStorage.encryptStringAsync(key))
    return { saved: true, status: { hasKey: true, last4: key.slice(-4) } }
  }

  function deleteKey(id: string): KeyStatus {
    clear.run(id)
    return { hasKey: false }
  }

  return { getKey, status, setKey, deleteKey }
}

export type Secrets = ReturnType<typeof createSecrets>
