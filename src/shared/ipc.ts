import { z } from 'zod'
import { CLEAR_DATA_CONFIRMATION } from './constants'
import {
  dictationIdSchema,
  historyPageSchema,
  historyRequestSchema,
  type HistoryPage,
  type HistoryRequest,
} from './history'
import { editActionSchema, editViewSchema, type EditAction, type EditView } from './edit'
import {
  overlayActionSchema,
  overlayViewSchema,
  type OverlayAction,
  type OverlayView,
} from './overlay'
import {
  recorderCommandSchema,
  recordingCompleteSchema,
  recordingFailedSchema,
  type RecorderCommand,
} from './recorder'
import {
  hotkeySchema,
  setHotkeyResultSchema,
  settingsPatchSchema,
  settingsSchema,
  type SetHotkeyResult,
  type Settings,
  type SettingsPatch,
} from './schemas'
import {
  addProviderResultSchema,
  addProviderSchema,
  providerListSchema,
  providerTestSchema,
  type AddProviderRequest,
  type AddProviderResult,
  type ProviderTest,
  type ProviderView,
} from './providers'
import { modelNameSchema } from './model'
import { MODE_IDS, type ModeId } from './modes'
import {
  apiKeySchema,
  keyStatusSchema,
  providerIdSchema,
  setKeyResultSchema,
  type KeyStatus,
  type SetKeyResult,
} from './secrets'

export type IpcErrorCode = 'invalid_request' | 'invalid_response' | 'forbidden' | 'unknown'

export interface IpcError {
  code: IpcErrorCode
  message: string
}

export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: IpcError }

export interface Channel<Req extends z.ZodType, Res extends z.ZodType> {
  name: string
  request: Req
  response: Res
}

function defineChannel<Req extends z.ZodType, Res extends z.ZodType>(
  name: string,
  request: Req,
  response: Res,
): Channel<Req, Res> {
  return { name, request, response }
}

/** Every IPC channel is defined here and nowhere else. */
export const channels = {
  appPing: defineChannel(
    'app:ping',
    z.strictObject({ message: z.string().min(1).max(100) }),
    z.strictObject({ message: z.string() }),
  ),
  settingsGet: defineChannel('settings:get', z.strictObject({}), settingsSchema),
  settingsUpdate: defineChannel('settings:update', settingsPatchSchema, settingsSchema),
  hotkeySet: defineChannel(
    'hotkey:set',
    // With a mode, the key switches to it, and `null` removes it. Without, it starts dictation.
    z.union([
      z.strictObject({ accelerator: hotkeySchema }),
      z.strictObject({ accelerator: hotkeySchema.nullable(), mode: z.enum(MODE_IDS) }),
    ]),
    setHotkeyResultSchema,
  ),
  /** Whether Settings is waiting for new keys. The hotkey is released meanwhile. */
  hotkeyCapture: defineChannel(
    'hotkey:capture',
    z.strictObject({ active: z.boolean() }),
    z.strictObject({}),
  ),
  // A key only ever travels towards main. No response carries one.
  secretsStatus: defineChannel(
    'secrets:status',
    z.strictObject({ providerId: providerIdSchema }),
    keyStatusSchema,
  ),
  secretsSet: defineChannel(
    'secrets:set',
    z.strictObject({ providerId: providerIdSchema, key: apiKeySchema }),
    setKeyResultSchema,
  ),
  secretsDelete: defineChannel(
    'secrets:delete',
    z.strictObject({ providerId: providerIdSchema }),
    keyStatusSchema,
  ),
  providersList: defineChannel('providers:list', z.strictObject({}), providerListSchema),
  providersAdd: defineChannel('providers:add', addProviderSchema, addProviderResultSchema),
  providersRemove: defineChannel(
    'providers:remove',
    z.strictObject({ providerId: providerIdSchema }),
    providerListSchema,
  ),
  providersEnable: defineChannel(
    'providers:enable',
    z.strictObject({ providerId: providerIdSchema, enabled: z.boolean() }),
    providerListSchema,
  ),
  providersReorder: defineChannel(
    'providers:reorder',
    z.strictObject({ ids: z.array(providerIdSchema).max(50) }),
    providerListSchema,
  ),
  providersSetModel: defineChannel(
    'providers:set-model',
    z.strictObject({ providerId: providerIdSchema, model: modelNameSchema }),
    providerListSchema,
  ),
  providersTest: defineChannel(
    'providers:test',
    z.strictObject({ providerId: providerIdSchema }),
    providerTestSchema,
  ),
  historyList: defineChannel('history:list', historyRequestSchema, historyPageSchema),
  historyCopy: defineChannel('history:copy', dictationIdSchema, z.strictObject({})),
  historyDelete: defineChannel('history:delete', dictationIdSchema, z.strictObject({})),
  historyClear: defineChannel('history:clear', z.strictObject({}), z.strictObject({})),
  dataClear: defineChannel(
    'data:clear',
    z.strictObject({ confirmation: z.literal(CLEAR_DATA_CONFIRMATION) }),
    z.strictObject({}),
  ),
  // Accepted from the overlay only.
  recordingComplete: defineChannel(
    'recording:complete',
    recordingCompleteSchema,
    z.strictObject({}),
  ),
  recordingFailed: defineChannel('recording:failed', recordingFailedSchema, z.strictObject({})),
  overlayAction: defineChannel('overlay:action', overlayActionSchema, z.strictObject({})),
  // Accepted from the edit popup only.
  editAction: defineChannel('edit:action', editActionSchema, z.strictObject({})),
}

/** Messages main pushes to a renderer. */
export const events = {
  overlayState: { name: 'overlay:state', payload: overlayViewSchema },
  recorderCommand: { name: 'recorder:command', payload: recorderCommandSchema },
  editView: { name: 'edit:view', payload: editViewSchema },
  historyChanged: { name: 'history:changed', payload: z.strictObject({}) },
  /** Settings can change outside the window, for example the mode from the tray. */
  settingsChanged: { name: 'settings:changed', payload: settingsSchema },
}

/** The API the preload exposes to renderers as `window.kothon`. */
export interface KothonApi {
  completeRecording(
    request: z.input<typeof channels.recordingComplete.request>,
  ): Promise<IpcResult<Record<string, never>>>
  failRecording(
    request: z.input<typeof channels.recordingFailed.request>,
  ): Promise<IpcResult<Record<string, never>>>
  overlayAction(action: OverlayAction): Promise<IpcResult<Record<string, never>>>
  /** Returns the unsubscribe function. */
  onOverlayState(listener: (view: OverlayView) => void): () => void
  onRecorderCommand(listener: (command: RecorderCommand) => void): () => void
  editAction(action: EditAction): Promise<IpcResult<Record<string, never>>>
  onEditView(listener: (view: EditView) => void): () => void
  listHistory(request: HistoryRequest): Promise<IpcResult<HistoryPage>>
  copyDictation(id: number): Promise<IpcResult<Record<string, never>>>
  deleteDictation(id: number): Promise<IpcResult<Record<string, never>>>
  clearHistory(): Promise<IpcResult<Record<string, never>>>
  onHistoryChanged(listener: () => void): () => void
  clearAllData(
    confirmation: typeof CLEAR_DATA_CONFIRMATION,
  ): Promise<IpcResult<Record<string, never>>>
  getSettings(): Promise<IpcResult<Settings>>
  updateSettings(patch: SettingsPatch): Promise<IpcResult<Settings>>
  setHotkey(accelerator: string): Promise<IpcResult<SetHotkeyResult>>
  setModeHotkey(mode: ModeId, accelerator: string | null): Promise<IpcResult<SetHotkeyResult>>
  onSettingsChanged(listener: (settings: Settings) => void): () => void
  captureHotkey(active: boolean): Promise<IpcResult<Record<string, never>>>
  getKeyStatus(providerId: string): Promise<IpcResult<KeyStatus>>
  setKey(providerId: string, key: string): Promise<IpcResult<SetKeyResult>>
  deleteKey(providerId: string): Promise<IpcResult<KeyStatus>>
  listProviders(): Promise<IpcResult<ProviderView[]>>
  addProvider(request: AddProviderRequest): Promise<IpcResult<AddProviderResult>>
  removeProvider(providerId: string): Promise<IpcResult<ProviderView[]>>
  enableProvider(providerId: string, enabled: boolean): Promise<IpcResult<ProviderView[]>>
  reorderProviders(ids: string[]): Promise<IpcResult<ProviderView[]>>
  setProviderModel(providerId: string, model: string): Promise<IpcResult<ProviderView[]>>
  testProvider(providerId: string): Promise<IpcResult<ProviderTest>>
  ping(
    request: z.input<typeof channels.appPing.request>,
  ): Promise<IpcResult<z.output<typeof channels.appPing.response>>>
}

/**
 * Wraps a main-process handler: validates both directions and never throws.
 * Error messages are fixed text, so payloads and thrown details cannot leak.
 */
export function createHandler<Req extends z.ZodType, Res extends z.ZodType>(
  channel: Channel<Req, Res>,
  handle: (request: z.output<Req>) => z.input<Res> | Promise<z.input<Res>>,
): (payload: unknown) => Promise<IpcResult<z.output<Res>>> {
  const fail = (code: IpcErrorCode, message: string) =>
    ({ ok: false, error: { code, message: `${channel.name}: ${message}` } }) as const

  return async (payload) => {
    try {
      const request = channel.request.safeParse(payload)
      if (!request.success) return fail('invalid_request', 'invalid request')

      const response = channel.response.safeParse(await handle(request.data))
      if (!response.success) return fail('invalid_response', 'invalid response')

      return { ok: true, data: response.data }
    } catch {
      return fail('unknown', 'request failed')
    }
  }
}
