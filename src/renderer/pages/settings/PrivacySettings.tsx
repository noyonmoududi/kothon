import { useState } from 'react'
import { toast } from 'sonner'
import * as AlertDialog from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { CLEAR_DATA_CONFIRMATION, RETENTION_DAYS } from '@shared/constants'
import type { Settings } from '@shared/schemas'
import type { SettingsSectionProps } from './GeneralSettings'
import { SelectRow } from './SelectRow'

type Retention = Settings['historyRetentionDays']
type Source = keyof Settings['contextSources']

const TEXT = {
  history: 'Save dictation history',
  retention: 'Keep history for',
  retentionHint: 'Older dictations are deleted for good.',
  retentionOptions: {
    0: 'Until I delete it',
    7: '7 days',
    30: '30 days',
    90: '90 days',
    365: '1 year',
  } satisfies Record<Retention, string>,
  shortenTitle: 'Delete older dictations?',
  shortenDescription: (period: string) =>
    `Dictations older than ${period} are deleted now, and later ones as they age. This cannot be undone.`,
  shortenCancel: 'Keep them',
  shortenConfirm: 'Delete older',
  sources: 'Context sources allowed',
  sourcesHint:
    'What Kothon may read on its own to understand a request. No feature does this yet. Editing selected text only reads your selection when you press the hotkey.',
  sourceNames: {
    selection: 'Selected text',
    clipboard: 'Clipboard',
    project: 'Project files',
  } satisfies Record<Source, string>,
  clear: 'Clear all data',
  clearTitle: 'Clear all data?',
  clearDescription:
    'Deletes your history, usage records, saved API keys, added providers and every setting. This cannot be undone.',
  clearPrompt: `Type ${CLEAR_DATA_CONFIRMATION} to confirm`,
  clearCancel: 'Keep my data',
  clearConfirm: 'Delete everything',
  cleared: 'All data was cleared.',
  clearFailed: 'Your data could not be cleared. Restart Kothon and try again.',
}

function ClearData({ onCleared }: { onCleared: () => void }) {
  const [typed, setTyped] = useState('')

  async function clear(): Promise<void> {
    const result = await window.kothon.clearAllData(CLEAR_DATA_CONFIRMATION)
    if (!result.ok) return void toast.error(TEXT.clearFailed)
    toast.success(TEXT.cleared)
    onCleared()
  }

  return (
    <AlertDialog.AlertDialog onOpenChange={() => setTyped('')}>
      <AlertDialog.AlertDialogTrigger asChild>
        <Button variant="destructive">{TEXT.clear}</Button>
      </AlertDialog.AlertDialogTrigger>
      <AlertDialog.AlertDialogContent>
        <AlertDialog.AlertDialogHeader>
          <AlertDialog.AlertDialogTitle>{TEXT.clearTitle}</AlertDialog.AlertDialogTitle>
          <AlertDialog.AlertDialogDescription>
            {TEXT.clearDescription}
          </AlertDialog.AlertDialogDescription>
        </AlertDialog.AlertDialogHeader>
        <Label htmlFor="clearConfirmation">{TEXT.clearPrompt}</Label>
        <Input
          id="clearConfirmation"
          autoComplete="off"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
        <AlertDialog.AlertDialogFooter>
          <AlertDialog.AlertDialogCancel>{TEXT.clearCancel}</AlertDialog.AlertDialogCancel>
          <AlertDialog.AlertDialogAction
            variant="destructive"
            disabled={typed !== CLEAR_DATA_CONFIRMATION}
            onClick={() => void clear()}
          >
            {TEXT.clearConfirm}
          </AlertDialog.AlertDialogAction>
        </AlertDialog.AlertDialogFooter>
      </AlertDialog.AlertDialogContent>
    </AlertDialog.AlertDialog>
  )
}

interface PrivacySettingsProps extends SettingsSectionProps {
  /** Every stored setting is back at its default. */
  onCleared: () => void
}

export function PrivacySettings({ settings, onChange, onCleared }: PrivacySettingsProps) {
  /** A shorter period waiting for a yes, as it deletes history at once. */
  const [shorter, setShorter] = useState<Retention>()
  const current = settings.historyRetentionDays

  function chooseRetention(value: string): void {
    const days = RETENTION_DAYS.find((option) => String(option) === value)
    if (days === undefined) return
    if (days !== 0 && (current === 0 || days < current)) setShorter(days)
    else onChange({ historyRetentionDays: days })
  }

  return (
    <div className="max-w-md divide-y">
      <div className="flex items-center justify-between gap-4 py-3">
        <Label htmlFor="historyEnabled">{TEXT.history}</Label>
        <Switch
          id="historyEnabled"
          checked={settings.historyEnabled}
          onCheckedChange={(historyEnabled) => onChange({ historyEnabled })}
        />
      </div>
      <div>
        <SelectRow
          id="retention"
          label={TEXT.retention}
          value={String(current)}
          options={TEXT.retentionOptions}
          onChange={chooseRetention}
        />
        <p className="pb-3 text-sm text-muted-foreground">{TEXT.retentionHint}</p>
      </div>
      <fieldset className="py-3">
        <legend className="pt-3 font-medium">{TEXT.sources}</legend>
        <p className="text-sm text-muted-foreground">{TEXT.sourcesHint}</p>
        {(Object.keys(TEXT.sourceNames) as Source[]).map((source) => (
          <div key={source} className="flex items-center justify-between gap-4 pt-3">
            <Label htmlFor={source}>{TEXT.sourceNames[source]}</Label>
            <Switch
              id={source}
              checked={settings.contextSources[source]}
              onCheckedChange={(allowed) =>
                onChange({ contextSources: { ...settings.contextSources, [source]: allowed } })
              }
            />
          </div>
        ))}
      </fieldset>
      <div className="py-3">
        <ClearData onCleared={onCleared} />
      </div>
      <AlertDialog.AlertDialog
        open={shorter !== undefined}
        onOpenChange={(open) => !open && setShorter(undefined)}
      >
        <AlertDialog.AlertDialogContent>
          <AlertDialog.AlertDialogHeader>
            <AlertDialog.AlertDialogTitle>{TEXT.shortenTitle}</AlertDialog.AlertDialogTitle>
            <AlertDialog.AlertDialogDescription>
              {shorter !== undefined && TEXT.shortenDescription(TEXT.retentionOptions[shorter])}
            </AlertDialog.AlertDialogDescription>
          </AlertDialog.AlertDialogHeader>
          <AlertDialog.AlertDialogFooter>
            <AlertDialog.AlertDialogCancel>{TEXT.shortenCancel}</AlertDialog.AlertDialogCancel>
            <AlertDialog.AlertDialogAction
              variant="destructive"
              onClick={() => onChange({ historyRetentionDays: shorter })}
            >
              {TEXT.shortenConfirm}
            </AlertDialog.AlertDialogAction>
          </AlertDialog.AlertDialogFooter>
        </AlertDialog.AlertDialogContent>
      </AlertDialog.AlertDialog>
    </div>
  )
}
