import { MicIcon, PauseIcon, PlayIcon, SquareIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { clockElapsed, formatClock, isPaused, type RecordingClock } from '@shared/clock'
import { cn } from 'cn'

const TEXT = {
  time: 'Recording time',
  pause: 'Pause',
  resume: 'Resume',
  stop: 'Stop',
}

const TICK_MS = 250

/** The current time, updated while `running`. */
function useNow(running: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setNow(Date.now()), TICK_MS)
    return () => clearInterval(timer)
  }, [running])
  return now
}

export interface ListeningPanelProps {
  clock: RecordingClock
  /** What the panel says, for example "Listening". The caller decides if it is a live region. */
  title: ReactNode
  /** On the right of the title, for example the mode. */
  chips?: ReactNode
  /** The sound, drawn by the caller. */
  wave: ReactNode
  onPause: () => void
  onResume: () => void
  onStop: () => void
  className?: string
}

/** The listening bar of the overlay and of the edit window, so that both look the same. */
export function ListeningPanel(props: ListeningPanelProps) {
  const { clock, title, chips, wave, onPause, onResume, onStop, className } = props
  const paused = isPaused(clock)
  const now = useNow(!paused)

  return (
    <div
      className={cn(
        'flex items-center gap-3 border bg-popover p-3 text-popover-foreground',
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          'flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-deep text-brand-accent',
          paused && 'opacity-60',
        )}
      >
        {paused ? <PauseIcon className="size-5" /> : <MicIcon className="size-5" />}
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2">
          {title}
          <span
            role="timer"
            aria-label={TEXT.time}
            className="font-mono text-sm text-muted-foreground tabular-nums"
          >
            {formatClock(clockElapsed(clock, now))}
          </span>
          {chips && <div className="ml-auto flex gap-1">{chips}</div>}
        </div>
        <div className={cn('h-6', paused && 'opacity-40')}>{wave}</div>
      </div>
      <div className="flex shrink-0 gap-1.5">
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="rounded-full"
          aria-label={paused ? TEXT.resume : TEXT.pause}
          onClick={paused ? onResume : onPause}
        >
          {paused ? <PlayIcon /> : <PauseIcon />}
        </Button>
        <Button
          type="button"
          size="icon"
          className="rounded-full"
          aria-label={TEXT.stop}
          onClick={onStop}
        >
          <SquareIcon />
        </Button>
      </div>
    </div>
  )
}

const HEIGHTS = [30, 55, 80, 45, 95, 60, 35, 70, 50, 90, 40, 65, 85, 35, 60, 75, 45, 95, 55, 30]

/** A moving stand-in for the waveform, for windows that cannot hear the microphone. */
export function IdleWave({ paused }: { paused: boolean }) {
  return (
    <span aria-hidden className="flex h-6 items-center gap-1 text-brand">
      {HEIGHTS.map((height, index) => (
        <span
          key={index}
          className={cn('w-1 rounded-full bg-current', !paused && 'animate-pulse')}
          style={{
            height: `${paused ? 15 : height}%`,
            animationDelay: `${(index % 7) * 110}ms`,
          }}
        />
      ))}
    </span>
  )
}
