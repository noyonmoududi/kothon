import { channels } from '@shared/ipc'
import electronLog from 'electron-log/node'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openDatabase } from '../../src/main/db/client'
import { registerIpcHandlers } from '../../src/main/ipc-handlers'
import { configureLogger, type Logger } from '../../src/main/logger'
import { createSecrets, ENCRYPTION_UNAVAILABLE } from '../../src/main/secrets'

// Made up, and short enough that the redaction patterns would not catch it by shape.
const KEY = 'test-key-Zq7x'

/** Reversible and never equal to its input, like the real thing. */
function fakeSafeStorage({ available = true, shouldReEncrypt = false } = {}) {
  const flip = (data: Buffer) => Buffer.from(data.map((byte) => byte ^ 0x5a))
  return {
    isAsyncEncryptionAvailable: vi.fn(async () => available),
    encryptStringAsync: vi.fn(async (text: string) => flip(Buffer.from(text))),
    decryptStringAsync: vi.fn(async (blob: Buffer) => ({
      result: flip(blob).toString(),
      shouldReEncrypt,
    })),
  }
}

let folder: string
let db: ReturnType<typeof openDatabase>

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'kothon-secrets-'))
  db = openDatabase(join(folder, 'kothon.db'))
})
afterEach(() => {
  db.close()
  rmSync(folder, { recursive: true, force: true })
})

/** Every file in the data folder: the database, its write-ahead log and the log file. */
const onDisk = () =>
  Buffer.concat(readdirSync(folder).map((name) => readFileSync(join(folder, name))))
const blobs = () =>
  db.prepare('SELECT encrypted_key FROM providers WHERE encrypted_key IS NOT NULL').pluck().all()

function setup(safeStorage = fakeSafeStorage(), log: Pick<Logger, 'warn'> = { warn: vi.fn() }) {
  const secrets = createSecrets(db, safeStorage, log)
  const handlers = new Map<string, (event: unknown, payload: unknown) => unknown>()
  registerIpcHandlers({ handle: (name, handler) => void handlers.set(name, handler as never) }, {
    secrets,
    overlayContents: () => undefined,
    editContents: () => undefined,
    editAction: vi.fn(),
  } as never)
  const invoke = async (name: string, payload: unknown) => handlers.get(name)?.({}, payload)
  return { secrets, invoke, log }
}

describe('secrets service', () => {
  it('stores only the encrypted blob and gives main the key back', async () => {
    const { secrets } = setup()

    await secrets.setKey('gemini', KEY)

    expect(blobs()).toHaveLength(1)
    await expect(secrets.getKey('gemini')).resolves.toBe(KEY)
    await expect(secrets.getKey('openai')).resolves.toBeUndefined()
    expect(onDisk().includes(KEY)).toBe(false)
  })

  it('refuses to save without encryption and explains why', async () => {
    const storage = fakeSafeStorage({ available: false })
    const { invoke } = setup(storage)

    await expect(
      invoke(channels.secretsSet.name, { providerId: 'gemini', key: KEY }),
    ).resolves.toEqual({
      ok: true,
      data: { saved: false, explanation: ENCRYPTION_UNAVAILABLE },
    })
    expect(storage.encryptStringAsync).not.toHaveBeenCalled()
    expect(blobs()).toEqual([])
  })

  it('returns no key on any channel, only the last 4 characters', async () => {
    const { invoke } = setup()
    const providerId = 'gemini'

    const responses = [
      await invoke(channels.secretsSet.name, { providerId, key: ` ${KEY}\n` }),
      await invoke(channels.secretsStatus.name, { providerId }),
      await invoke(channels.secretsDelete.name, { providerId }),
    ]

    expect(responses[1]).toEqual({ ok: true, data: { hasKey: true, last4: 'Zq7x' } })
    expect(JSON.stringify(responses)).not.toContain(KEY)
    expect(Object.values(channels).filter(({ name }) => name.startsWith('secrets:'))).toHaveLength(
      3,
    )
  })

  it('removes the blob when a key is deleted', async () => {
    const { secrets } = setup()
    await secrets.setKey('gemini', KEY)

    expect(secrets.deleteKey('gemini')).toEqual({ hasKey: false })

    expect(blobs()).toEqual([])
    await expect(secrets.getKey('gemini')).resolves.toBeUndefined()
    await expect(secrets.status('gemini')).resolves.toEqual({ hasKey: false })
  })

  it.each([
    ['a short key', { providerId: 'gemini', key: 'abc' }],
    ['a bad provider id', { providerId: '../gemini', key: KEY }],
    ['an unknown field', { providerId: 'gemini', key: KEY, plain: true }],
  ])('rejects %s without echoing it', async (_name, payload) => {
    const response = await setup().invoke(channels.secretsSet.name, payload)

    expect(response).toMatchObject({ ok: false, error: { code: 'invalid_request' } })
    expect(JSON.stringify(response)).not.toContain(KEY)
  })

  it('keeps the key out of the database and the log when things fail', async () => {
    const log = configureLogger(electronLog.create({ logId: 'secrets-test' }), {
      file: join(folder, 'kothon.log'),
      debug: true,
    })
    log.transports.console.level = false
    const storage = fakeSafeStorage()
    const { secrets, invoke } = setup(storage, log)
    await secrets.setKey('gemini', KEY)
    storage.decryptStringAsync.mockRejectedValueOnce(new Error(`cannot decrypt ${KEY}`))
    storage.encryptStringAsync.mockRejectedValueOnce(new Error(`cannot encrypt ${KEY}`))

    await expect(secrets.status('gemini')).resolves.toEqual({ hasKey: true })
    const failed = await invoke(channels.secretsSet.name, { providerId: 'openai', key: KEY })

    expect(failed).toMatchObject({ ok: false, error: { code: 'unknown' } })
    expect(JSON.stringify(failed)).not.toContain(KEY)
    expect(readFileSync(join(folder, 'kothon.log'), 'utf8')).toContain('Could not decrypt')
    expect(onDisk().includes(KEY)).toBe(false)
  })

  it('stores a re-encrypted blob when Windows asks for one', async () => {
    const storage = fakeSafeStorage({ shouldReEncrypt: true })
    const { secrets } = setup(storage)
    await secrets.setKey('gemini', KEY)

    await secrets.getKey('gemini')

    expect(storage.encryptStringAsync).toHaveBeenCalledTimes(2)
    await expect(secrets.getKey('gemini')).resolves.toBe(KEY)
  })
})
