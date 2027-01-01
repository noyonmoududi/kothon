import {
  ArrowRightIcon,
  BriefcaseIcon,
  GlobeIcon,
  LanguagesIcon,
  MicIcon,
  SparklesIcon,
  type LucideIcon,
} from 'lucide-react'
import type { ModeSwitcherProps } from '@/components/shell/ModeSwitcher'
import { Button } from '@/components/ui/button'
import { useHistory } from '@/lib/hooks/use-history'
import { cn } from 'cn'
import { DictationCard } from '@/pages/library/DictationCard'
import { hotkeyLabel } from '@shared/hotkey'
import { MODE_DESCRIPTIONS, MODE_EXAMPLES, MODE_IDS, MODE_NAMES, type ModeId } from '@shared/modes'

const TEXT = {
  title: 'Ready when you are',
  subtitle: 'Speak in any app. Kothon types it for you.',
  press: 'Press',
  start: 'and start speaking',
  hint: 'Your words land wherever your cursor is. Bangla, English, or both in one sentence.',
  modes: 'Choose how Kothon writes',
  modeGroup: 'Mode',
  active: 'Active',
  say: 'You say',
  types: 'Kothon types',
  recent: 'Recent',
  empty: 'Your latest dictations will show up here.',
  history: 'View history',
}

const MODE_ICONS: Record<ModeId, LucideIcon> = {
  dictation: MicIcon,
  'smart-english': SparklesIcon,
  professional: BriefcaseIcon,
  'bangla-english': LanguagesIcon,
  translate: GlobeIcon,
}

const WAVE = [3, 5, 8, 6, 10, 7, 4, 9, 12, 8, 5, 10, 7, 4, 8, 11, 6, 3, 7, 9, 5, 8, 4, 6]

export function HomePage({
  switcher,
  hotkey,
}: {
  switcher?: ModeSwitcherProps
  /** An accelerator such as `Control+F9`. Missing until the settings are loaded. */
  hotkey?: string
}) {
  const recent = useHistory('', 3).page?.items ?? []
  const example = MODE_EXAMPLES[switcher?.mode ?? 'dictation']

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{TEXT.title}</h2>
        <p className="mt-1 text-muted-foreground">{TEXT.subtitle}</p>
      </div>

      <section className="flex items-center justify-between gap-8 rounded-2xl bg-brand-deep p-7 text-brand-foreground">
        <div className="max-w-md space-y-3">
          <p className="flex flex-wrap items-center gap-2 text-2xl leading-tight font-semibold">
            {TEXT.press}
            {hotkey &&
              hotkeyLabel(hotkey)
                .split('+')
                .map((key) => (
                  <kbd
                    key={key}
                    className="rounded-lg bg-background px-2.5 py-0.5 text-xl text-foreground shadow-sm"
                  >
                    {key}
                  </kbd>
                ))}
            {TEXT.start}
          </p>
          <p className="leading-relaxed opacity-80">{TEXT.hint}</p>
        </div>
        <div
          aria-hidden
          className="hidden h-28 flex-1 items-center justify-center gap-1 rounded-xl bg-brand/30 px-5 md:flex"
        >
          {WAVE.map((height, index) => (
            <span
              key={index}
              className="w-1 rounded-full bg-brand-accent"
              style={{ height: `${height * 6}px` }}
            />
          ))}
        </div>
      </section>

      {switcher && (
        <section className="space-y-3">
          <h3 className="font-semibold">{TEXT.modes}</h3>
          <div
            role="radiogroup"
            aria-label={TEXT.modeGroup}
            className="grid grid-cols-2 gap-3 lg:grid-cols-5"
          >
            {MODE_IDS.map((id) => {
              const Icon = MODE_ICONS[id]
              const active = id === switcher.mode
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => switcher.onModeChange(id)}
                  className={cn(
                    'flex min-h-28 flex-col items-start gap-2 rounded-xl border bg-card p-3.5 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                    active && 'border-2 border-brand bg-accent p-[13px]',
                  )}
                >
                  <span className="flex w-full items-center justify-between">
                    <span
                      className={cn(
                        'flex size-8 items-center justify-center rounded-lg bg-secondary text-brand',
                        active && 'bg-brand text-brand-foreground',
                      )}
                    >
                      <Icon className="size-4" aria-hidden />
                    </span>
                    {active && (
                      <span className="text-xs font-semibold text-brand">{TEXT.active}</span>
                    )}
                  </span>
                  <span className="font-semibold">{MODE_NAMES[id]}</span>
                  <span className="text-xs leading-snug text-muted-foreground">
                    {MODE_DESCRIPTIONS[id]}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="flex items-center gap-4 rounded-xl border bg-card px-4 py-3.5">
            <span className="text-xs font-semibold text-muted-foreground">{TEXT.say}</span>
            <span className="min-w-0 flex-1">{example.say}</span>
            <ArrowRightIcon className="size-4 shrink-0 text-brand" aria-hidden />
            <span className="text-xs font-semibold text-brand">{TEXT.types}</span>
            <span className="min-w-0 flex-1 font-semibold">{example.types}</span>
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h3 className="font-semibold">{TEXT.recent}</h3>
          <Button asChild variant="link" size="sm">
            <a href="#/library">{TEXT.history}</a>
          </Button>
        </div>
        {recent.length > 0 ? (
          recent.map((dictation) => <DictationCard key={dictation.id} dictation={dictation} />)
        ) : (
          <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            {TEXT.empty}
          </p>
        )}
      </section>
    </div>
  )
}
