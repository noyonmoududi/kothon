import { useEffect, useState } from 'react'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { findMicrophone, listMicrophones, type Microphone } from '@shared/audio-input'
import type { SettingsSectionProps } from './GeneralSettings'
import { MicrophoneTest } from './MicrophoneTest'
import { SelectRow } from './SelectRow'

const DEFAULT_OPTION = 'default'

const TEXT = {
  microphone: 'Microphone',
  systemDefault: 'System default',
  unnamed: 'Unnamed microphone',
  notConnected: (name: string) => `${name} (not connected)`,
  missing: (name: string) =>
    `${name} is not connected. Kothon uses the system default until it is back.`,
  none: 'No microphone found. Plug one in and it appears here.',
  listFailed: 'The microphones could not be listed. Restart Kothon to try again.',
  echoCancellation: 'Echo cancellation',
}

/** The connected microphones, kept current as devices come and go. */
function useMicrophones() {
  const [microphones, setMicrophones] = useState<Microphone[]>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const media = navigator.mediaDevices
    let active = true
    const refresh = () =>
      void media.enumerateDevices().then(
        (devices) => active && setMicrophones(listMicrophones(devices)),
        () => active && setFailed(true),
      )
    refresh()
    media.addEventListener('devicechange', refresh)
    return () => {
      active = false
      media.removeEventListener('devicechange', refresh)
    }
  }, [])

  return { microphones, failed }
}

export function AudioSettings({ settings, onChange }: SettingsSectionProps) {
  const { microphones, failed } = useMicrophones()
  const chosen = settings.microphone
  const found = chosen && findMicrophone(microphones ?? [], chosen)
  const missing = chosen && microphones && !found ? chosen : undefined
  const selected = found?.id ?? chosen?.id ?? DEFAULT_OPTION

  const options: Record<string, string> = { [DEFAULT_OPTION]: TEXT.systemDefault }
  for (const { id, label } of microphones ?? []) options[id] = label || TEXT.unnamed
  if (chosen && !found) {
    const name = chosen.label || TEXT.unnamed
    options[chosen.id] = missing ? TEXT.notConnected(name) : name
  }

  function choose(id: string): void {
    if (id === DEFAULT_OPTION) return onChange({ microphone: null })
    const microphone = microphones?.find((candidate) => candidate.id === id)
    if (microphone) onChange({ microphone })
  }

  const problem = failed
    ? TEXT.listFailed
    : missing
      ? TEXT.missing(missing.label || TEXT.unnamed)
      : microphones?.length === 0
        ? TEXT.none
        : ''

  return (
    <div className="max-w-md divide-y">
      <div>
        <SelectRow
          id="microphone"
          label={TEXT.microphone}
          value={selected}
          options={options}
          onChange={choose}
        />
        {/* Always mounted: a live region only announces changes to existing content. */}
        <p role="status" className="text-sm text-muted-foreground not-empty:pb-3">
          {problem}
        </p>
      </div>
      <div className="flex items-center justify-between gap-4 py-3">
        <Label htmlFor="echoCancellation">{TEXT.echoCancellation}</Label>
        <Switch
          id="echoCancellation"
          checked={settings.echoCancellation}
          onCheckedChange={(echoCancellation) => onChange({ echoCancellation })}
        />
      </div>
      {/* A new setting starts a new test, so an old one never speaks for it. */}
      <MicrophoneTest
        key={`${selected} ${settings.echoCancellation}`}
        input={{ microphone: chosen, echoCancellation: settings.echoCancellation }}
      />
    </div>
  )
}
