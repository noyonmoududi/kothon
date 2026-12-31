import { DEFAULT_SETTINGS } from '@shared/schemas'
import { describe, expect, it, vi } from 'vitest'
import { isProcessElevated } from '../../src/main/insert/elevation'
import { createSpeechProviders } from '../../src/main/providers/speech'

const keys: Record<string, string | undefined> = {}
// The real reader opens `.env`, which tests must not touch.
vi.mock('../../src/main/providers/dev-key', () => ({
  readDevKey: (_app: unknown, name: string) => keys[name],
}))

const app = { isPackaged: false, getAppPath: () => 'unused' }

describe('speech provider chain', () => {
  it('follows the configured list and marks which have a key', () => {
    keys['DEEPGRAM_API_KEY'] = 'fake-key'
    const wrap = vi.fn((provider) => provider)

    const chain = createSpeechProviders({
      app,
      getSettings: () => DEFAULT_SETTINGS,
      list: () =>
        (['gemini', 'deepgram', 'openai'] as const).map((id) => ({
          id,
          kind: id,
          name: id,
          enabled: true,
          model: null,
          endpoint: null,
        })),
      secrets: { hasKey: () => false, getKey: async () => undefined },
      wrap,
    }).chain()

    expect(chain.map(({ id, enabled, hasKey }) => [id, enabled, hasKey])).toEqual([
      ['gemini', true, false],
      ['deepgram', true, true],
      ['openai', true, false],
    ])
    // Every provider goes through the wrapper, which is what counts usage.
    expect(wrap).toHaveBeenCalledTimes(3)
  })
})

describe.runIf(process.platform === 'win32')('elevation check', () => {
  it('counts the System process and a process that is gone as elevated', () => {
    expect(isProcessElevated(4)).toBe(true)
    expect(isProcessElevated(0xfffffff0)).toBe(true)
  })
})
