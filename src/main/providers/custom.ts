import { z } from 'zod'
import { requestJson } from './http-request'
import { audioExtension } from './openai'
import { ProviderError, type KeySource, type Language, type STTProvider } from './types'

export interface CustomOptions {
  id: string
  /** Base URL of an OpenAI-compatible API, without a trailing slash. */
  endpoint: string
  getApiKey: KeySource
  getModel: () => string
}

const responseSchema = z.object({ text: z.string() })

/** What the server can do is not known, so no language is ruled out. */
const LANGUAGES: readonly Language[] = ['en', 'bn']

export function createCustomProvider({
  id,
  endpoint,
  getApiKey,
  getModel,
}: CustomOptions): STTProvider {
  async function request(path: string, init: RequestInit, signal?: AbortSignal): Promise<unknown> {
    const apiKey = await getApiKey()
    if (!apiKey) throw new ProviderError('auth', 'No API key')
    return requestJson(
      'Custom provider',
      `${endpoint}${path}`,
      // A redirect would send the audio to an address the user never entered.
      { ...init, redirect: 'error', headers: { authorization: `Bearer ${apiKey}` } },
      signal,
    )
  }

  return {
    id,
    languages: LANGUAGES,

    async transcribe(audio, mime, { lang, signal }) {
      const extension = audioExtension(mime)
      if (!extension) throw new ProviderError('unsupported', 'Unknown audio format')
      const form = new FormData()
      form.set('file', new Blob([new Uint8Array(audio)], { type: mime }), `audio.${extension}`)
      form.set('model', getModel())
      if (lang) form.set('language', lang)

      const body = await request('/audio/transcriptions', { method: 'POST', body: form }, signal)
      const text = responseSchema.safeParse(body).data?.text.trim()
      if (text === undefined) throw new ProviderError('unknown', 'No text was returned')
      return { text }
    },

    async test(signal) {
      // Listing the models checks the address and the key and costs nothing.
      await request('/models', {}, signal)
    },
  }
}
