import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import * as AlertDialog from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { useProviders, type ProvidersState } from '@/lib/hooks/use-providers'
import type { ProviderTest, ProviderView } from '@shared/providers'
import { AddProviderDialog, KeyDialog } from './ProviderDialogs'
import { TEXT } from './provider-text'

async function report(change: Promise<boolean>) {
  if (!(await change)) toast.error(TEXT.changeFailed)
}

function status({ enabled, hasKey, last4, devKey }: ProviderView) {
  if (!enabled) return { label: TEXT.status.off, variant: 'outline' as const }
  if (hasKey && last4) return { label: TEXT.status.ready, variant: 'default' as const }
  if (devKey) return { label: TEXT.status.devKey, variant: 'default' as const }
  const label = hasKey ? TEXT.status.unreadable : TEXT.status.noKey
  return { label, variant: 'destructive' as const }
}

function languages({ kind, languages: spoken }: ProviderView) {
  if (kind === 'custom') return TEXT.languages.custom
  return spoken.includes('bn') ? TEXT.languages.both : TEXT.languages.english
}

function testMessage(result: ProviderTest) {
  return result.ok ? TEXT.passed : TEXT.testFailed[result.reason]
}

interface RowProps {
  provider: ProviderView
  state: ProvidersState
  first: boolean
  last: boolean
  onMove: (step: -1 | 1) => void
  onDragStart: () => void
  onDrop: () => void
}

function ProviderRow({ provider, state, first, last, onMove, onDragStart, onDrop }: RowProps) {
  const { id, name, model, endpoint, enabled, hasKey, last4 } = provider
  /** `'running'` while the test is under way. */
  const [test, setTest] = useState<ProviderTest | 'running'>()
  const { label, variant } = status(provider)

  async function runTest() {
    setTest('running')
    const result = await window.kothon.testProvider(id)
    setTest(result.ok ? result.data : { ok: false, reason: 'unknown' })
  }

  /** A result no longer counts once the key has changed. */
  async function saveKey(key: string) {
    const failure = await state.saveKey(id, key)
    if (failure === undefined) setTest(undefined)
    return failure
  }

  return (
    <li
      aria-label={name}
      draggable
      onDragStart={onDragStart}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault()
        onDrop()
      }}
    >
      <Card>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3">
            <GripVertical
              aria-hidden
              className="size-4 shrink-0 cursor-grab text-muted-foreground"
            />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-medium">
                <span className="truncate">{name}</span>
                <Badge variant={variant}>{label}</Badge>
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {[model, endpoint, languages(provider), last4 && TEXT.savedKey(last4)]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={TEXT.moveUp(name)}
              disabled={first}
              onClick={() => onMove(-1)}
            >
              <ArrowUp />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={TEXT.moveDown(name)}
              disabled={last}
              onClick={() => onMove(1)}
            >
              <ArrowDown />
            </Button>
            <Switch
              aria-label={TEXT.enable(name)}
              checked={enabled}
              onCheckedChange={(next) => void report(state.setEnabled(id, next))}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={test === 'running'}
              onClick={() => void runTest()}
            >
              {test === 'running' ? TEXT.testing : TEXT.test}
            </Button>
            <KeyDialog provider={provider} onSave={saveKey} />
            {hasKey && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setTest(undefined)
                  void report(state.deleteKey(id))
                }}
              >
                {TEXT.deleteKey}
              </Button>
            )}
            <AlertDialog.AlertDialog>
              <AlertDialog.AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm">
                  {TEXT.remove}
                </Button>
              </AlertDialog.AlertDialogTrigger>
              <AlertDialog.AlertDialogContent>
                <AlertDialog.AlertDialogHeader>
                  <AlertDialog.AlertDialogTitle>
                    {TEXT.removeTitle(name)}
                  </AlertDialog.AlertDialogTitle>
                  <AlertDialog.AlertDialogDescription>
                    {TEXT.removeDescription}
                  </AlertDialog.AlertDialogDescription>
                </AlertDialog.AlertDialogHeader>
                <AlertDialog.AlertDialogFooter>
                  <AlertDialog.AlertDialogCancel>{TEXT.cancel}</AlertDialog.AlertDialogCancel>
                  <AlertDialog.AlertDialogAction onClick={() => void report(state.remove(id))}>
                    {TEXT.remove}
                  </AlertDialog.AlertDialogAction>
                </AlertDialog.AlertDialogFooter>
              </AlertDialog.AlertDialogContent>
            </AlertDialog.AlertDialog>
            <p
              role="status"
              className={test && test !== 'running' && !test.ok ? 'text-destructive' : undefined}
            >
              {test && test !== 'running' ? testMessage(test) : ''}
            </p>
          </div>
        </CardContent>
      </Card>
    </li>
  )
}

export function ProvidersSettings() {
  const state = useProviders()
  const [dragged, setDragged] = useState<number>()
  const { providers, failed } = state

  if (failed) {
    return (
      <p role="alert" className="text-destructive">
        {TEXT.loadFailed}
      </p>
    )
  }
  if (!providers) return <Skeleton className="h-24 w-full max-w-2xl" />

  function move(from: number, to: number) {
    const ids = (providers ?? []).map(({ id }) => id)
    const [moved] = ids.splice(from, 1)
    if (moved === undefined || from === to) return
    ids.splice(to, 0, moved)
    void report(state.reorder(ids))
  }

  return (
    <div className="max-w-2xl space-y-3">
      <p className="text-muted-foreground">{providers.length > 0 ? TEXT.intro : TEXT.empty}</p>
      <ol aria-label={TEXT.list} className="space-y-2">
        {providers.map((provider, index) => (
          <ProviderRow
            key={provider.id}
            provider={provider}
            state={state}
            first={index === 0}
            last={index === providers.length - 1}
            onMove={(step) => move(index, index + step)}
            onDragStart={() => setDragged(index)}
            onDrop={() => {
              if (dragged !== undefined) move(dragged, index)
              setDragged(undefined)
            }}
          />
        ))}
      </ol>
      <AddProviderDialog providers={providers} onAdd={state.add} />
    </div>
  )
}
