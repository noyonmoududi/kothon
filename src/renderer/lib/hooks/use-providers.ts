import type { AddProviderRequest, ProviderView } from '@shared/providers'
import type { IpcResult } from '@shared/ipc'
import { useCallback, useEffect, useState } from 'react'

/** The configured providers. `failed` means they could not be read. */
export function useProviders() {
  const [providers, setProviders] = useState<ProviderView[]>()
  const [failed, setFailed] = useState(false)

  const load = useCallback(
    () =>
      window.kothon.listProviders().then((result) => {
        if (result.ok) setProviders(result.data)
        else setFailed(true)
      }),
    [],
  )

  useEffect(() => void load(), [load])

  /** Takes over the list a change answers with. Resolves to false if the change failed. */
  async function apply(change: Promise<IpcResult<ProviderView[]>>): Promise<boolean> {
    const result = await change
    if (result.ok) setProviders(result.data)
    return result.ok
  }

  /** Resolves to why nothing was saved, `''` if unknown, or undefined on success. */
  async function add(request: AddProviderRequest): Promise<string | undefined> {
    const result = await window.kothon.addProvider(request)
    if (!result.ok) return ''
    if (!result.data.saved) return result.data.explanation
    setProviders(result.data.providers)
    return undefined
  }

  /** Same answer as `add`. */
  async function saveKey(providerId: string, key: string): Promise<string | undefined> {
    const result = await window.kothon.setKey(providerId, key)
    if (!result.ok) return ''
    if (!result.data.saved) return result.data.explanation
    await load()
    return undefined
  }

  async function deleteKey(providerId: string): Promise<boolean> {
    const result = await window.kothon.deleteKey(providerId)
    if (result.ok) await load()
    return result.ok
  }

  return {
    providers,
    failed,
    add,
    saveKey,
    deleteKey,
    setModel: (id: string, model: string) => apply(window.kothon.setProviderModel(id, model)),
    remove: (id: string) => apply(window.kothon.removeProvider(id)),
    setEnabled: (id: string, enabled: boolean) => apply(window.kothon.enableProvider(id, enabled)),
    reorder: (ids: string[]) => apply(window.kothon.reorderProviders(ids)),
  }
}

export type ProvidersState = ReturnType<typeof useProviders>
