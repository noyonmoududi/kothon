import { PROVIDER_NAMES, STT_TIMEOUT_MS } from '@shared/constants'
import {
  addProviderSchema,
  type AddProviderResult,
  type ProviderTest,
  type ProviderView,
} from '@shared/providers'
import { randomUUID } from 'node:crypto'
import type { z } from 'zod'
import type { SettingsPatch } from '@shared/schemas'
import type { ProviderRow, ProvidersRepo } from '../db/repos/providers'
import type { Secrets } from '../secrets'
import type { SpeechProviders } from './speech'
import { ProviderError } from './types'

export const ALREADY_ADDED = 'This provider is already in the list.'

interface CatalogDeps {
  repo: ProvidersRepo
  secrets: Pick<Secrets, 'status' | 'setKey'>
  speech: Pick<SpeechProviders, 'build' | 'hasKey' | 'hasDevKey' | 'modelOf' | 'modelPatch'>
  updateSettings: (patch: SettingsPatch) => unknown
  timeoutMs?: number
}

/** What the providers page reads and changes. */
export function createProviderCatalog({
  repo,
  secrets,
  speech,
  updateSettings,
  timeoutMs = STT_TIMEOUT_MS,
}: CatalogDeps) {
  async function view(row: ProviderRow): Promise<ProviderView> {
    const { id, kind, name, enabled, endpoint } = row
    return {
      id,
      kind,
      name,
      enabled,
      ...(endpoint && { endpoint }),
      model: speech.modelOf(row),
      languages: [...speech.build(row).languages],
      ...(await secrets.status(id)),
      devKey: speech.hasDevKey(row),
    }
  }

  const list = () => Promise.all(repo.list().map(view))

  async function add(request: z.output<typeof addProviderSchema>): Promise<AddProviderResult> {
    const custom = request.kind === 'custom' ? request : undefined
    const id = custom ? `custom-${randomUUID().slice(0, 8)}` : request.kind
    if (repo.list().some((row) => row.id === id)) {
      return { saved: false, explanation: ALREADY_ADDED }
    }
    repo.add({
      id,
      kind: request.kind,
      name: custom?.name ?? PROVIDER_NAMES[id] ?? id,
      model: custom?.model ?? null,
      endpoint: custom?.endpoint ?? null,
    })
    if (request.key) {
      // A provider is not left behind without the key that was entered for it.
      let saved = false
      try {
        const result = await secrets.setKey(id, request.key)
        if (!result.saved) return result
        saved = true
      } finally {
        if (!saved) repo.remove(id)
      }
    }
    return { saved: true, providers: await list() }
  }

  async function test(id: string): Promise<ProviderTest> {
    const row = repo.list().find((each) => each.id === id)
    if (!row) return { ok: false, reason: 'unknown' }
    if (!speech.hasKey(row)) return { ok: false, reason: 'no_key' }

    const controller = new AbortController()
    let timer: NodeJS.Timeout | undefined
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        // Rejected first, so the result is the timeout and not the abort.
        reject(new ProviderError('timeout'))
        controller.abort()
      }, timeoutMs)
    })
    try {
      await Promise.race([speech.build(row).test(controller.signal), timeout])
      return { ok: true }
    } catch (error) {
      return { ok: false, reason: error instanceof ProviderError ? error.kind : 'unknown' }
    } finally {
      clearTimeout(timer)
    }
  }

  return {
    list,
    add,
    test,
    async setModel(id: string, model: string) {
      const row = repo.list().find((each) => each.id === id)
      if (!row) throw new Error('Unknown provider')
      if (row.kind === 'custom') repo.setModel(id, model)
      else updateSettings(speech.modelPatch(row.kind, model))
      return list()
    },
    async remove(id: string) {
      repo.remove(id)
      return list()
    },
    async setEnabled(id: string, enabled: boolean) {
      repo.setEnabled(id, enabled)
      return list()
    },
    async reorder(ids: readonly string[]) {
      repo.reorder(ids)
      return list()
    },
  }
}

export type ProviderCatalog = ReturnType<typeof createProviderCatalog>
