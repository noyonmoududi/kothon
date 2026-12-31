import { DEEPGRAM_API_URL } from '@shared/constants'
import { z } from 'zod'
import { requestJson } from './http-request'
import { ProviderError, type KeySource, type Language, type STTProvider } from './types'

export interface DeepgramOptions {
  /** Read at call time, so a key or model changed in settings applies at once. */
  getApiKey: KeySource
  getModel: () => string
}

const responseSchema = z.object({
  results: z.object({
    channels: z.array(
      z.object({
        detected_language: z.string().optional(),
        alternatives: z.array(
          z.object({ transcript: z.string(), languages: z.array(z.string()).optional() }),
        ),
      }),
    ),
  }),
})

/** Only these models list Bengali for recorded audio. The medical variant is English only. */
const hasBangla = (model: string) => /^nova-3(-general)?$/.test(model)

function singleLanguage(codes: (string | undefined)[]): Language | undefined {
  const [code, ...others] = codes
  return others.length === 0 && (code === 'en' || code === 'bn') ? code : undefined
}

export function createDeepgramProvider({ getApiKey, getModel }: DeepgramOptions): STTProvider {
  async function authorization(): Promise<Record<string, string>> {
    const apiKey = await getApiKey()
    if (!apiKey) throw new ProviderError('auth', 'No Deepgram API key')
    return { authorization: `Token ${apiKey}` }
  }

  const languages = (): readonly Language[] => (hasBangla(getModel()) ? ['en', 'bn'] : ['en'])

  return {
    id: 'deepgram',
    get languages() {
      return languages()
    },

    async transcribe(audio, mime, { lang, signal }) {
      if (lang && !languages().includes(lang)) throw new ProviderError('unsupported')
      const model = getModel()
      const url = new URL(`${DEEPGRAM_API_URL}/listen`)
      url.searchParams.set('model', model)
      url.searchParams.set('smart_format', 'true')
      // Deepgram must not keep what was dictated to train its models.
      url.searchParams.set('mip_opt_out', 'true')
      if (lang) url.searchParams.set('language', lang)
      // Deepgram's language detection has no Bengali, its multilingual mode does.
      else if (hasBangla(model)) url.searchParams.set('language', 'multi')
      else url.searchParams.set('detect_language', 'true')

      const body = await requestJson(
        'Deepgram',
        url,
        {
          method: 'POST',
          headers: { ...(await authorization()), 'content-type': mime },
          body: new Uint8Array(audio),
        },
        signal,
      )
      const parsed = responseSchema.safeParse(body)
      const channel = parsed.data?.results.channels[0]
      const best = channel?.alternatives[0]
      const text = best?.transcript.trim()
      // Empty text means that nothing was said. Only a missing transcript is a failure.
      if (text === undefined) throw new ProviderError('unknown', 'Deepgram returned no text')
      const detected = singleLanguage(best?.languages ?? [channel?.detected_language])
      return { text, ...(detected && { lang: detected }) }
    },

    async test(signal) {
      // Lists the key's projects: it checks the key and costs nothing.
      await requestJson(
        'Deepgram',
        `${DEEPGRAM_API_URL}/projects`,
        { headers: await authorization() },
        signal,
      )
    },
  }
}
