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
  /** A function is asked on every call. */
  behavior?: MockBehavior | (() => MockBehavior)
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
      const answer = typeof behavior === 'function' ? behavior() : behavior
      if (answer === 'hang') return new Promise<never>(() => {})
      if ('status' in answer) throw errorFromStatus(answer.status)
      if ('error' in answer) throw answer.error
      return answer
    },
    async test() {
      const answer = typeof behavior === 'function' ? behavior() : behavior
      if (typeof answer === 'object' && 'status' in answer) throw errorFromStatus(answer.status)
    },
  }

  return Object.assign(provider, { calls })
}
