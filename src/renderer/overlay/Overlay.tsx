import { AlertCircleIcon, CheckIcon, Loader2Icon, MicIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ListeningPanel } from '@/components/ListeningPanel'
import { useAnalyser } from './recorder-store'
import { useOverlayView } from './view-store'
import { MODE_NAMES } from '@shared/modes'
import { Waveform } from './Waveform'
import { cn } from 'cn'

const TEXT = {
  starting: 'Starting microphone',
  states: { listening: 'Listening', processing: 'Processing', done: 'Done', error: 'Error' },
  switchMode: (mode: string) => `Mode: ${mode}. Switch to the next mode`,
  auto: 'Auto',
  cancel: 'Cancel',
  retry: 'Retry',
  dismiss: 'Dismiss',
}

export function Overlay() {
  const view = useOverlayView()
  const analyser = useAnalyser()
  // Speech is only heard once the microphone is open, so do not invite it earlier.
  const starting = view?.state === 'listening' && !analyser
  const mode = MODE_NAMES[view?.mode ?? 'dictation']
  const chips = [view?.language ?? TEXT.auto, view?.provider]
  const action = (name: 'retry' | 'cancel', label: string) => (
    <Button size="sm" variant="outline" onClick={() => void window.kothon.overlayAction(name)}>
      {label}
    </Button>
  )

  const status = (
    <p role="status" aria-live="polite" className="font-medium">
      {view && (starting ? TEXT.starting : TEXT.states[view.state])}
      {view?.message && <span className="sr-only">. {view.message}</span>}
    </p>
  )
  const badges = (
    <>
      {/* Only while listening: once processing starts, the mode is already in use. */}
      {view?.state === 'listening' ? (
        <Badge asChild variant="secondary">
          <button
            type="button"
            aria-label={TEXT.switchMode(mode)}
            onClick={() => void window.kothon.overlayAction('next-mode')}
          >
            {mode}
          </button>
        </Badge>
      ) : (
        <Badge variant="secondary">{mode}</Badge>
      )}
      {chips.map(
        (chip) =>
          chip && (
            <Badge key={chip} variant="secondary">
              {chip}
            </Badge>
          ),
      )}
    </>
  )

  return (
    <div className="flex h-screen items-end justify-center p-2">
      {view?.state === 'listening' ? (
        <ListeningPanel
          className="w-full rounded-full py-3 pr-4 pl-3"
          clock={view.clock ?? { elapsedMs: 0, since: null }}
          title={status}
          chips={badges}
          wave={analyser ? <Waveform analyser={analyser} /> : null}
          onPause={() => void window.kothon.overlayAction('pause')}
          onResume={() => void window.kothon.overlayAction('resume')}
          onStop={() => void window.kothon.overlayAction('stop')}
        />
      ) : (
        <div className="flex w-full items-center gap-3 rounded-full border bg-popover py-3 pr-5 pl-3 text-popover-foreground">
          <span
            aria-hidden
            className={cn(
              'flex size-11 shrink-0 items-center justify-center rounded-full',
              view?.state === 'error'
                ? 'bg-destructive text-primary-foreground'
                : 'bg-brand-deep text-brand-accent',
            )}
          >
            {view?.state === 'processing' ? (
              <Loader2Icon className="size-5 animate-spin" />
            ) : view?.state === 'done' ? (
              <CheckIcon className="size-5" />
            ) : view?.state === 'error' ? (
              <AlertCircleIcon className="size-5" />
            ) : (
              <MicIcon className="size-5" />
            )}
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              {status}
              <div className="ml-auto flex gap-1">{badges}</div>
            </div>
            <p aria-hidden className="line-clamp-2 min-h-5 text-muted-foreground">
              {view?.message}
            </p>
          </div>
          {view?.state === 'processing' && action('cancel', TEXT.cancel)}
          {view?.retry && (
            <>
              {action('retry', TEXT.retry)}
              {action('cancel', TEXT.dismiss)}
            </>
          )}
        </div>
      )}
    </div>
  )
}
