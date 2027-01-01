import { GoogleGenAI, type Interactions } from '@google/genai'
import {
  GEMINI_ID,
  GEMINI_API_URL,
  GEMINI_API_VERSION,
  GEMINI_INLINE_MAX_BYTES,
  GEMINI_LANGUAGE_CODES,
} from '@shared/constants'
import type { Language } from '@shared/language'
import { isKeyText } from '@shared/secrets'
import { z } from 'zod'
import {
  errorFromStatus,
  ProviderError,
  rejectsModel,
  type KeySource,
  type STTProvider,
  type Transcript,
} from './types'

export interface GeminiOptions {
  /** Read at call time, so a key or model changed in settings applies at once. */
  getApiKey: KeySource
  getModel: () => string
}

/** The parts of an answer that name a language or an error. Anything else in it is ignored. */
const stepsSchema = z.array(
  z.object({
    error: z.unknown().optional(),
    content: z
      .array(
        z.object({
          annotations: z.array(z.object({ language_code: z.string().optional() })).optional(),
        }),
      )
      .optional(),
  }),
)

/** A finished answer without text means that nothing was said, unless a step failed. */
function isSilence({ status, steps }: { status: string; steps?: unknown }): boolean {
  const parsed = stepsSchema.safeParse(steps)
  return status === 'completed' && parsed.success && !parsed.data.some((step) => step.error)
}

/** Set only when every segment is in the same supported language. */
function detectedLanguage(steps: unknown): Language | undefined {
  const codes = new Set(
    (stepsSchema.safeParse(steps).data ?? [])
      .flatMap((step) => step.content ?? [])
      .flatMap((content) => content.annotations ?? [])
      .flatMap(({ language_code }) => language_code?.split('-')[0]?.toLowerCase() ?? []),
  )
  const [code, ...others] = codes
  return others.length === 0 && (code === 'en' || code === 'bn') ? code : undefined
}

/** Keeps the kind of failure only: an SDK message can echo parts of the request or the key. */
export function toProviderError(error: unknown): ProviderError {
  if (error instanceof ProviderError) return error
  const { status, message } = (error ?? {}) as { status?: unknown; message?: unknown }
  if (typeof status !== 'number') return new ProviderError('unknown', 'Gemini request failed')
  // Gemini answers a wrong key with 400, not 401.
  const badKey = status === 400 && /API_KEY_INVALID|API key not valid/i.test(`${String(message)}`)
  if (badKey) return errorFromStatus(401)
  return rejectsModel(status, `${String(message)}`)
    ? new ProviderError('model')
    : errorFromStatus(status)
}

export function createGeminiProvider({ getApiKey, getModel }: GeminiOptions): STTProvider {
  async function client(): Promise<GoogleGenAI> {
    const apiKey = await getApiKey()
    if (!apiKey) throw new ProviderError('no_key')
    // Stored before such keys were refused. The request could not even be built.
    if (!isKeyText(apiKey)) throw new ProviderError('auth', 'The key has invalid characters')
    // Both set, so that environment variables cannot send the audio and key anywhere else.
    return new GoogleGenAI({
      apiKey,
      vertexai: false,
      httpOptions: { baseUrl: GEMINI_API_URL, apiVersion: GEMINI_API_VERSION },
    })
  }

  return {
    id: GEMINI_ID,

    async transcribe(audio, mime, { lang, signal }) {
      const ai = await client()

      async function request(source: { data: string } | { uri: string }): Promise<Transcript> {
        const interaction = await ai.interactions.create(
          {
            model: getModel(),
            input: [
              {
                type: 'audio',
                mime_type: mime as Interactions.AudioContent['mime_type'],
                ...source,
              },
            ],
            generation_config: {
              transcription_config: {
                mode: 'verbatim',
                ...(lang && { language_codes: [GEMINI_LANGUAGE_CODES[lang]] }),
              },
            },
            // Google must not keep what was dictated.
            store: false,
          },
          // No retries: the user is waiting, and the overlay offers Retry.
          { maxRetries: 0, signal },
        )
        const text = interaction.output_text?.trim() ?? ''
        if (!text && !isSilence(interaction))
          throw new ProviderError('unknown', 'Gemini returned no text')
        const detected = detectedLanguage(interaction.steps)
        return { text, ...(detected && { lang: detected }) }
      }

      try {
        if (audio.byteLength <= GEMINI_INLINE_MAX_BYTES) {
          return await request({ data: audio.toString('base64') })
        }
        const file = await ai.files.upload({
          file: new Blob([new Uint8Array(audio)], { type: mime }),
          config: { mimeType: mime, abortSignal: signal },
        })
        try {
          if (!file.uri) throw new ProviderError('unknown', 'Gemini upload failed')
          return await request({ uri: file.uri })
        } finally {
          // Not awaited, and without the signal: a cancelled dictation is removed too.
          // If this fails, Google deletes the file after 48 hours.
          if (file.name) void ai.files.delete({ name: file.name }).catch(() => {})
        }
      } catch (error) {
        throw signal.aborted ? new ProviderError('cancelled') : toProviderError(error)
      }
    },

    async test(signal) {
      try {
        // Reads the model's description: it checks the key and the model name and costs nothing.
        const ai = await client()
        await ai.models.get({ model: getModel(), config: { abortSignal: signal } })
      } catch (error) {
        throw signal.aborted ? new ProviderError('cancelled') : toProviderError(error)
      }
    },
  }
}
