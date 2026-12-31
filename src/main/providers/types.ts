import type { Language } from '@shared/language'

export type { Language }

export type ProviderErrorKind =
  'timeout' | 'auth' | 'model' | 'rate_limit' | 'unsupported' | 'cancelled' | 'unknown'

/** What a provider throws. The message must never carry a key, audio or transcript text. */
export class ProviderError extends Error {
  readonly kind: ProviderErrorKind

  constructor(kind: ProviderErrorKind, message: string = kind) {
    super(message)
    this.name = 'ProviderError'
    this.kind = kind
  }
}

export function errorFromStatus(status: number): ProviderError {
  const kind = status === 401 || status === 403 ? 'auth' : status === 429 ? 'rate_limit' : 'unknown'
  return new ProviderError(kind, `HTTP ${status}`)
}

/**
 * Whether an error answer is about the model name. The detail is only searched, never kept:
 * it can echo parts of the request.
 */
export const rejectsModel = (status: number, detail: string): boolean =>
  [400, 403, 404].includes(status) && /\bmodels?\b/i.test(detail)

export interface Transcript {
  text: string
  lang?: Language
}

/** Asked at call time, so a key changed in settings applies at once. */
export type KeySource = () => string | undefined | Promise<string | undefined>

export interface STTProvider {
  id: string
  languages: readonly Language[]
  transcribe(
    audio: Buffer,
    mime: string,
    options: { lang?: Language; signal: AbortSignal },
  ): Promise<Transcript>
  test(signal: AbortSignal): Promise<void>
}
