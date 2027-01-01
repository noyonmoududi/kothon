import {
  AlertCircleIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  MicIcon,
  PencilIcon,
  RotateCcwIcon,
  SquareIcon,
  XIcon,
} from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { IdleWave, ListeningPanel } from '@/components/ListeningPanel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { MAX_INSTRUCTION_LENGTH } from '@shared/constants'
import { isPaused } from '@shared/clock'
import { cn } from 'cn'
import { EDIT_PRESETS, type EditAction, type EditView } from '@shared/edit'
import { useEditView } from './view-store'

const TEXT = {
  title: 'Editing selected text',
  selected: 'Selected text',
  showAll: 'Show all',
  showLess: 'Show less',
  editPrompts: 'Edit prompts',
  close: 'Close',
  prompt: 'What should change?',
  placeholder: 'Type a prompt, or speak it',
  presets: 'Ready-made prompts',
  speak: 'Speak the prompt',
  stop: 'Stop listening',
  run: 'Go',
  listeningTitle: 'Say what to change',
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
  const clock = view.clock ?? { elapsedMs: 0, since: null }
  const [draft, setDraft] = useState(view.instruction)
  const [seenSpoken, setSeenSpoken] = useState(spoken)
  const [expanded, setExpanded] = useState(false)
  const prompts = view.prompts ?? EDIT_PRESETS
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
    <main className="flex h-screen flex-col gap-2.5 border bg-background p-3">
      <header className="flex items-center justify-between pl-1 text-xs text-muted-foreground">
        <span>{TEXT.title}</span>
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          aria-label={TEXT.close}
          className="rounded-full"
          onClick={() => send({ action: 'cancel' })}
        >
          <XIcon />
        </Button>
      </header>

      <section aria-label={TEXT.selected} className="max-w-[94%] self-start">
        <div className="rounded-2xl rounded-bl-sm bg-secondary px-3.5 py-2">
          <p
            className={cn(
              'wrap-anywhere whitespace-pre-wrap',
              expanded ? 'max-h-28 overflow-y-auto' : 'line-clamp-2',
            )}
          >
            {selection}
          </p>
          {selection.length > 90 && (
            <button
              type="button"
              className="mt-0.5 inline-flex items-center gap-0.5 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? TEXT.showLess : TEXT.showAll}
              {expanded ? (
                <ChevronUpIcon className="size-3" />
              ) : (
                <ChevronDownIcon className="size-3" />
              )}
            </button>
          )}
        </div>
      </section>

      <form
        className="flex items-center gap-2"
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
          className="h-10 rounded-full px-4"
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button
          type="button"
          size="icon"
          variant={listening ? 'default' : 'outline'}
          aria-label={listening ? TEXT.stop : TEXT.speak}
          disabled={!ready && !listening}
          className={cn('size-10 shrink-0 rounded-full', listening && 'animate-pulse')}
          onClick={() => send({ action: 'listen' })}
        >
          {listening ? <SquareIcon /> : <MicIcon />}
        </Button>
        <Button
          type="submit"
          size="icon"
          aria-label={result === undefined ? TEXT.run : TEXT.again}
          disabled={!canRun}
          className="size-10 shrink-0 rounded-full"
        >
          {result === undefined ? <ArrowUpIcon /> : <RotateCcwIcon />}
        </Button>
      </form>

      {listening ? (
        <ListeningPanel
          className="rounded-2xl"
          clock={clock}
          title={<p className="font-medium">{TEXT.listeningTitle}</p>}
          wave={<IdleWave paused={isPaused(clock)} />}
          onPause={() => send({ action: 'pause' })}
          onResume={() => send({ action: 'resume' })}
          onStop={() => send({ action: 'listen' })}
        />
      ) : (
        <div role="group" aria-label={TEXT.presets} className="flex flex-wrap gap-1.5">
          {prompts.map(({ label, instruction }) => (
            <Button
              key={label}
              size="xs"
              variant="secondary"
              disabled={!ready}
              className="rounded-full"
              onClick={() => runPreset(instruction)}
            >
              {label}
            </Button>
          ))}
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="rounded-full border border-dashed"
            onClick={() => send({ action: 'settings' })}
          >
            <PencilIcon />
            {TEXT.editPrompts}
          </Button>
        </div>
      )}

      {(state === 'rewriting' || result !== undefined) && (
        <section
          aria-label={TEXT.result}
          className="min-h-0 flex-1 self-end overflow-y-auto rounded-2xl rounded-tr-sm bg-accent px-3.5 py-2.5"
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
        <p
          role="status"
          aria-live="polite"
          className={cn(
            'min-w-0 flex-1 text-muted-foreground',
            message &&
              'flex items-center gap-1.5 rounded-xl bg-secondary px-3 py-1.5 text-foreground',
          )}
        >
          {message && <AlertCircleIcon aria-hidden className="size-4 shrink-0 text-destructive" />}
          {message ?? TEXT.states[state]}
        </p>
        <Button
          variant="outline"
          className="rounded-full"
          onClick={() => send({ action: 'cancel' })}
        >
          {TEXT.cancel}
        </Button>
        {/* Nothing to confirm before there is a result, so nothing is offered. */}
        {result !== undefined && (
          <>
            <Button
              variant="outline"
              className="rounded-full"
              disabled={!hasResult}
              onClick={() => send({ action: 'copy' })}
            >
              {TEXT.copy}
            </Button>
            <Button
              ref={replace}
              className="rounded-full px-5"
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
