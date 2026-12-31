import { OPENAI_API_URL, OPENAI_MAX_BYTES } from '@shared/constants'
import { z } from 'zod'
import { requestJson } from './http-request'
import { ProviderError, type KeySource, type Language, type STTProvider } from './types'

export interface OpenAIOptions {
  /** Read at call time, so a key or model changed in settings applies at once. */
  getApiKey: KeySource
  getModel: () => string
}

const responseSchema = z.object({
  text: z.string(),
  languages: z.array(z.object({ code: z.string() })).optional(),
})

/** The API reads the format from the file name. */
const EXTENSIONS: Record<string, string> = {
  'audio/wav': 'wav',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/flac': 'flac',
}

export const audioExtension = (mime: string): string | undefined => EXTENSIONS[mime]

/**
 * English only: OpenAI's docs do not list Bengali for its transcription model (checked
 * December 2026). Add `bn` once a live check proves it.
 */
const LANGUAGES: readonly Language[] = ['en']

export function createOpenAIProvider({ getApiKey, getModel }: OpenAIOptions): STTProvider {
  async function authorization(): Promise<Record<string, string>> {
    const apiKey = await getApiKey()
    if (!apiKey) throw new ProviderError('auth', 'No OpenAI API key')
    return { authorization: `Bearer ${apiKey}` }
  }

  return {
    id: 'openai',
    languages: LANGUAGES,

    async transcribe(audio, mime, { lang, signal }) {
      if (lang && !LANGUAGES.includes(lang)) throw new ProviderError('unsupported')
      const extension = audioExtension(mime)
      if (!extension || audio.byteLength > OPENAI_MAX_BYTES) {
        throw new ProviderError('unsupported', 'OpenAI cannot take this audio')
      }
      const form = new FormData()
      form.set('file', new Blob([new Uint8Array(audio)], { type: mime }), `audio.${extension}`)
      form.set('model', getModel())
      if (lang) form.append('languages[]', lang)

      const body = await requestJson(
        'OpenAI',
        `${OPENAI_API_URL}/audio/transcriptions`,
        { method: 'POST', headers: await authorization(), body: form },
        signal,
      )
      const parsed = responseSchema.safeParse(body)
      const text = parsed.data?.text.trim()
      // Empty text means that nothing was said. Only a missing transcript is a failure.
      if (text === undefined) throw new ProviderError('unknown', 'OpenAI returned no text')
      const [first, ...others] = parsed.data?.languages ?? []
      const detected = others.length === 0 && first?.code === 'en' ? 'en' : undefined
      return { text, ...(detected && { lang: detected }) }
    },

    async test(signal) {
      // Reads the model's description: it checks the key and the model name and costs nothing.
      await requestJson(
        'OpenAI',
        `${OPENAI_API_URL}/models/${encodeURIComponent(getModel())}`,
        { headers: await authorization() },
        signal,
      )
    },
  }
}
