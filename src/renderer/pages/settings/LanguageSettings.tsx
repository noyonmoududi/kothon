import type { SettingsSectionProps } from './GeneralSettings'
import { SelectRow } from './SelectRow'

const TEXT = {
  language: 'Dictation language',
  languages: { auto: 'Detect automatically', en: 'English', bn: 'Bangla' },
}

export function LanguageSettings({ settings, onChange }: SettingsSectionProps) {
  return (
    <div className="max-w-md">
      <SelectRow
        id="language"
        label={TEXT.language}
        value={settings.language}
        options={TEXT.languages}
        onChange={(language) => onChange({ language })}
      />
    </div>
  )
}
