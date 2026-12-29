import { errorFromStatus, type Language, type STTProvider } from './types'

export type MockBehavior =
  | { text: string; lang?: Language }
  | { status: number }
  | { error: Error }
  /** Never answers and ignores the signal. */
  | 'hang'

export interface MockOptions {
  id?: string
  languages?: readonly Language[]
  behavior?: MockBehavior
}

/** A stand-in provider for tests and development. It never touches the network. */
export function createMockProvider({
  id = 'mock',
  languages = ['en', 'bn'],
  behavior = { text: 'mock transcript' },
}: MockOptions = {}) {
  const calls: { audio: Buffer; mime: string; lang?: Language; signal: AbortSignal }[] = []

  const provider: STTProvider = {
    id,
    languages,
    async transcribe(audio, mime, { lang, signal }) {
      calls.push({ audio, mime, lang, signal })
      if (behavior === 'hang') return new Promise<never>(() => {})
      if ('status' in behavior) throw errorFromStatus(behavior.status)
      if ('error' in behavior) throw behavior.error
      return behavior
    },
    async test() {},
  }

  return Object.assign(provider, { calls })
}
