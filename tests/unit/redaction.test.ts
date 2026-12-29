import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import electronLog from 'electron-log/node'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { configureLogger } from '../../src/main/logger'
import { redact } from '../../src/main/redact'

// Made-up values that only have the shape of real credentials.
const secrets = [
  `AIza${'SyD3fAkE'.repeat(4)}abc`,
  `sk-proj-${'a1B2'.repeat(12)}`,
  `ghp_${'Ab12'.repeat(9)}`,
  'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl',
  '0123456789abcdef0123456789abcdef01234567',
]
const transcript =
  'please send the quarterly numbers to my manager and tell them the report is late again'
const bangla = 'আমি আজ বিকেলে অফিস থেকে বের হয়ে বাজারে যাব তারপর বাসায় ফিরে রান্না করব তুমি কি আসবে'

describe('redact', () => {
  it.each(secrets)('removes a key or token: %s', (secret) => {
    expect(redact(`request failed with ${secret} today`)).not.toContain(secret)
  })

  it.each([
    ['Authorization: Bearer abc123def456', 'abc123def456'],
    ['Authorization: Token abc123def456', 'abc123def456'],
    ['https://example.com/v1?key=short123&x=1', 'short123'],
    ['password=hunter2', 'hunter2'],
    ['{"apiKey":"tiny-key"}', 'tiny-key'],
  ])('removes the secret part of %s', (input, secret) => {
    expect(redact(input)).not.toContain(secret)
  })

  it.each([transcript, bangla, 'x'.repeat(500)])('removes long free text: %s', (text) => {
    expect(redact(text)).toMatch(/^\[redacted text/)
  })

  it('removes content and credential fields however short they are', () => {
    const result = redact({
      provider: 'gemini',
      transcript: 'call mom',
      nested: [{ apiKey: 'abc', clipboard: 'pin 4821' }],
    })

    expect(JSON.stringify(result)).not.toMatch(/call mom|abc|4821/)
    expect(result).toMatchObject({ provider: 'gemini' })
  })

  it('keeps the type of an error but not the text it quotes', () => {
    const error = new SyntaxError(`Unexpected token in "${transcript}" for ${secrets[0]}`)

    const result = JSON.stringify(redact(error))

    expect(result).toContain('SyntaxError')
    expect(result).not.toContain('quarterly')
    expect(result).not.toContain(secrets[0])
  })

  it('survives circular and binary values', () => {
    const value: Record<string, unknown> = { audio: 'x', chunk: Buffer.from('secret') }
    value['self'] = value

    expect(() => JSON.stringify(redact(value))).not.toThrow()
  })

  it('leaves short technical messages alone', () => {
    expect(redact('Database migrated to version 2')).toBe('Database migrated to version 2')
  })
})

describe('configureLogger', () => {
  let folder: string
  let count = 0

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'kothon-log-'))
  })
  afterEach(() => rmSync(folder, { recursive: true, force: true }))

  function logger(options: { debug?: boolean; maxSize?: number } = {}) {
    const instance = electronLog.create({ logId: `test-${count++}` })
    const file = join(folder, 'main.log')
    const log = configureLogger(instance, { file, debug: false, ...options })
    log.transports.console.level = false
    return { log, read: () => readFileSync(file, 'utf8') }
  }

  it('writes no key, token or transcript to the log file', () => {
    const { log, read } = logger()

    log.error('Provider failed', { apiKey: secrets[0] }, secrets[1], new Error(transcript))
    log.info(`Authorization: Bearer ${secrets[3]}`)
    log.info(bangla)

    const output = read()
    expect(output).toContain('Provider failed')
    for (const secret of [...secrets, 'quarterly', 'বাজারে']) expect(output).not.toContain(secret)
  })

  it('writes debug lines only with the debug flag, still redacted', () => {
    const off = logger()
    off.log.info('started')
    off.log.debug('hidden detail')
    expect(off.read()).not.toContain('hidden detail')

    const on = logger({ debug: true })
    on.log.debug('extra detail', secrets[0])
    expect(on.read()).toContain('extra detail')
    expect(on.read()).not.toContain(secrets[0])
  })

  it('rotates and stays under the size cap', () => {
    const maxSize = 2000
    const { log } = logger({ maxSize })

    for (let line = 0; line < 500; line++) log.info('line number', line)

    const files = readdirSync(folder)
    expect(files.sort()).toEqual(['main.log', 'main.old.log'])
    // A file is rotated after the line that crosses the cap, so allow one line over.
    for (const file of files) expect(statSync(join(folder, file)).size).toBeLessThan(maxSize + 200)
  })
})
