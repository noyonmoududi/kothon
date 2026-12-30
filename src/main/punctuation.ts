/** Below this many words the text may be a name or a search term, which takes no full stop. */
const SENTENCE_MIN_WORDS = 3

const ENDS_WITH_WORD = /[\p{L}\p{M}\p{N}]$/u
const BANGLA = /\p{Script=Bengali}/u
/** A first word in lower case only, so that "iPhone" stays as it is. */
const PLAIN_FIRST_WORD = /^\p{Ll}+(?=$|[\s,.!?;:'’])/u

/** Tidies spacing, the first capital and the closing mark. It never changes a word. */
export function lightPunctuation(text: string): string {
  let result = text
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/ (?=[,.!?;:।](?:\s|$))/g, '')
    .trim()
  result = result.replace(PLAIN_FIRST_WORD, (word) => word[0]!.toUpperCase() + word.slice(1))

  const words = result.split(/\s+/)
  if (words.length < SENTENCE_MIN_WORDS || !ENDS_WITH_WORD.test(result)) return result
  return result + (BANGLA.test(words.at(-1)!) ? '।' : '.')
}
