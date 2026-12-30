import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  DEFAULT_DEEPGRAM_STT_MODEL,
  DEFAULT_GEMINI_STT_MODEL,
  DEFAULT_OPENAI_STT_MODEL,
} from '../../src/shared/constants'
import { wavDurationMs } from '../../src/shared/wav'
import { createDeepgramProvider } from '../../src/main/providers/deepgram'
import { createGeminiProvider } from '../../src/main/providers/gemini'
import { createOpenAIProvider } from '../../src/main/providers/openai'
import type { Suite } from '../suite'

const AUDIO_DIR = join(import.meta.dirname, '..', 'audio')

function apiKey(name: string): string | undefined {
  try {
    process.loadEnvFile(join(import.meta.dirname, '..', '..', '.env'))
  } catch {
    // No file: the key can come from the environment.
  }
  return process.env[name]
}

/** Prices are per minute of audio, from each provider's pricing page, December 2026. */
const PROVIDERS = {
  gemini: {
    create: createGeminiProvider,
    keyName: 'GEMINI_API_KEY',
    model: DEFAULT_GEMINI_STT_MODEL,
    // Audio input only. Output text is extra.
    usdPerMinute: 0.0019,
  },
  deepgram: {
    create: createDeepgramProvider,
    keyName: 'DEEPGRAM_API_KEY',
    model: DEFAULT_DEEPGRAM_STT_MODEL,
    // Multilingual rate: the suite gives no language hint.
    usdPerMinute: 0.0052,
  },
  openai: {
    create: createOpenAIProvider,
    keyName: 'OPENAI_API_KEY',
    model: DEFAULT_OPENAI_STT_MODEL,
    usdPerMinute: 0.0045,
  },
}

/** One provider per run: `EV01_PROVIDER=deepgram npm run eval -- --suite EV-01`. */
const name = process.env['EV01_PROVIDER'] || 'gemini'
if (!Object.hasOwn(PROVIDERS, name)) throw new Error(`EV01_PROVIDER: unknown provider ${name}`)
const { create, keyName, model, usdPerMinute } = PROVIDERS[name as keyof typeof PROVIDERS]

const provider = create({ getApiKey: () => apiKey(keyName), getModel: () => model })

/** STT accuracy on the developer's own recordings, made with `evals/record.html`. */
export const suite: Suite = {
  id: 'EV-01',
  dataset: 'ev-01.jsonl',
  // The transcription models take no prompt.
  promptVersion: 'none',
  provider: {
    name,
    model,
    async run({ input }, signal) {
      const audio = await readFile(join(AUDIO_DIR, input))
      // No language hint, as in dictation with automatic language.
      const { text } = await provider.transcribe(audio, 'audio/wav', { signal })
      const durationMs = wavDurationMs(new Uint8Array(audio).buffer) ?? 0
      return { output: text, costUsd: (durationMs / 60_000) * usdPerMinute }
    },
  },
  hardChecks: [],
  // Baseline first: record the error rates as `baselineWer` after the first full run.
  target: 0,
}
