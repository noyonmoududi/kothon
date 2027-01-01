import { GEMINI_ID, GEMINI_NAME } from '@shared/constants'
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

/** The Gemini API key, encrypted for the Windows user account. Only the encrypted blob is stored. */
export function createSecrets(
  db: Database.Database,
  safeStorage: Encryptor,
  log: Pick<Logger, 'warn'>,
) {
  const select = db
    .prepare<[], Buffer | null>(`SELECT encrypted_key FROM providers WHERE id = '${GEMINI_ID}'`)
    .pluck()
  // An older version could remove the row.
  const store = db.prepare<[Buffer]>(
    `INSERT INTO providers (id, kind, name, encrypted_key)
     VALUES ('${GEMINI_ID}', '${GEMINI_ID}', '${GEMINI_NAME}', ?)
     ON CONFLICT(id) DO UPDATE SET encrypted_key = excluded.encrypted_key`,
  )
  // Matches the old blob, so a key deleted or replaced meanwhile is left alone.
  const reEncrypt = db.prepare<[Buffer, Buffer]>(
    `UPDATE providers SET encrypted_key = ? WHERE id = '${GEMINI_ID}' AND encrypted_key = ?`,
  )
  const clear = db.prepare(`UPDATE providers SET encrypted_key = NULL WHERE id = '${GEMINI_ID}'`)

  /** The plaintext key, for provider calls in main. It must never cross IPC or be logged. */
  async function getKey(): Promise<string | undefined> {
    const blob = select.get()
    if (!blob) return undefined
    try {
      const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(blob)
      if (shouldReEncrypt) {
        reEncrypt.run(await safeStorage.encryptStringAsync(result), blob)
      }
      return result
    } catch {
      // The error is left out of the log: it may quote what was being decrypted.
      log.warn('Could not decrypt the stored key')
      return undefined
    }
  }

  /** Whether a key is stored, without decrypting it. */
  const hasKey = (): boolean => Boolean(select.get())

  async function status(): Promise<KeyStatus> {
    const key = await getKey()
    // Read again: the key may have been deleted while it was being decrypted.
    if (!select.get()) return { hasKey: false }
    return key === undefined ? { hasKey: true } : { hasKey: true, last4: key.slice(-4) }
  }

  async function setKey(key: string): Promise<SetKeyResult> {
    if (!(await safeStorage.isAsyncEncryptionAvailable())) {
      return { saved: false, explanation: ENCRYPTION_UNAVAILABLE }
    }
    store.run(await safeStorage.encryptStringAsync(key))
    return { saved: true, status: { hasKey: true, last4: key.slice(-4) } }
  }

  function deleteKey(): KeyStatus {
    clear.run()
    return { hasKey: false }
  }

  return { getKey, hasKey, status, setKey, deleteKey }
}

export type Secrets = ReturnType<typeof createSecrets>
