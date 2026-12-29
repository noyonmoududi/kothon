import { z } from 'zod'

export const windowBoundsSchema = z.strictObject({
  x: z.int(),
  y: z.int(),
  width: z.int().positive(),
  height: z.int().positive(),
})

export type WindowBounds = z.infer<typeof windowBoundsSchema>

/** Every stored setting. Defaults live apart so a partial update never fills them in. */
export const settingsSchema = z.strictObject({
  theme: z.enum(['system', 'light', 'dark']),
  closeToTray: z.boolean(),
  autostart: z.boolean(),
  windowBounds: windowBoundsSchema.nullable(),
})

export const settingsPatchSchema = settingsSchema.partial()

export type Settings = z.infer<typeof settingsSchema>
export type SettingsPatch = z.infer<typeof settingsPatchSchema>
export type ThemeSetting = Settings['theme']

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  closeToTray: true,
  autostart: false,
  windowBounds: null,
}
