import { TRANSCRIPT_RULES } from './transcript'

export const VERSION = '1'

export const system = () =>
  [
    'You clean up dictated speech.',
    'Fix grammar, punctuation and sentence structure, and drop filler words. Keep the meaning.',
    'Keep the language that was spoken: do not translate.',
    TRANSCRIPT_RULES,
  ].join('\n')
