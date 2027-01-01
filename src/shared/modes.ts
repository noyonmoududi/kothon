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

/** One line on what each mode does, for the Home page. */
export const MODE_DESCRIPTIONS: Record<ModeId, string> = {
  dictation: 'Exactly what you say, with punctuation.',
  'smart-english': 'Fixes grammar and wording as you speak.',
  professional: 'Polite, clear tone for work messages.',
  'bangla-english': 'Speak Bangla, get natural English.',
  translate: 'Turn what you say into another language.',
}

/** A made-up before and after for each mode, to show what it does. */
export const MODE_EXAMPLES: Record<ModeId, { say: string; types: string }> = {
  dictation: {
    say: 'আমি কালকে অফিসে যাবো um মিটিং আছে',
    types: 'আমি কালকে অফিসে যাবো, মিটিং আছে।',
  },
  'smart-english': {
    say: 'hey can u send me the report by tmrw',
    types: 'Hi, could you send me the report by tomorrow?',
  },
  professional: {
    say: 'this is not working fix it asap',
    types: 'Could you take a look at this issue when you have a moment?',
  },
  'bangla-english': {
    say: 'আমি কালকে অফিসে যাবো',
    types: "I'll go to the office tomorrow.",
  },
  translate: {
    say: 'Thank you for your help',
    types: 'আপনার সাহায্যের জন্য ধন্যবাদ।',
  },
}
