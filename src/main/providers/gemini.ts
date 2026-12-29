import { GoogleGenAI, type Interactions } from '@google/genai'
import {
  GEMINI_API_VERSION,
  GEMINI_INLINE_MAX_BYTES,
  GEMINI_LANGUAGE_CODES,
} from '@shared/constants'
import { errorFromStatus, ProviderError, type STTProvider } from './types'

export interface GeminiOptions {
  /** Read at call time, so a key or model changed in settings applies at once. */
  getApiKey: () => string | undefined
  getModel: () => string
}

/** Keeps the kind of failure only: an SDK message can echo parts of the request or the key. */
function toProviderError(error: unknown): ProviderError {
  if (error instanceof ProviderError) return error
  const { status, message } = (error ?? {}) as { status?: unknown; message?: unknown }
  if (typeof status !== 'number') return new ProviderError('unknown', 'Gemini request failed')
  // Gemini answers a wrong key with 400, not 401.
  const badKey = status === 400 && /API_KEY_INVALID|API key not valid/i.test(`${String(message)}`)
  return errorFromStatus(badKey ? 401 : status)
}

export function createGeminiProvider({ getApiKey, getModel }: GeminiOptions): STTProvider {
  function client(): GoogleGenAI {
    const apiKey = getApiKey()
    if (!apiKey) throw new ProviderError('auth', 'No Gemini API key')
    // Set, so that environment variables cannot send the audio to another service.
    return new GoogleGenAI({
      apiKey,
      vertexai: false,
      httpOptions: { apiVersion: GEMINI_API_VERSION },
    })
  }

  return {
    id: 'gemini',
    languages: ['en', 'bn'],

    async transcribe(audio, mime, { lang, signal }) {
      const ai = client()

      async function request(source: { data: string } | { uri: string }): Promise<string> {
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
          // No retries: the fallback runner moves to the next provider instead.
          { maxRetries: 0, signal },
        )
        const text = interaction.output_text?.trim()
        if (!text) throw new ProviderError('unknown', 'Gemini returned no text')
        return text
      }

      try {
        if (audio.byteLength <= GEMINI_INLINE_MAX_BYTES) {
          return { text: await request({ data: audio.toString('base64') }) }
        }
        const file = await ai.files.upload({
          file: new Blob([new Uint8Array(audio)], { type: mime }),
          config: { mimeType: mime, abortSignal: signal },
        })
        try {
          if (!file.uri) throw new ProviderError('unknown', 'Gemini upload failed')
          return { text: await request({ uri: file.uri }) }
        } finally {
          // Not awaited, and without the signal: a cancelled dictation is removed too.
          // If this fails, Google deletes the file after 48 hours.
          if (file.name) void ai.files.delete({ name: file.name }).catch(() => {})
        }
      } catch (error) {
        throw signal.aborted ? new ProviderError('cancelled') : toProviderError(error)
      }
    },

    async test() {
      try {
        // Reads the model's description: it checks the key and the model name and costs nothing.
        await client().models.get({ model: getModel() })
      } catch (error) {
        throw toProviderError(error)
      }
    },
  }
}
