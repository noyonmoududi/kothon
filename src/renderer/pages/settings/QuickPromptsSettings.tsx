import { ChevronDownIcon, ChevronUpIcon, Trash2Icon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  MAX_INSTRUCTION_LENGTH,
  MAX_QUICK_PROMPT_LABEL,
  MAX_QUICK_PROMPTS,
} from '@shared/constants'
import { EDIT_PRESETS, type QuickPrompt } from '@shared/edit'
import type { SettingsSectionProps } from './GeneralSettings'

const TEXT = {
  show: 'Show quick prompts in the edit window',
  hint: 'They appear under the prompt box when you edit selected text.',
  name: 'Button name',
  namePlaceholder: 'Name, e.g. Friendly',
  instruction: 'What it should do',
  instructionPlaceholder: 'What should it do?',
  add: 'Add',
  reset: 'Reset to defaults',
  empty: 'No quick prompts. Add one below.',
  full: `You can have up to ${MAX_QUICK_PROMPTS} quick prompts. Remove one to add another.`,
  missing: 'Add a name and what it should do.',
  duplicate: 'A quick prompt with that name already exists.',
}

export function QuickPromptsSettings({ settings, onChange }: SettingsSectionProps) {
  const prompts = settings.quickPrompts
  const [label, setLabel] = useState('')
  const [instruction, setInstruction] = useState('')
  const [error, setError] = useState('')
  const full = prompts.length >= MAX_QUICK_PROMPTS

  const save = (next: QuickPrompt[]) => onChange({ quickPrompts: next })

  function move(index: number, by: -1 | 1) {
    const next = [...prompts]
    const [item] = next.splice(index, 1)
    if (item) next.splice(index + by, 0, item)
    save(next)
  }

  function add(event: FormEvent) {
    event.preventDefault()
    const name = label.trim()
    const text = instruction.trim()
    if (!name || !text) return setError(TEXT.missing)
    if (prompts.some((prompt) => prompt.label.toLowerCase() === name.toLowerCase())) {
      return setError(TEXT.duplicate)
    }
    save([...prompts, { label: name, instruction: text }])
    setLabel('')
    setInstruction('')
    setError('')
  }

  return (
    <div className="max-w-xl">
      <div className="flex items-center justify-between gap-4 py-3">
        <div>
          <Label htmlFor="showQuickPrompts">{TEXT.show}</Label>
          <p className="text-sm text-muted-foreground">{TEXT.hint}</p>
        </div>
        <Switch
          id="showQuickPrompts"
          checked={settings.showQuickPrompts}
          onCheckedChange={(showQuickPrompts) => onChange({ showQuickPrompts })}
        />
      </div>

      <ul className="divide-y border-y" aria-label="Quick prompts">
        {prompts.length === 0 && (
          <li className="py-3 text-sm text-muted-foreground">{TEXT.empty}</li>
        )}
        {prompts.map((prompt, index) => (
          <li key={prompt.label} className="flex items-center gap-2 py-2">
            <span className="w-28 shrink-0 truncate font-medium">{prompt.label}</span>
            <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
              {prompt.instruction}
            </span>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={`Move ${prompt.label} up`}
              disabled={index === 0}
              onClick={() => move(index, -1)}
            >
              <ChevronUpIcon />
            </Button>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={`Move ${prompt.label} down`}
              disabled={index === prompts.length - 1}
              onClick={() => move(index, 1)}
            >
              <ChevronDownIcon />
            </Button>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={`Remove ${prompt.label}`}
              onClick={() => save(prompts.filter((_, at) => at !== index))}
            >
              <Trash2Icon />
            </Button>
          </li>
        ))}
      </ul>

      <form className="mt-4 flex flex-wrap items-end gap-2" onSubmit={add}>
        <div className="w-40 space-y-1">
          <Label htmlFor="quickLabel">{TEXT.name}</Label>
          <Input
            id="quickLabel"
            value={label}
            maxLength={MAX_QUICK_PROMPT_LABEL}
            placeholder={TEXT.namePlaceholder}
            disabled={full}
            aria-describedby="quickError"
            onChange={(event) => {
              setLabel(event.target.value)
              setError('')
            }}
          />
        </div>
        <div className="min-w-48 flex-1 space-y-1">
          <Label htmlFor="quickInstruction">{TEXT.instruction}</Label>
          <Input
            id="quickInstruction"
            value={instruction}
            maxLength={MAX_INSTRUCTION_LENGTH}
            placeholder={TEXT.instructionPlaceholder}
            disabled={full}
            aria-describedby="quickError"
            onChange={(event) => {
              setInstruction(event.target.value)
              setError('')
            }}
          />
        </div>
        <Button type="submit" disabled={full}>
          {TEXT.add}
        </Button>
      </form>
      <p id="quickError" aria-live="polite" className="mt-1 min-h-5 text-sm text-destructive">
        {error || (full ? TEXT.full : '')}
      </p>

      <Button
        variant="outline"
        size="sm"
        className="mt-2"
        onClick={() => save(EDIT_PRESETS.map((prompt) => ({ ...prompt })))}
      >
        {TEXT.reset}
      </Button>
    </div>
  )
}
