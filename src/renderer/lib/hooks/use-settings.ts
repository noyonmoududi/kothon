import type { ModeId } from '@shared/modes'
import type { Settings, SettingsPatch } from '@shared/schemas'
import { useEffect, useState } from 'react'

export type HotkeyResult = 'saved' | 'taken' | 'failed'

/** The stored settings. `failed` means they could not be read. */
export function useSettings() {
  const [settings, setSettings] = useState<Settings>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    void window.kothon.getSettings().then((result) => {
      if (result.ok) setSettings(result.data)
      else setFailed(true)
    })
  }, [])

  // Changes made elsewhere, for example the mode from the tray.
  useEffect(() => window.kothon.onSettingsChanged(setSettings), [])

  /** For when something else changed the stored settings. */
  async function reload(): Promise<void> {
    const result = await window.kothon.getSettings()
    if (result.ok) setSettings(result.data)
    else setFailed(true)
  }

  /** Resolves to the settings now in force, or undefined if saving failed. */
  async function save(patch: SettingsPatch): Promise<Settings | undefined> {
    const result = await window.kothon.updateSettings(patch)
    if (!result.ok) return undefined
    setSettings(result.data)
    return result.data
  }

  async function saveHotkey(accelerator: string): Promise<HotkeyResult> {
    const result = await window.kothon.setHotkey(accelerator)
    if (!result.ok) return 'failed'
    setSettings(result.data.settings)
    return result.data.taken ? 'taken' : 'saved'
  }

  async function saveModeHotkey(mode: ModeId, accelerator: string | null): Promise<HotkeyResult> {
    const result = await window.kothon.setModeHotkey(mode, accelerator)
    if (!result.ok) return 'failed'
    setSettings(result.data.settings)
    return result.data.taken ? 'taken' : 'saved'
  }

  return { settings, failed, reload, save, saveHotkey, saveModeHotkey }
}

export type SettingsState = ReturnType<typeof useSettings>
