import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { SettingsState } from '@/lib/hooks/use-settings'
import { MODEL_SUGGESTIONS } from '@shared/constants'
import type { Settings } from '@shared/schemas'

const TEXT = {
  intro: 'The Gemini models Kothon uses.',
  speech: 'Speech to text',
  text: 'Text AI',
  save: 'Save',
  saveLabel: (label: string) => `Save ${label} model`,
  saved: 'Saved.',
  empty: 'Enter a model name.',
  failed: 'It could not be saved. Try again.',
  rejected: 'Gemini rejected this model name. Check the spelling.',
}

interface Note {
  text: string
  error?: boolean
}

interface ModelRowProps {
  id: string
  label: string
  value: string
  suggestions: readonly string[]
  /** Resolves to what to show under the field. */
  onSave: (model: string) => Promise<Note>
}

function ModelRow({ id, label, value, suggestions, onSave }: ModelRowProps) {
  const [model, setModel] = useState(value)
  const [note, setNote] = useState<Note>()

  async function submit(event: FormEvent) {
    event.preventDefault()
    const name = model.trim()
    if (!name) return setNote({ text: TEXT.empty, error: true })
    setModel(name)
    setNote(undefined)
    setNote(await onSave(name))
  }

  return (
    <form className="space-y-1 py-2" onSubmit={(event) => void submit(event)}>
      <div className="flex items-center gap-2">
        <Label htmlFor={id} className="w-40 shrink-0">
          {label}
        </Label>
        <Input
          id={id}
          list={`${id}-options`}
          value={model}
          maxLength={100}
          onChange={(event) => setModel(event.target.value)}
        />
        <datalist id={`${id}-options`}>
          {suggestions.map((each) => (
            <option key={each} value={each} />
          ))}
        </datalist>
        <Button type="submit" variant="outline" size="sm" aria-label={TEXT.saveLabel(label)}>
          {TEXT.save}
        </Button>
      </div>
      <p role="status" className={note?.error ? 'text-destructive' : 'text-muted-foreground'}>
        {note?.text}
      </p>
    </form>
  )
}

interface ModelsSettingsProps {
  settings: Settings
  save: SettingsState['save']
}

export function ModelsSettings({ settings, save }: ModelsSettingsProps) {
  async function saveText(textModel: string): Promise<Note> {
    return (await save({ textModel })) ? { text: TEXT.saved } : { text: TEXT.failed, error: true }
  }

  /** Saves, then asks Gemini about the name. Only a rejection of the model is reported. */
  async function saveSpeech(geminiSttModel: string): Promise<Note> {
    if (!(await save({ geminiSttModel }))) return { text: TEXT.failed, error: true }
    const test = await window.kothon.testConnection()
    const rejected = test.ok && !test.data.ok && test.data.reason === 'model'
    return rejected ? { text: TEXT.rejected, error: true } : { text: TEXT.saved }
  }

  return (
    <div className="max-w-2xl">
      <p className="text-muted-foreground">{TEXT.intro}</p>
      <ModelRow
        id="geminiSttModel"
        label={TEXT.speech}
        value={settings.geminiSttModel}
        suggestions={MODEL_SUGGESTIONS.speech}
        onSave={saveSpeech}
      />
      <ModelRow
        id="textModel"
        label={TEXT.text}
        value={settings.textModel}
        suggestions={MODEL_SUGGESTIONS.text}
        onSave={saveText}
      />
    </div>
  )
}
