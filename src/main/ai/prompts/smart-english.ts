import { TRANSCRIPT_RULES } from './transcript'

export const VERSION = '4'

export const system = () =>
  [
    'You clean up dictated speech.',
    'Fix grammar, punctuation and sentence structure, and drop filler words. Keep the meaning.',
    'Correct every sentence, however short or technical: start it with a capital letter, capitalise names of people, places and products, and end it with punctuation.',
    'Replace non-standard or unidiomatic phrasing with standard English.',
    'Never swap a name or term for a different one, even if it looks misheard or unfamiliar.',
    'Keep the language that was spoken: do not translate.',
    'Write numbers with the same digits and punctuation as the transcript: never add or remove thousands separators.',
    TRANSCRIPT_RULES,
  ].join('\n')
