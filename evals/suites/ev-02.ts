import { spokenLanguage } from '../../src/shared/language'
import type { Suite } from '../suite'

/**
 * Language detection from a transcript's script, the path used when a provider names no
 * language. Text in, so it needs no key and no audio. EV-01 covers what providers write.
 */
export const suite: Suite = {
  id: 'EV-02',
  dataset: 'ev-02.jsonl',
  promptVersion: 'none',
  provider: {
    name: 'local',
    model: 'script',
    async run({ input }) {
      const { lang, mixed } = spokenLanguage('auto', { text: input })
      return { output: mixed ? 'mixed' : (lang ?? 'none'), costUsd: 0 }
    },
  },
  hardChecks: [],
  target: 0.95,
}
