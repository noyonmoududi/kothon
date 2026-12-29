const HIDDEN = '[redacted]'
const MAX_TEXT_LENGTH = 200
const MAX_WORDS = 12
const MAX_DEPTH = 4

const secretPatterns: [RegExp, string][] = [
  [/\b(Bearer|Token|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, `$1 ${HIDDEN}`],
  // name=value and "name": "value" for names that carry credentials
  [
    /((?:api[_-]?key|access[_-]?token|refresh[_-]?token|token|secret|password|key)["']?\s*[=:]\s*["']?)[^\s"'&,}]+/gi,
    `$1${HIDDEN}`,
  ],
  [/AIza[0-9A-Za-z_-]{20,}/g, HIDDEN],
  [/\bsk-[A-Za-z0-9_-]{16,}/g, HIDDEN],
  [/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, HIDDEN],
  // Any other long opaque string (hex keys, prefixed tokens).
  [/\b[A-Za-z0-9_-]{32,}\b/g, HIDDEN],
]

/** Object fields that hold user content or credentials are dropped whatever their length. */
const sensitiveField =
  /key|token|secret|password|authorization|transcript|prompt|clipboard|selection|content|body|audio|^(raw_?)?text$/i

function redactText(text: string): string {
  if (text.length > MAX_TEXT_LENGTH || text.trim().split(/\s+/).length > MAX_WORDS) {
    return `[redacted text, ${text.length} chars]`
  }
  return secretPatterns.reduce((result, [pattern, to]) => result.replace(pattern, to), text)
}

function redactError(error: Error) {
  const code = 'code' in error && typeof error.code === 'string' ? error.code : undefined
  return {
    name: error.name,
    ...(code && { code: redactText(code) }),
    // Parsers and SDKs quote their input in messages, so quoted parts never survive.
    message: redactText(error.message.replace(/(["'`]).*?\1/gs, HIDDEN)),
    // Frames only. The first lines of a stack repeat the message.
    stack: error.stack?.split('\n').filter((line) => /^\s+at /.test(line)),
  }
}

/** Removes keys, tokens and free text from anything about to be logged. */
export function redact(value: unknown, depth = 0, seen = new Set<object>()): unknown {
  if (typeof value === 'string') return redactText(value)
  if (typeof value !== 'object' || value === null) return value
  if (value instanceof Error) return redactError(value)
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return '[binary]'
  if (seen.has(value) || depth >= MAX_DEPTH) return '[nested]'

  seen.add(value)
  const result = Array.isArray(value)
    ? value.map((item) => redact(item, depth + 1, seen))
    : Object.fromEntries(
        Object.entries(value).map(([name, item]) => [
          name,
          sensitiveField.test(name) ? HIDDEN : redact(item, depth + 1, seen),
        ]),
      )
  seen.delete(value)
  return result
}
