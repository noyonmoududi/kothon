import type { Settings } from '@shared/schemas'
import type { App } from 'electron'
import { createDeepgramProvider } from './deepgram'
import { readDevKey } from './dev-key'
import { createGeminiProvider } from './gemini'
import { createOpenAIProvider } from './openai'
import { createRegistry, type ChainEntry } from './registry'
import type { STTProvider } from './types'

/** The real speech providers in their default order. TODO(P04-F04): the user's order. */
export function createSpeechChain(
  app: Pick<App, 'isPackaged' | 'getAppPath'>,
  getSettings: () => Settings,
  wrap: (provider: STTProvider, getModel: () => string) => STTProvider = (provider) => provider,
): () => ChainEntry[] {
  const define = (create: typeof createGeminiProvider, keyName: string, getModel: () => string) => {
    const getApiKey = () => readDevKey(app, keyName)
    return { provider: wrap(create({ getApiKey, getModel }), getModel), getApiKey }
  }
  const entries = [
    define(createGeminiProvider, 'GEMINI_API_KEY', () => getSettings().geminiSttModel),
    define(createDeepgramProvider, 'DEEPGRAM_API_KEY', () => getSettings().deepgramSttModel),
    define(createOpenAIProvider, 'OPENAI_API_KEY', () => getSettings().openaiSttModel),
  ]
  const registry = createRegistry(entries.map(({ provider }) => provider))
  return () =>
    registry.chain(
      entries.map(({ provider, getApiKey }) => ({
        id: provider.id,
        enabled: true,
        hasKey: getApiKey() !== undefined,
      })),
    )
}
