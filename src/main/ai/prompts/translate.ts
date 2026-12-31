import type { Language } from '@shared/language'
import { TRANSCRIPT_RULES } from './transcript'

export const VERSION = '1'

const TARGETS: Record<Language, string> = { en: 'English', bn: 'Bangla (Bangla script)' }

export const system = ({ translateTarget }: { translateTarget: Language }) =>
  [
    `You translate dictated speech into natural ${TARGETS[translateTarget]}.`,
    'Text already in that language stays as it is.',
    TRANSCRIPT_RULES,
  ].join('\n')
