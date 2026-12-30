import type { SettingsState } from '@/lib/hooks/use-settings'
import type { SettingsSectionProps } from './GeneralSettings'
import { HotkeyRecorder } from './HotkeyRecorder'
import { SelectRow } from './SelectRow'

const TEXT = {
  hotkey: 'Dictation hotkey',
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
}

export function DictationSettings({ settings, onChange, saveHotkey }: DictationSettingsProps) {
  return (
    <div className="max-w-md divide-y">
      <HotkeyRecorder
        id="hotkey"
        label={TEXT.hotkey}
        value={settings.hotkey}
        onRecord={saveHotkey}
      />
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
    </div>
  )
}
