import { z } from 'zod'
import {
  DEFAULT_GEMINI_STT_MODEL,
  DEFAULT_GEMINI_TEXT_MODEL,
  MAX_QUICK_PROMPTS,
  RETENTION_DAYS,
} from './constants'
import { EDIT_PRESETS, quickPromptSchema } from './edit'
import { microphoneSchema } from './audio-input'
import { parseAccelerator } from './hotkey'
import { LANGUAGE_SETTINGS } from './language'
import { modelNameSchema } from './model'
import { MODE_IDS } from './modes'

export const windowBoundsSchema = z.strictObject({
  x: z.int(),
  y: z.int(),
  width: z.int().positive(),
  height: z.int().positive(),
})

export type WindowBounds = z.infer<typeof windowBoundsSchema>

/** Paste at the cursor, only copy, or paste and leave the text on the clipboard. */
export const outputModeSchema = z.enum(['paste', 'clipboard', 'both'])
export type OutputMode = z.infer<typeof outputModeSchema>

export const hotkeySchema = z.string().refine((value) => parseAccelerator(value) !== null)

/** Every stored setting. Defaults live apart so a partial update never fills them in. */
export const settingsSchema = z.strictObject({
  theme: z.enum(['system', 'light', 'dark']),
  closeToTray: z.boolean(),
  autostart: z.boolean(),
  windowBounds: windowBoundsSchema.nullable(),
  hotkey: hotkeySchema,
  mode: z.enum(MODE_IDS),
  /** A key that switches to a mode. A mode without one is left out. */
  modeHotkeys: z.partialRecord(z.enum(MODE_IDS), hotkeySchema),
  translateTarget: z.enum(['en', 'bn']),
  professionalTone: z.enum(['friendly', 'formal']),
  recordingMode: z.enum(['toggle', 'hold', 'both']),
  language: z.enum(LANGUAGE_SETTINGS),
  geminiSttModel: modelNameSchema,
  textModel: modelNameSchema,
  outputMode: outputModeSchema,
  /** `null` follows the system default. */
  microphone: microphoneSchema.nullable(),
  echoCancellation: z.boolean(),
  /** Off hides the overlay, except for what went wrong. */
  showOverlay: z.boolean(),
  /** Off hides the ready-made prompts in the edit popup. */
  showQuickPrompts: z.boolean(),
  quickPrompts: z.array(quickPromptSchema).max(MAX_QUICK_PROMPTS),
  historyEnabled: z.boolean(),
  historyRetentionDays: z.literal(RETENTION_DAYS),
})

/** `taken`: another app holds the key, so the settings are unchanged. */
export const setHotkeyResultSchema = z.strictObject({
  taken: z.boolean(),
  settings: settingsSchema,
})
export type SetHotkeyResult = z.infer<typeof setHotkeyResultSchema>

export const settingsPatchSchema = settingsSchema.partial()

export type Settings = z.infer<typeof settingsSchema>
export type SettingsPatch = z.infer<typeof settingsPatchSchema>
export type RecordingMode = Settings['recordingMode']

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  closeToTray: true,
  autostart: false,
  windowBounds: null,
  hotkey: 'Control+F9',
  mode: 'dictation',
  modeHotkeys: {},
  translateTarget: 'en',
  professionalTone: 'friendly',
  recordingMode: 'toggle',
  language: 'auto',
  geminiSttModel: DEFAULT_GEMINI_STT_MODEL,
  textModel: DEFAULT_GEMINI_TEXT_MODEL,
  outputMode: 'paste',
  microphone: null,
  echoCancellation: true,
  showOverlay: true,
  showQuickPrompts: true,
  quickPrompts: EDIT_PRESETS.map((prompt) => ({ ...prompt })),
  historyEnabled: true,
  historyRetentionDays: 0,
}
