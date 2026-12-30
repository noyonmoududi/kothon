import type { Settings, SettingsPatch } from '@shared/schemas'
import { useEffect, useState } from 'react'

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

  /** Resolves to the settings now in force, or undefined if saving failed. */
  async function save(patch: SettingsPatch): Promise<Settings | undefined> {
    const result = await window.kothon.updateSettings(patch)
    if (!result.ok) return undefined
    setSettings(result.data)
    return result.data
  }

  return { settings, failed, save }
}

export type SettingsState = ReturnType<typeof useSettings>
