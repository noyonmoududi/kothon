import { Mic } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useAnalyser } from './recorder-store'
import { useOverlayView } from './view-store'
import { Waveform } from './Waveform'

const TEXT = {
  starting: 'Starting microphone',
  states: { listening: 'Listening', processing: 'Processing', done: 'Done', error: 'Error' },
  // TODO(P05-F01): show the active mode, language and provider.
  chips: ['Dictation', 'Auto', 'Provider'],
}

export function Overlay() {
  const view = useOverlayView()
  const analyser = useAnalyser()
  // Speech is only heard once the microphone is open, so do not invite it earlier.
  const starting = view?.state === 'listening' && !analyser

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
              {TEXT.chips.map((chip) => (
                <Badge key={chip} variant="secondary">
                  {chip}
                </Badge>
              ))}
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
      </div>
    </div>
  )
}
