import { MODE_IDS, MODE_NAMES } from '@shared/modes'
import type { SettingsState } from '@/lib/hooks/use-settings'
import type { SettingsSectionProps } from './GeneralSettings'
import { HotkeyRecorder } from './HotkeyRecorder'
import { SelectRow } from './SelectRow'

const TEXT = {
  modeHotkey: (mode: string) => `Switch to ${mode}`,
  professionalTone: 'Professional mode tone',
  tones: { friendly: 'Friendly', formal: 'Formal' },
  hotkey: 'Dictation hotkey',
  hotkeyHint: 'With text selected, it opens a small window to change that text instead.',
  recordingMode: 'How the hotkey works',
  recordingModes: {
    toggle: 'Press to start and stop',
    hold: 'Hold while speaking',
    both: 'Both: tap or hold',
  },
  outputMode: 'Where the text goes',
  outputModes: {
    paste: 'Type at the cursor',
    clipboard: 'Copy to the clipboard',
    both: 'Type and copy',
  },
}

interface DictationSettingsProps extends SettingsSectionProps {
  saveHotkey: SettingsState['saveHotkey']
  saveModeHotkey: SettingsState['saveModeHotkey']
}

export function DictationSettings(props: DictationSettingsProps) {
  const { settings, onChange, saveHotkey, saveModeHotkey } = props
  return (
    <div className="max-w-md divide-y">
      <HotkeyRecorder
        id="hotkey"
        label={TEXT.hotkey}
        value={settings.hotkey}
        onRecord={saveHotkey}
      />
      <p className="py-3 text-sm text-muted-foreground">{TEXT.hotkeyHint}</p>
      <SelectRow
        id="recordingMode"
        label={TEXT.recordingMode}
        value={settings.recordingMode}
        options={TEXT.recordingModes}
        onChange={(recordingMode) => onChange({ recordingMode })}
      />
      <SelectRow
        id="outputMode"
        label={TEXT.outputMode}
        value={settings.outputMode}
        options={TEXT.outputModes}
        onChange={(outputMode) => onChange({ outputMode })}
      />
      <SelectRow
        id="professionalTone"
        label={TEXT.professionalTone}
        value={settings.professionalTone}
        options={TEXT.tones}
        onChange={(professionalTone) => onChange({ professionalTone })}
      />
      {MODE_IDS.map((mode) => (
        <HotkeyRecorder
          key={mode}
          id={`hotkey-${mode}`}
          label={TEXT.modeHotkey(MODE_NAMES[mode])}
          value={settings.modeHotkeys[mode]}
          onRecord={(accelerator) => saveModeHotkey(mode, accelerator)}
          onClear={() => saveModeHotkey(mode, null)}
        />
      ))}
    </div>
  )
}
