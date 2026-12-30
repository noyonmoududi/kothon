export type Language = 'en' | 'bn'

/** `auto` detects the language. A fixed language overrides detection. */
export const LANGUAGE_SETTINGS = ['auto', 'en', 'bn'] as const
export type LanguageSetting = (typeof LANGUAGE_SETTINGS)[number]

export interface SpokenLanguage {
  /** The main language. Absent for text with neither Bangla nor English letters. */
  lang?: Language
  mixed: boolean
}

const BANGLA = /(?=\p{L})\p{Script=Bengali}/u
const LATIN = /\p{Script=Latin}/u

/**
 * Reads the language from the script of a transcript: providers write what they hear in its own
 * script. English words written in Bangla letters count as Bangla.
 */
function fromScript(text: string): SpokenLanguage {
  let bangla = 0
  let english = 0
  for (const word of text.split(/\s+/)) {
    if (BANGLA.test(word)) bangla += 1
    if (LATIN.test(word)) english += 1
  }
  if (bangla === 0 && english === 0) return { mixed: false }
  return { lang: bangla >= english ? 'bn' : 'en', mixed: bangla > 0 && english > 0 }
}

/** `detected` is the provider's own answer, which wins over the script for the main language. */
export function spokenLanguage(
  setting: LanguageSetting,
  { text, lang: detected }: { text: string; lang?: Language },
): SpokenLanguage {
  if (setting !== 'auto') return { lang: setting, mixed: false }
  const script = fromScript(text)
  return { ...script, ...(detected && { lang: detected }) }
}

/** What to ask a speech provider for. Nothing lets it detect. */
export const languageHint = (setting: LanguageSetting): Language | undefined =>
  setting === 'auto' ? undefined : setting

const NAMES: Record<Language, string> = { en: 'English', bn: 'Bangla' }

/** The overlay line. A fixed language was not detected, so it says nothing. */
export function detectedLabel(
  setting: LanguageSetting,
  { lang }: SpokenLanguage,
): string | undefined {
  return setting === 'auto' && lang ? `Detected: ${NAMES[lang]}` : undefined
}
