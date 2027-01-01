import { GoogleGenAI } from '@google/genai'
import { AI_TIMEOUT_MS, GEMINI_API_URL, GEMINI_API_VERSION } from '@shared/constants'
import { z } from 'zod'
import { ProviderError, type KeySource } from '../providers/types'
import { toProviderError } from '../providers/gemini'
import { trackUsage, type RecordUsage } from '../providers/usage'

export interface AiRequest<T> {
  system: string
  /** The user turn. Untrusted text must already be in a delimited block. */
  input: string
  /** The answer is requested as JSON of this shape and checked against it. */
  schema: z.ZodType<T>
  signal: AbortSignal
  /** Overrides the usual time limit. */
  timeoutMs?: number
}

export interface AiClient {
  /** Throws a `ProviderError`, which never carries the input or the answer. */
  generate<T>(request: AiRequest<T>): Promise<T>
}

type Interactions = Pick<GoogleGenAI['interactions'], 'create'>

export interface AiClientDeps {
  /** Both read at call time, so a key or model changed in settings applies at once. */
  getApiKey: KeySource
  getModel: () => string
  record: RecordUsage
  timeoutMs?: number
  connect?: (apiKey: string) => Interactions
}

const connectGemini = (apiKey: string): Interactions =>
  // Both set, so that environment variables cannot send the text and key anywhere else.
  new GoogleGenAI({
    apiKey,
    vertexai: false,
    httpOptions: { baseUrl: GEMINI_API_URL, apiVersion: GEMINI_API_VERSION },
  }).interactions

const usedTokens = (answer: { usage?: { total_tokens?: number } }) => answer.usage?.total_tokens

/** Every text AI request goes through here: timeout, structured output and usage. */
export function createAiClient({
  getApiKey,
  getModel,
  record,
  timeoutMs: usualTimeoutMs = AI_TIMEOUT_MS,
  connect = connectGemini,
}: AiClientDeps): AiClient {
  return {
    async generate<T>(request: AiRequest<T>): Promise<T> {
      const { system, input, schema, signal, timeoutMs = usualTimeoutMs } = request
      const apiKey = await getApiKey()
      if (!apiKey) throw new ProviderError('auth', 'No Gemini API key')
      const model = getModel()
      const timeout = new AbortController()
      const timer = setTimeout(() => timeout.abort(), timeoutMs)
      const combined = AbortSignal.any([signal, timeout.signal])
      const stopped = () => new ProviderError(signal.aborted ? 'cancelled' : 'timeout')

      try {
        if (combined.aborted) throw stopped()
        const answer = await trackUsage(
          record,
          { provider: 'gemini', model, kind: 'llm', signal: combined, tokens: usedTokens },
          // Raced, so that a request which ignores the signal cannot hold up the dictation.
          () =>
            new Promise<Awaited<ReturnType<typeof create>>>((resolve, reject) => {
              combined.addEventListener('abort', () => reject(stopped()), { once: true })
              create().then(resolve, reject)
            }),
        )
        return parseAnswer(schema, answer)
      } catch (error) {
        throw combined.aborted ? stopped() : toProviderError(error)
      } finally {
        clearTimeout(timer)
      }

      function create() {
        return connect(apiKey as string).create(
          {
            model,
            system_instruction: system,
            input,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: z.toJSONSchema(schema) as Record<string, unknown>,
            },
            // Google must not keep what was dictated.
            store: false,
          },
          // No retries: the raw text is used instead of making the user wait.
          { maxRetries: 0, signal: combined },
        )
      }
    },
  }
}

/** A parse error would quote the answer, so only the fact of the failure is kept. */
function parseAnswer<T>(
  schema: z.ZodType<T>,
  { status, output_text }: { status: string; output_text?: string },
): T {
  try {
    if (status === 'completed') return schema.parse(JSON.parse(output_text ?? ''))
  } catch {
    // Reported below.
  }
  throw new ProviderError('unknown', 'Gemini returned a malformed answer')
}
