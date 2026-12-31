import { Mic } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAnalyser } from './recorder-store'
import { useOverlayView } from './view-store'
import { MODE_NAMES } from '@shared/modes'
import { Waveform } from './Waveform'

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

  return (
    <div className="flex h-screen items-end justify-center p-2">
      <div className="flex w-full items-center gap-3 rounded-full border bg-popover py-3 pr-5 pl-3 text-popover-foreground">
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-accent-cyan text-brand-foreground"
        >
          <Mic className="size-5" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            {/* Always mounted: a live region only announces changes to existing content. */}
            <p role="status" aria-live="polite" className="font-medium">
              {view && (starting ? TEXT.starting : TEXT.states[view.state])}
              {view?.message && <span className="sr-only">. {view.message}</span>}
            </p>
            <div className="ml-auto flex gap-1">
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
            </div>
          </div>
          {view?.state === 'listening' && analyser ? (
            <Waveform analyser={analyser} />
          ) : (
            <p aria-hidden className="line-clamp-2 min-h-5 text-muted-foreground">
              {view?.message}
            </p>
          )}
        </div>
        {view?.state === 'processing' && action('cancel', TEXT.cancel)}
        {view?.retry && (
          <>
            {action('retry', TEXT.retry)}
            {action('cancel', TEXT.dismiss)}
          </>
        )}
      </div>
    </div>
  )
}
