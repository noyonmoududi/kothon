import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { DEFAULT_GEMINI_TEXT_MODEL } from '../../src/shared/constants'
import { createAiClient } from '../../src/main/ai/client'
import { MODES, runMode } from '../../src/main/ai/modes'
import * as professional from '../../src/main/ai/prompts/professional'
import * as smartEnglish from '../../src/main/ai/prompts/smart-english'
import type { ProviderError } from '../../src/main/providers/types'
import type { Suite } from '../suite'

function apiKey(): string | undefined {
  try {
    process.loadEnvFile(join(import.meta.dirname, '..', '..', '.env'))
  } catch {
    // No file: the key can come from the environment.
  }
  return process.env['GEMINI_API_KEY']
}

const ATTEMPTS = 4
const RETRY_WAIT_MS = 4_000

const ai = createAiClient({
  getApiKey: apiKey,
  getModel: () => DEFAULT_GEMINI_TEXT_MODEL,
  record: () => {},
})

/** A busy or rate limited service says nothing about the prompt, so only that is tried again. */
async function throughOutages<T>(request: () => Promise<T>, signal: AbortSignal): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await request()
    } catch (error) {
      const { kind, message } = error as ProviderError
      const busy = kind === 'rate_limit' || kind === 'timeout' || /^HTTP (429|5\d\d)$/.test(message)
      if (!busy || attempt === ATTEMPTS) throw error
      await delay(attempt * RETRY_WAIT_MS, undefined, { signal })
    }
  }
}

/** The id prefix names the mode and, for Professional, the tone. */
function modeFor(id: string) {
  const professionalTone = id.startsWith('pro-formal') ? 'formal' : 'friendly'
  // The registry's prompt, so the suite breaks if a mode is wired to another one.
  const { prompt } = MODES[id.startsWith('pro-') ? 'professional' : 'smart-english']
  if (!prompt) throw new Error(`${id}: the mode has no prompt`)
  return { prompt, options: { translateTarget: 'en' as const, professionalTone } as const }
}

/** Cleanup faithfulness: what the mode does to a transcript, through the app's own path. */
export const suite: Suite = {
  id: 'EV-03',
  dataset: 'ev-03.jsonl',
  promptVersion: `smart-english ${smartEnglish.VERSION}, professional ${professional.VERSION}`,
  provider: {
    name: 'gemini',
    model: DEFAULT_GEMINI_TEXT_MODEL,
    async run({ id, input }, signal) {
      const { prompt, options } = modeFor(id)
      const run = () => runMode(ai, prompt, input, options, signal)
      return { output: await throughOutages(run, signal) }
    },
  },
  hardChecks: ['preserve'],
  target: 0.95,
}
