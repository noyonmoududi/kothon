import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import type { Settings, SettingsPatch } from '@shared/schemas'
import { SelectRow } from './SelectRow'

const TEXT = {
  theme: 'Theme',
  closeToTray: 'Keep running in the tray when the window is closed',
  autostart: 'Start with Windows',
  showOverlay: 'Show the overlay while dictating. Problems are always shown.',
  notifications: 'Notifications (nothing sends them yet)',
  themes: { system: 'System', light: 'Light', dark: 'Dark' },
}

export interface SettingsSectionProps {
  settings: Settings
  onChange: (patch: SettingsPatch) => void
}

export function GeneralSettings({ settings, onChange }: SettingsSectionProps) {
  return (
    <div className="max-w-md divide-y">
      <SelectRow
        id="theme"
        label={TEXT.theme}
        value={settings.theme}
        options={TEXT.themes}
        onChange={(theme) => onChange({ theme })}
      />
      {(['autostart', 'closeToTray', 'showOverlay', 'notifications'] as const).map((name) => (
        <div key={name} className="flex items-center justify-between gap-4 py-3">
          <Label htmlFor={name}>{TEXT[name]}</Label>
          <Switch
            id={name}
            checked={settings[name]}
            onCheckedChange={(checked) => onChange({ [name]: checked })}
          />
        </div>
      ))}
    </div>
  )
}
