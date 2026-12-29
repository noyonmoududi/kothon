export interface ErrorCounts {
  wordErrors: number
  words: number
  charErrors: number
  chars: number
}

/** Case, punctuation and digit grouping do not count as recognition errors. */
export function normalizeTranscript(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/(?<=\p{N}),(?=\p{N})/gu, '')
    .replace(/(?<!\p{N})\.|\.(?!\p{N})|[^\p{L}\p{M}\p{N}\s.]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Insertions, deletions and substitutions needed to turn `reference` into `output`. */
function editDistance(reference: string[], output: string[]): number {
  let previous = Array.from({ length: output.length + 1 }, (_, index) => index)
  for (const [row, expected] of reference.entries()) {
    const current = [row + 1]
    for (const [column, actual] of output.entries()) {
      current.push(
        Math.min(
          previous[column]! + (expected === actual ? 0 : 1),
          previous[column + 1]! + 1,
          current[column]! + 1,
        ),
      )
    }
    previous = current
  }
  return previous[output.length]!
}

export function countErrors(reference: string, output: string): ErrorCounts {
  const [expected, actual] = [normalizeTranscript(reference), normalizeTranscript(output)]
  const words = (text: string) => text.split(' ').filter(Boolean)
  const chars = (text: string) => Array.from(text.replaceAll(' ', ''))
  return {
    wordErrors: editDistance(words(expected), words(actual)),
    words: words(expected).length,
    charErrors: editDistance(chars(expected), chars(actual)),
    chars: chars(expected).length,
  }
}
