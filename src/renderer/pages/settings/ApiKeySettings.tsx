import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import type { ConnectionTest, FailureKind } from '@shared/gemini'
import { apiKeySchema, type KeyStatus } from '@shared/secrets'

const TEXT = {
  title: 'Gemini',
  intro: 'Kothon uses your Gemini API key for speech to text, AI modes and editing.',
  hint: 'Your key is encrypted for your Windows account and never shown again.',
  savedKey: (last4: string) => `Saved key ends in ${last4}`,
  status: { ready: 'Ready', noKey: 'No key', unreadable: 'Key unreadable' },
  key: 'API key',
  save: 'Save key',
  replace: 'Replace key',
  test: 'Test',
  testing: 'Testing…',
  delete: 'Delete key',
  deleteFailed: 'The key could not be deleted. Try again.',
  loadFailed: 'The key could not be checked. Restart Kothon to try again.',
  invalid: 'Enter the full key, at least 8 characters, without spaces or curly quotes.',
  saveFailed: 'It could not be saved. Try again.',
  passed: 'The connection works.',
  testFailed: {
    no_key: 'Add a key first.',
    auth: 'Authentication error: Gemini refused the API key.',
    model: 'Model error: Gemini rejected the model name. Check Models.',
    timeout: 'Timeout: Gemini did not answer in time.',
    rate_limit: 'Rate limit: the Gemini limit is reached. Try again later.',
    cancelled: 'The test was cancelled.',
    unknown: 'Failed: check the internet connection and the model name.',
  } satisfies Record<FailureKind, string>,
}

function badge({ hasKey, last4 }: KeyStatus) {
  if (hasKey && last4) return { label: TEXT.status.ready, variant: 'default' as const }
  const label = hasKey ? TEXT.status.unreadable : TEXT.status.noKey
  return { label, variant: 'destructive' as const }
}

/** The saved key never comes here: the field only takes a new one. */
export function ApiKeySettings() {
  const [status, setStatus] = useState<KeyStatus>()
  const [loadFailed, setLoadFailed] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  /** `'running'` while the test is under way. */
  const [test, setTest] = useState<ConnectionTest | 'running'>()

  const load = useCallback(
    () =>
      window.kothon.getKeyStatus().then((result) => {
        if (result.ok) setStatus(result.data)
        else setLoadFailed(true)
      }),
    [],
  )
  useEffect(() => void load(), [load])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const key = String(new FormData(form).get('key') ?? '').trim()
    if (!apiKeySchema.safeParse(key).success) return setError(TEXT.invalid)
    setError('')
    setSaving(true)
    const result = await window.kothon.setKey(key)
    setSaving(false)
    if (!result.ok) return setError(TEXT.saveFailed)
    if (!result.data.saved) return setError(result.data.explanation)
    form.reset()
    // A result no longer counts once the key has changed.
    setTest(undefined)
    setStatus(result.data.status)
  }

  async function remove() {
    const result = await window.kothon.deleteKey()
    if (!result.ok) return void toast.error(TEXT.deleteFailed)
    setTest(undefined)
    setStatus(result.data)
  }

  async function runTest() {
    setTest('running')
    const result = await window.kothon.testConnection()
    setTest(result.ok ? result.data : { ok: false, reason: 'unknown' })
  }

  if (loadFailed) {
    return (
      <p role="alert" className="text-destructive">
        {TEXT.loadFailed}
      </p>
    )
  }
  if (!status) return <Skeleton className="h-24 w-full max-w-2xl" />

  const { label, variant } = badge(status)
  const result = test === 'running' ? undefined : test
  return (
    <div className="max-w-2xl space-y-3">
      <p className="text-muted-foreground">{TEXT.intro}</p>
      <Card>
        <CardContent className="space-y-3">
          <div>
            <p className="flex items-center gap-2 font-medium">
              {TEXT.title}
              <Badge variant={variant}>{label}</Badge>
            </p>
            {status.last4 && (
              <p className="text-xs text-muted-foreground">{TEXT.savedKey(status.last4)}</p>
            )}
          </div>
          <form className="space-y-1.5" onSubmit={(event) => void save(event)}>
            <Label htmlFor="key">{TEXT.key}</Label>
            <div className="flex items-center gap-2">
              <Input id="key" name="key" type="password" autoComplete="off" spellCheck={false} />
              <Button type="submit" disabled={saving}>
                {status.hasKey ? TEXT.replace : TEXT.save}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">{TEXT.hint}</p>
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
          </form>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={test === 'running'}
              onClick={() => void runTest()}
            >
              {test === 'running' ? TEXT.testing : TEXT.test}
            </Button>
            {status.hasKey && (
              <Button variant="ghost" size="sm" onClick={() => void remove()}>
                {TEXT.delete}
              </Button>
            )}
            <p role="status" className={result && !result.ok ? 'text-destructive' : undefined}>
              {result && (result.ok ? TEXT.passed : TEXT.testFailed[result.reason])}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
