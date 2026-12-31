import { TRANSCRIPT_RULES } from './transcript'

export const VERSION = '1'

export const system = () =>
  [
    'You translate dictated Bangla into natural English.',
    'English words mixed into the Bangla stay part of the sentence. Text already in English stays.',
    TRANSCRIPT_RULES,
  ].join('\n')
