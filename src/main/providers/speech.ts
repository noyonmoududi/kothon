import { STT_TIMEOUT_MS } from '@shared/constants'
import type { ConnectionTest } from '@shared/gemini'
import { ProviderError, type ProviderErrorKind, type STTProvider, type Transcript } from './types'
import type { Language } from '@shared/language'

export type TranscribeResult = ({ ok: true } & Transcript) | { ok: false; kind: ProviderErrorKind }

export interface TranscribeRequest {
  audio: Buffer
  mime: string
  lang?: Language
  signal: AbortSignal
  timeoutMs?: number
}

interface SpeechDeps {
  provider: STTProvider
  /** Asked before every call, so that no request is made or counted without a key. */
  hasKey: () => boolean
  testTimeoutMs?: number
}

/** One provider call, ended by the timeout or by the caller even if the provider ignores that. */
async function limited<T>(
  call: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<T> {
  const controller = new AbortController()
  const aborted = new Promise<never>((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(controller.signal.reason as Error))
  })
  const cancel = () => controller.abort(new ProviderError('cancelled'))
  signal?.addEventListener('abort', cancel)
  const timer = setTimeout(() => controller.abort(new ProviderError('timeout')), timeoutMs)
  try {
    return await Promise.race([call(controller.signal), aborted])
  } catch (error) {
    // Once aborted, the reason says more than what the provider threw on the way out.
    throw controller.signal.aborted ? controller.signal.reason : error
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
}

const kindOf = (error: unknown): ProviderErrorKind =>
  error instanceof ProviderError ? error.kind : 'unknown'

/** Speech to text and the connection test. Neither ever throws. */
export function createSpeech({ provider, hasKey, testTimeoutMs = STT_TIMEOUT_MS }: SpeechDeps) {
  return {
    async transcribe(request: TranscribeRequest): Promise<TranscribeResult> {
      const { audio, mime, lang, signal, timeoutMs = STT_TIMEOUT_MS } = request
      if (signal.aborted) return { ok: false, kind: 'cancelled' }
      if (!hasKey()) return { ok: false, kind: 'no_key' }
      try {
        const transcript = await limited(
          (limit) => provider.transcribe(audio, mime, { lang, signal: limit }),
          timeoutMs,
          signal,
        )
        // A cancel that lands with the answer still wins: nothing may be inserted after it.
        return signal.aborted ? { ok: false, kind: 'cancelled' } : { ok: true, ...transcript }
      } catch (error) {
        return { ok: false, kind: signal.aborted ? 'cancelled' : kindOf(error) }
      }
    },

    async test(): Promise<ConnectionTest> {
      if (!hasKey()) return { ok: false, reason: 'no_key' }
      try {
        await limited((limit) => provider.test(limit), testTimeoutMs)
        return { ok: true }
      } catch (error) {
        return { ok: false, reason: kindOf(error) }
      }
    },
  }
}

export type Speech = ReturnType<typeof createSpeech>
