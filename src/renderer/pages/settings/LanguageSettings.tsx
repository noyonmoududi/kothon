import type { SettingsSectionProps } from './GeneralSettings'
import { SelectRow } from './SelectRow'

const TEXT = {
  language: 'Dictation language',
  languages: { auto: 'Detect automatically', en: 'English', bn: 'Bangla' },
  translateTarget: 'Translate mode writes in',
  targets: { en: 'English', bn: 'Bangla' },
}

export function LanguageSettings({ settings, onChange }: SettingsSectionProps) {
  return (
    <div className="max-w-md divide-y">
      <SelectRow
        id="language"
        label={TEXT.language}
        value={settings.language}
        options={TEXT.languages}
        onChange={(language) => onChange({ language })}
      />
      <SelectRow
        id="translateTarget"
        label={TEXT.translateTarget}
        value={settings.translateTarget}
        options={TEXT.targets}
        onChange={(translateTarget) => onChange({ translateTarget })}
      />
    </div>
  )
}
