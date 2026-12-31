import type { BuiltinKind } from '@shared/providers'
import type { Settings, SettingsPatch } from '@shared/schemas'
import { isKeyText } from '@shared/secrets'
import type { App } from 'electron'
import type { ProviderRow } from '../db/repos/providers'
import { createCustomProvider } from './custom'
import { createDeepgramProvider } from './deepgram'
import { readDevKey } from './dev-key'
import { createGeminiProvider } from './gemini'
import { createOpenAIProvider } from './openai'
import { createRegistry, type ChainEntry } from './registry'
import { ProviderError, type STTProvider } from './types'

const BUILTINS = {
  gemini: { create: createGeminiProvider, envName: 'GEMINI_API_KEY', model: 'geminiSttModel' },
  deepgram: {
    create: createDeepgramProvider,
    envName: 'DEEPGRAM_API_KEY',
    model: 'deepgramSttModel',
  },
  openai: { create: createOpenAIProvider, envName: 'OPENAI_API_KEY', model: 'openaiSttModel' },
} as const satisfies Record<BuiltinKind, unknown>

export interface SpeechDeps {
  app: Pick<App, 'isPackaged' | 'getAppPath'>
  getSettings: () => Settings
  list: () => ProviderRow[]
  secrets: {
    hasKey: (id: string) => boolean
    getKey: (id: string) => Promise<string | undefined>
  }
  wrap?: (provider: STTProvider, getModel: () => string) => STTProvider
  /** E2E builds only: stands in for every provider, so that none reaches the network. */
  mock?: (id: string) => STTProvider
}

/** The configured speech providers. Read on every call, so a change applies at once. */
export function createSpeechProviders({
  app,
  getSettings,
  list,
  secrets,
  wrap = (provider) => provider,
  mock,
}: SpeechDeps) {
  const devKey = ({ kind }: ProviderRow) =>
    kind === 'custom' ? undefined : readDevKey(app, BUILTINS[kind].envName)

  const modelOf = ({ id, kind, model }: ProviderRow) =>
    kind === 'custom'
      ? (list().find((row) => row.id === id)?.model ?? model ?? '')
      : getSettings()[BUILTINS[kind].model]

  /** The settings change that gives a built-in provider another model. */
  const modelPatch = (kind: BuiltinKind, model: string): SettingsPatch => ({
    [BUILTINS[kind].model]: model,
  })

  function build(row: ProviderRow): STTProvider {
    const getModel = () => modelOf(row)
    if (mock) return wrap(mock(row.id), getModel)
    // Decrypted only when a call is made.
    const getApiKey = async () => {
      const key = (await secrets.getKey(row.id)) ?? devKey(row)
      // Stored before such keys were refused. The request could not even be built.
      if (key && !isKeyText(key)) throw new ProviderError('auth', 'The key has invalid characters')
      return key
    }
    const provider =
      row.kind === 'custom'
        ? createCustomProvider({ id: row.id, endpoint: row.endpoint ?? '', getApiKey, getModel })
        : BUILTINS[row.kind].create({ getApiKey, getModel })
    return wrap(provider, getModel)
  }

  const hasDevKey = (row: ProviderRow) => devKey(row) !== undefined
  const hasKey = (row: ProviderRow) => secrets.hasKey(row.id) || hasDevKey(row)

  /** The providers in the user's priority order. */
  function chain(): ChainEntry[] {
    const rows = list()
    return createRegistry(rows.map(build)).chain(
      rows.map((row) => ({
        id: row.id,
        name: row.name,
        enabled: row.enabled,
        hasKey: mock !== undefined || hasKey(row),
      })),
    )
  }

  return { build, chain, hasKey, hasDevKey, modelOf, modelPatch }
}

export type SpeechProviders = ReturnType<typeof createSpeechProviders>
