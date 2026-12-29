import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Label } from '@/components/ui/label'
import * as Select from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import type { Settings, SettingsPatch, ThemeSetting } from '@shared/schemas'

const TEXT = {
  theme: 'Theme',
  closeToTray: 'Keep running in the tray when the window is closed',
  autostart: 'Start with Windows',
  themes: { system: 'System', light: 'Light', dark: 'Dark' },
  loadFailed: 'Settings could not be loaded. Restart Kothon to try again.',
  saveFailed: 'The setting could not be saved. Try again.',
}

export function GeneralSettings() {
  const [settings, setSettings] = useState<Settings>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    void window.kothon.getSettings().then((result) => {
      if (result.ok) setSettings(result.data)
      else setFailed(true)
    })
  }, [])

  async function save(patch: SettingsPatch) {
    const result = await window.kothon.updateSettings(patch)
    if (result.ok) setSettings(result.data)
    else toast.error(TEXT.saveFailed)
  }

  if (failed) {
    return (
      <p role="alert" className="text-destructive">
        {TEXT.loadFailed}
      </p>
    )
  }
  if (!settings) return <Skeleton className="h-9 w-64" />

  return (
    <div className="max-w-md divide-y">
      {(['closeToTray', 'autostart'] as const).map((name) => (
        <div key={name} className="flex items-center justify-between gap-4 py-3">
          <Label htmlFor={name}>{TEXT[name]}</Label>
          <Switch
            id={name}
            checked={settings[name]}
            onCheckedChange={(checked) => void save({ [name]: checked })}
          />
        </div>
      ))}
      <div className="flex items-center justify-between gap-4 py-3">
        <Label htmlFor="theme">{TEXT.theme}</Label>
        <Select.Select
          value={settings.theme}
          onValueChange={(theme) => void save({ theme: theme as ThemeSetting })}
        >
          <Select.SelectTrigger id="theme" className="w-40">
            <Select.SelectValue />
          </Select.SelectTrigger>
          <Select.SelectContent>
            {Object.entries(TEXT.themes).map(([value, label]) => (
              <Select.SelectItem key={value} value={value}>
                {label}
              </Select.SelectItem>
            ))}
          </Select.SelectContent>
        </Select.Select>
      </div>
    </div>
  )
}
