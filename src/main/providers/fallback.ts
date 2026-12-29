import { STT_TIMEOUT_MS } from '@shared/constants'
import type { ChainEntry } from './registry'
import { ProviderError, type Language, type ProviderErrorKind, type Transcript } from './types'

export type SkipReason = 'disabled' | 'no_key' | 'unsupported_language'

export interface Attempts {
  failures: { providerId: string; kind: ProviderErrorKind }[]
  skipped: { providerId: string; reason: SkipReason }[]
}

export type TranscribeResult = Attempts &
  (
    | ({ ok: true; providerId: string } & Transcript)
    /** `audio` stays in memory so the caller can offer Retry. */
    | { ok: false; kind: ProviderErrorKind; audio: Buffer }
  )

export interface TranscribeRequest {
  audio: Buffer
  mime: string
  lang?: Language
  signal: AbortSignal
  /** For each provider, not for the whole chain. */
  timeoutMs?: number
}

function skipReason(entry: ChainEntry, lang?: Language): SkipReason | undefined {
  if (!entry.enabled) return 'disabled'
  if (!entry.hasKey) return 'no_key'
  if (lang && !entry.provider.languages.includes(lang)) return 'unsupported_language'
  return undefined
}

/** One provider call, ended by its own timeout or by the caller even if the provider ignores that. */
async function attempt(entry: ChainEntry, request: TranscribeRequest): Promise<Transcript> {
  const { audio, mime, lang, signal, timeoutMs = STT_TIMEOUT_MS } = request
  const controller = new AbortController()
  const aborted = new Promise<never>((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(controller.signal.reason as Error))
  })
  const cancel = () => controller.abort(new ProviderError('cancelled'))
  signal.addEventListener('abort', cancel)
  const timer = setTimeout(() => controller.abort(new ProviderError('timeout')), timeoutMs)
  try {
    const call = entry.provider.transcribe(audio, mime, { lang, signal: controller.signal })
    return await Promise.race([call, aborted])
  } catch (error) {
    // Once aborted, the reason says more than what the provider threw on the way out.
    throw controller.signal.aborted ? controller.signal.reason : error
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
  }
}

/** Tries each usable provider in order until one answers. Never throws. */
export async function transcribeWithFallback(
  chain: readonly ChainEntry[],
  request: TranscribeRequest,
): Promise<TranscribeResult> {
  const { audio, lang, signal } = request
  const failures: Attempts['failures'] = []
  const skipped: Attempts['skipped'] = []
  const fail = (kind: ProviderErrorKind): TranscribeResult => ({
    ok: false,
    kind,
    audio,
    failures,
    skipped,
  })

  for (const entry of chain) {
    if (signal.aborted) break
    const providerId = entry.id
    const reason = skipReason(entry, lang)
    if (reason) {
      skipped.push({ providerId, reason })
      continue
    }
    try {
      const transcript = await attempt(entry, request)
      // A cancel that lands with the answer still wins: nothing may be inserted after it.
      if (signal.aborted) break
      return { ok: true, providerId, ...transcript, failures, skipped }
    } catch (error) {
      if (signal.aborted) break
      failures.push({ providerId, kind: error instanceof ProviderError ? error.kind : 'unknown' })
    }
  }

  if (signal.aborted) return fail('cancelled')
  // With no attempt at all, no provider could take this request.
  return fail(failures.at(-1)?.kind ?? 'unsupported')
}
