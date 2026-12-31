import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useProviders } from '@/lib/hooks/use-providers'
import { MODEL_SUGGESTIONS } from '@shared/constants'
import type { SettingsSectionProps } from './GeneralSettings'

const TEXT = {
  speech: 'Speech to text',
  speechHint: 'Each speech provider has its own model.',
  other: 'Other tasks',
  otherHint: 'These always use Gemini. Their features arrive in later versions.',
  tasks: { textModel: 'Text AI', liveModel: 'Live voice', embeddingModel: 'Embeddings' },
  gemini: 'Gemini',
  save: 'Save',
  saveLabel: (label: string) => `Save ${label} model`,
  saved: 'Saved.',
  empty: 'Enter a model name.',
  failed: 'It could not be saved. Try again.',
  rejected: 'The service rejected this model name. Check the spelling.',
  loadFailed: 'Providers could not be loaded. Restart Kothon to try again.',
  noProviders: 'No speech providers. Add one under Providers and keys.',
}

interface Note {
  text: string
  error?: boolean
}

interface ModelRowProps {
  id: string
  label: string
  /** Shown for a task whose label does not name it. */
  provider?: string
  value: string
  suggestions: readonly string[]
  /** Resolves to what to show under the field. */
  onSave: (model: string) => Promise<Note>
}

function ModelRow({ id, label, provider, value, suggestions, onSave }: ModelRowProps) {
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
        <span className="w-20 shrink-0 truncate text-xs text-muted-foreground">{provider}</span>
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

function SpeechModels() {
  const { providers, failed, setModel } = useProviders()

  if (failed) {
    return (
      <p role="alert" className="text-destructive">
        {TEXT.loadFailed}
      </p>
    )
  }
  if (!providers) return <Skeleton className="h-24 w-full" />
  if (providers.length === 0) return <p className="text-muted-foreground">{TEXT.noProviders}</p>

  /** Saves, then asks the provider about the name. Only a rejection of the model is reported. */
  async function save(id: string, model: string): Promise<Note> {
    if (!(await setModel(id, model))) return { text: TEXT.failed, error: true }
    const test = await window.kothon.testProvider(id)
    const rejected = test.ok && !test.data.ok && test.data.reason === 'model'
    return rejected ? { text: TEXT.rejected, error: true } : { text: TEXT.saved }
  }

  return providers.map(({ id, kind, name, model }) => (
    <ModelRow
      key={id}
      id={`model-${id}`}
      label={name}
      value={model}
      suggestions={MODEL_SUGGESTIONS[kind]}
      onSave={(next) => save(id, next)}
    />
  ))
}

const TASKS = [
  ['textModel', MODEL_SUGGESTIONS.text],
  ['liveModel', MODEL_SUGGESTIONS.live],
  ['embeddingModel', MODEL_SUGGESTIONS.embedding],
] as const

export function ModelsSettings({ settings, onChange }: SettingsSectionProps) {
  return (
    <div className="max-w-2xl space-y-6">
      <section>
        <h2 className="font-medium">{TEXT.speech}</h2>
        <p className="text-muted-foreground">{TEXT.speechHint}</p>
        <SpeechModels />
      </section>
      <section>
        <h2 className="font-medium">{TEXT.other}</h2>
        <p className="text-muted-foreground">{TEXT.otherHint}</p>
        {TASKS.map(([key, suggestions]) => (
          <ModelRow
            key={key}
            id={key}
            label={TEXT.tasks[key]}
            provider={TEXT.gemini}
            value={settings[key]}
            suggestions={suggestions}
            onSave={async (model) => {
              onChange({ [key]: model })
              return { text: '' }
            }}
          />
        ))}
      </section>
    </div>
  )
}
