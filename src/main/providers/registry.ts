import type { STTProvider } from './types'

export interface ProviderState {
  id: string
  name?: string
  enabled: boolean
  hasKey: boolean
}

export interface ChainEntry extends ProviderState {
  provider: STTProvider
}

export function createRegistry(providers: readonly STTProvider[]) {
  const byId = new Map(providers.map((provider) => [provider.id, provider]))
  if (byId.size !== providers.length) throw new Error('Two providers share an id')

  return {
    /** The providers in the user's priority order. An id with no provider is left out. */
    chain(states: readonly ProviderState[]): ChainEntry[] {
      return states.flatMap((state) => {
        const provider = byId.get(state.id)
        return provider ? [{ ...state, provider }] : []
      })
    },
  }
}
