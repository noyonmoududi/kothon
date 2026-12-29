import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { DEFAULT_GEMINI_STT_MODEL } from '../../src/shared/constants'
import { wavDurationMs } from '../../src/shared/wav'
import { createGeminiProvider } from '../../src/main/providers/gemini'
import type { Suite } from '../suite'

const AUDIO_DIR = join(import.meta.dirname, '..', 'audio')
/** Audio input price of the default model, pricing page, December 2026. Output text is extra. */
const USD_PER_MINUTE = 0.0019

function apiKey(): string | undefined {
  try {
    process.loadEnvFile(join(import.meta.dirname, '..', '..', '.env'))
  } catch {
    // No file: the key can come from the environment.
  }
  return process.env['GEMINI_API_KEY']
}

const gemini = createGeminiProvider({
  getApiKey: apiKey,
  getModel: () => DEFAULT_GEMINI_STT_MODEL,
})

/** STT accuracy on the developer's own recordings, made with `evals/record.html`. */
export const suite: Suite = {
  id: 'EV-01',
  dataset: 'ev-01.jsonl',
  // The transcription model takes no prompt.
  promptVersion: 'none',
  provider: {
    name: 'gemini',
    model: DEFAULT_GEMINI_STT_MODEL,
    async run({ input }, signal) {
      const audio = await readFile(join(AUDIO_DIR, input))
      // No language hint, as in dictation with automatic language.
      const { text } = await gemini.transcribe(audio, 'audio/wav', { signal })
      const durationMs = wavDurationMs(new Uint8Array(audio).buffer) ?? 0
      return { output: text, costUsd: (durationMs / 60_000) * USD_PER_MINUTE }
    },
  },
  hardChecks: [],
  // Baseline first: record the error rates as `baselineWer` after the first full run.
  target: 0,
}
