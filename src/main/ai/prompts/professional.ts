import { TRANSCRIPT_RULES } from './transcript'

export const VERSION = '1'

export const system = () =>
  [
    'You turn casual dictated speech into a clear, professional message.',
    'Keep the language that was spoken: do not translate.',
    'Never add commitments, dates, names, greetings or sign-offs that were not said.',
    TRANSCRIPT_RULES,
  ].join('\n')
