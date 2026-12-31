import { errorFromStatus, ProviderError, rejectsModel } from './types'

/**
 * One HTTP call to a speech provider, returning the parsed body. No retries: the fallback
 * runner moves to the next provider instead. Only the kind of failure is kept, because an
 * error or a response body can echo parts of the request or the key.
 */
export async function requestJson(
  provider: string,
  url: string | URL,
  init: RequestInit,
  signal?: AbortSignal,
): Promise<unknown> {
  try {
    const response = await fetch(url, { ...init, signal })
    if (!response.ok) {
      const detail = await response.text().catch(() => '')
      if (rejectsModel(response.status, detail)) throw new ProviderError('model')
      throw errorFromStatus(response.status)
    }
    return await response.json()
  } catch (error) {
    if (signal?.aborted) throw new ProviderError('cancelled')
    if (error instanceof ProviderError) throw error
    throw new ProviderError('unknown', `${provider} request failed`)
  }
}
