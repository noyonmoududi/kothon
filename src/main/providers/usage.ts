import { wavDurationMs } from '@shared/wav'
import type { STTProvider } from './types'

export type UsageKind = 'stt' | 'llm' | 'test'

/** One call to a provider. It describes the call and never holds what was said or any key. */
export interface UsageEvent {
  provider: string
  model: string
  kind: UsageKind
  tokens?: number
  seconds?: number
  ok: boolean
  latencyMs: number
}

export type RecordUsage = (event: UsageEvent) => void

export interface TrackedCall<T> {
  provider: string
  model: string
  kind: UsageKind
  seconds?: number
  /** Aborting counts as a failure at once, as a provider may never answer after it. */
  signal?: AbortSignal
  /** Read from the answer, for calls that are billed by token. */
  tokens?: (result: T) => number | undefined
}

/** The one wrapper around provider and AI calls. A failed write never fails the call. */
export async function trackUsage<T>(
  record: RecordUsage,
  { signal, tokens, ...call }: TrackedCall<T>,
  run: () => Promise<T>,
  now: () => number = Date.now,
): Promise<T> {
  const startedAt = now()
  let done = false
  const finish = (ok: boolean, used?: number) => {
    if (done) return
    done = true
    signal?.removeEventListener('abort', onAbort)
    try {
      record({
        ...call,
        ok,
        latencyMs: now() - startedAt,
        ...(used !== undefined && { tokens: used }),
      })
    } catch {
      // Statistics are not worth losing a dictation for. The record function logs.
    }
  }
  const onAbort = () => finish(false)
  signal?.addEventListener('abort', onAbort)

  try {
    const result = await run()
    finish(true, tokens?.(result))
    return result
  } catch (error) {
    finish(false)
    throw error
  }
}

function audioSeconds(audio: Buffer): number | undefined {
  const { buffer, byteOffset, byteLength } = audio
  const ms = wavDurationMs(buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer)
  return ms === null ? undefined : ms / 1000
}

/** The same speech provider, with every call recorded. */
export function withUsage(
  provider: STTProvider,
  getModel: () => string,
  record: RecordUsage,
): STTProvider {
  const call = (kind: UsageKind) => ({ provider: provider.id, model: getModel(), kind })
  return {
    id: provider.id,
    // Read each time: it can follow the chosen model.
    get languages() {
      return provider.languages
    },
    transcribe: (audio, mime, options) =>
      trackUsage(
        record,
        { ...call('stt'), seconds: audioSeconds(audio), signal: options.signal },
        () => provider.transcribe(audio, mime, options),
      ),
    test: (signal) => trackUsage(record, { ...call('test'), signal }, () => provider.test(signal)),
  }
}
