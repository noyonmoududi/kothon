/** The dictation modes a user can switch between. */
export const MODE_IDS = [
  'dictation',
  'smart-english',
  'professional',
  'bangla-english',
  'translate',
] as const

export type ModeId = (typeof MODE_IDS)[number]

export const MODE_NAMES: Record<ModeId, string> = {
  dictation: 'Dictation',
  'smart-english': 'Smart English',
  professional: 'Professional',
  'bangla-english': 'Bangla to English',
  translate: 'Translate',
}

/** The mode after this one, for the overlay chip. */
export const nextMode = (mode: ModeId): ModeId =>
  MODE_IDS[(MODE_IDS.indexOf(mode) + 1) % MODE_IDS.length] ?? 'dictation'
