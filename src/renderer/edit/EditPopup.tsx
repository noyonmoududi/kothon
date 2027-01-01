import { Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { MAX_INSTRUCTION_LENGTH } from '@shared/constants'
import { EDIT_PRESETS, type EditAction, type EditView } from '@shared/edit'
import { useEditView } from './view-store'

const TEXT = {
  selected: 'Selected text',
  prompt: 'What should change?',
  placeholder: 'Type a prompt, or speak it',
  presets: 'Ready-made prompts',
  speak: 'Speak the prompt',
  stop: 'Stop listening',
  run: 'Go',
  result: 'New text',
  states: {
    ready: '',
    listening: 'Listening…',
    transcribing: 'Reading what you said…',
    rewriting: 'Writing…',
    unavailable: '',
  } satisfies Record<EditView['state'], string>,
  cancel: 'Cancel',
  copy: 'Copy',
  again: 'Try again',
  replace: 'Replace',
}

const send = (action: EditAction) => void window.kothon.editAction(action)

export function EditPopup() {
  const view = useEditView()

  // On the window, so that Esc works wherever the focus is.
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') send({ action: 'cancel' })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return view ? <EditForm view={view} /> : null
}

function EditForm({ view }: { view: EditView }) {
  const { state, selection, spoken, result, message } = view
  const [draft, setDraft] = useState(view.instruction)
  const [seenSpoken, setSeenSpoken] = useState(spoken)
  const input = useRef<HTMLInputElement>(null)
  const replace = useRef<HTMLButtonElement>(null)
  /** Enter went down on Replace itself, not in the text box before the result arrived. */
  const armed = useRef(false)

  // A spoken prompt takes the place of what was typed.
  if (spoken !== seenSpoken) {
    setSeenSpoken(spoken)
    setDraft(view.instruction)
  }

  const ready = state === 'ready'
  const listening = state === 'listening'
  const canRun = ready && draft.trim() !== ''
  const hasResult = ready && result !== undefined

  useEffect(() => {
    if (hasResult) replace.current?.focus()
    else if (ready) input.current?.focus()
  }, [hasResult, ready])

  const run = (instruction = draft.trim()) => {
    if (ready && instruction) send({ action: 'run', instruction })
  }

  // Shown in the text box, so it can be changed and run again.
  function runPreset(instruction: string) {
    setDraft(instruction)
    run(instruction)
  }

  // On release, so that a held Enter neither confirms by itself nor reaches the user's app.
  function onReplaceKey(event: KeyboardEvent) {
    if (event.key !== 'Enter') return
    event.preventDefault()
    if (event.type === 'keydown') armed.current ||= !event.repeat
    else if (armed.current) {
      armed.current = false
      send({ action: 'replace' })
    }
  }

  return (
    <main className="flex h-screen flex-col gap-3 border bg-background p-3">
      <section aria-label={TEXT.selected} className="flex items-baseline gap-2">
        <h1 className="shrink-0 text-xs font-medium text-muted-foreground">{TEXT.selected}</h1>
        <p className="min-w-0 truncate">{selection}</p>
      </section>

      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          run()
        }}
      >
        <Input
          ref={input}
          aria-label={TEXT.prompt}
          placeholder={TEXT.placeholder}
          value={draft}
          maxLength={MAX_INSTRUCTION_LENGTH}
          disabled={!ready}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button
          type="button"
          size="icon"
          variant={listening ? 'default' : 'outline'}
          aria-label={listening ? TEXT.stop : TEXT.speak}
          disabled={!ready && !listening}
          onClick={() => send({ action: 'listen' })}
        >
          {listening ? <Square /> : <Mic />}
        </Button>
        <Button type="submit" disabled={!canRun}>
          {result === undefined ? TEXT.run : TEXT.again}
        </Button>
      </form>

      <div role="group" aria-label={TEXT.presets} className="flex flex-wrap gap-1.5">
        {EDIT_PRESETS.map(({ label, instruction }) => (
          <Button
            key={label}
            size="xs"
            variant="secondary"
            disabled={!ready}
            onClick={() => runPreset(instruction)}
          >
            {label}
          </Button>
        ))}
      </div>

      {(state === 'rewriting' || result !== undefined) && (
        <section
          aria-label={TEXT.result}
          className="min-h-0 flex-1 overflow-y-auto rounded-lg border p-3"
        >
          {state === 'rewriting' ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : (
            <p className="wrap-anywhere whitespace-pre-wrap select-text">{result}</p>
          )}
        </section>
      )}

      <div className="mt-auto flex items-center gap-2">
        {/* Always mounted: a live region only announces changes to existing content. */}
        <p role="status" aria-live="polite" className="min-w-0 flex-1 text-muted-foreground">
          {message ?? TEXT.states[state]}
        </p>
        <Button variant="outline" onClick={() => send({ action: 'cancel' })}>
          {TEXT.cancel}
        </Button>
        {/* Nothing to confirm before there is a result, so nothing is offered. */}
        {result !== undefined && (
          <>
            <Button
              variant="outline"
              disabled={!hasResult}
              onClick={() => send({ action: 'copy' })}
            >
              {TEXT.copy}
            </Button>
            <Button
              ref={replace}
              disabled={!hasResult}
              onKeyDown={onReplaceKey}
              onKeyUp={onReplaceKey}
              onBlur={() => (armed.current = false)}
              onClick={() => send({ action: 'replace' })}
            >
              {TEXT.replace}
            </Button>
          </>
        )}
      </div>
    </main>
  )
}
