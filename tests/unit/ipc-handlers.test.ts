import { channels, type IpcResult } from '@shared/ipc'
import { DEFAULT_SETTINGS, type Settings } from '@shared/schemas'
import { describe, expect, it, vi } from 'vitest'
import { openDatabase } from '../../src/main/db/client'
import { createSettingsRepo } from '../../src/main/db/repos/settings'
import { registerIpcHandlers } from '../../src/main/ipc-handlers'

function setup(copy: () => Promise<void> = async () => {}) {
  const handlers = new Map<string, (event: unknown, payload: unknown) => unknown>()
  const repo = createSettingsRepo(openDatabase(':memory:'), { warn: vi.fn() })
  registerIpcHandlers(
    { handle: (name, handler) => void handlers.set(name, handler as never) },
    {
      getSettings: repo.get,
      updateSettings: repo.update,
      setHotkey: vi.fn(),
      setModeHotkey: vi.fn(),
      captureHotkey: vi.fn(),
      clearAllData: vi.fn(),
      secrets: { status: vi.fn(), setKey: vi.fn(), deleteKey: vi.fn() },
      providers: {} as never,
      overlayContents: () => undefined,
      completeRecording: vi.fn(),
      failRecording: vi.fn(),
      overlayAction: vi.fn(),
      history: { list: vi.fn(), copy, remove: vi.fn(), clear: vi.fn() },
    },
  )
  return (name: string, payload: unknown) =>
    handlers.get(name)?.({}, payload) as Promise<IpcResult<Settings>>
}

describe('history over IPC', () => {
  it('BUG-022 reports a copy that failed', async () => {
    const invoke = setup(async () => {
      throw new Error('clipboard is held by another program')
    })

    await expect(invoke(channels.historyCopy.name, { id: 1 })).resolves.toMatchObject({
      ok: false,
      error: { code: 'unknown' },
    })
    await expect(setup()(channels.historyCopy.name, { id: 1 })).resolves.toMatchObject({ ok: true })
  })
})

describe('settings over IPC', () => {
  it('round trips a change', async () => {
    const invoke = setup()

    await invoke(channels.settingsUpdate.name, { theme: 'light' })

    await expect(invoke(channels.settingsGet.name, {})).resolves.toEqual({
      ok: true,
      data: { ...DEFAULT_SETTINGS, theme: 'light' },
    })
  })

  it.each([
    ['unknown field', { volume: 3 }],
    ['wrong type', { autostart: 'yes' }],
    ['no object', 'dark'],
  ])('rejects an update with %s', async (_name, payload) => {
    const invoke = setup()

    await expect(invoke(channels.settingsUpdate.name, payload)).resolves.toMatchObject({
      ok: false,
      error: { code: 'invalid_request' },
    })
  })
})
