import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import * as Dialog from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import * as Select from '@/components/ui/select'
import { PROVIDER_NAMES } from '@shared/constants'
import {
  BUILTIN_KINDS,
  endpointSchema,
  type AddProviderRequest,
  type ProviderKind,
  type ProviderView,
} from '@shared/providers'
import { apiKeySchema } from '@shared/secrets'
import { TEXT } from './provider-text'

/** Resolves to why nothing was saved, `''` if unknown, or undefined on success. */
type Save<T> = (value: T) => Promise<string | undefined>

function Field({
  id,
  label,
  hint,
  ...input
}: React.ComponentProps<typeof Input> & { id: string; label: string; hint?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} autoComplete="off" spellCheck={false} {...input} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function FormError({ message }: { message: string }) {
  if (!message) return null
  return (
    <p role="alert" className="text-destructive">
      {message}
    </p>
  )
}

function Footer({ busy, onCancel }: { busy: boolean; onCancel: () => void }) {
  return (
    <Dialog.DialogFooter>
      <Button type="button" variant="outline" onClick={onCancel}>
        {TEXT.cancel}
      </Button>
      <Button type="submit" disabled={busy}>
        {TEXT.save}
      </Button>
    </Dialog.DialogFooter>
  )
}

/** Unmounted when the dialog closes, so what was typed does not outlive it. */
function AddForm({
  providers,
  onAdd,
  onClose,
}: {
  providers: ProviderView[]
  onAdd: Save<AddProviderRequest>
  onClose: () => void
}) {
  const kinds: ProviderKind[] = [
    ...BUILTIN_KINDS.filter((kind) => !providers.some(({ id }) => id === kind)),
    'custom',
  ]
  const [kind, setKind] = useState<ProviderKind>(kinds[0] ?? 'custom')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? '').trim()
    const key = value('key')

    let request: AddProviderRequest
    if (kind === 'custom') {
      const name = value('name')
      const endpoint = value('endpoint')
      const model = value('model')
      if (!name) return setError(TEXT.errors.name)
      if (!endpointSchema.safeParse(endpoint).success) return setError(TEXT.errors.endpoint)
      if (!model) return setError(TEXT.errors.model)
      if (!apiKeySchema.safeParse(key).success) return setError(TEXT.errors.key)
      request = { kind, name, endpoint, model, key }
    } else {
      // A built-in provider can be added first and given its key later.
      if (key && !apiKeySchema.safeParse(key).success) return setError(TEXT.errors.key)
      request = { kind, ...(key && { key }) }
    }

    setBusy(true)
    const failure = await onAdd(request)
    setBusy(false)
    if (failure === undefined) onClose()
    else setError(failure || TEXT.errors.save)
  }

  return (
    <form className="space-y-3" onSubmit={(event) => void submit(event)}>
      <div className="space-y-1.5">
        <Label htmlFor="kind">{TEXT.type}</Label>
        <Select.Select value={kind} onValueChange={(next) => setKind(next as ProviderKind)}>
          <Select.SelectTrigger id="kind" className="w-full">
            <Select.SelectValue />
          </Select.SelectTrigger>
          <Select.SelectContent>
            {kinds.map((each) => (
              <Select.SelectItem key={each} value={each}>
                {PROVIDER_NAMES[each] ?? TEXT.custom}
              </Select.SelectItem>
            ))}
          </Select.SelectContent>
        </Select.Select>
      </div>
      {kind === 'custom' && (
        <>
          <Field id="name" label={TEXT.name} maxLength={40} />
          <Field id="endpoint" label={TEXT.endpoint} hint={TEXT.endpointHint} />
          <Field id="model" label={TEXT.model} />
        </>
      )}
      <Field id="key" label={TEXT.key} type="password" />
      <FormError message={error} />
      <Footer busy={busy} onCancel={onClose} />
    </form>
  )
}

export function AddProviderDialog({
  providers,
  onAdd,
}: {
  providers: ProviderView[]
  onAdd: Save<AddProviderRequest>
}) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog.Dialog open={open} onOpenChange={setOpen}>
      <Dialog.DialogTrigger asChild>
        <Button>{TEXT.add}</Button>
      </Dialog.DialogTrigger>
      <Dialog.DialogContent>
        <Dialog.DialogHeader>
          <Dialog.DialogTitle>{TEXT.addTitle}</Dialog.DialogTitle>
          <Dialog.DialogDescription>{TEXT.addDescription}</Dialog.DialogDescription>
        </Dialog.DialogHeader>
        <AddForm providers={providers} onAdd={onAdd} onClose={() => setOpen(false)} />
      </Dialog.DialogContent>
    </Dialog.Dialog>
  )
}

/** The field starts empty: a saved key is never sent here. */
function KeyForm({
  last4,
  onSave,
  onClose,
}: {
  last4?: string
  onSave: Save<string>
  onClose: () => void
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const key = String(new FormData(event.currentTarget).get('key') ?? '').trim()
    if (!apiKeySchema.safeParse(key).success) return setError(TEXT.errors.key)
    setBusy(true)
    const failure = await onSave(key)
    setBusy(false)
    if (failure === undefined) onClose()
    else setError(failure || TEXT.errors.save)
  }

  return (
    <form className="space-y-3" onSubmit={(event) => void submit(event)}>
      <Field
        id="key"
        label={TEXT.key}
        type="password"
        {...(last4 && { hint: TEXT.savedKey(last4) })}
      />
      <FormError message={error} />
      <Footer busy={busy} onCancel={onClose} />
    </form>
  )
}

export function KeyDialog({
  provider: { name, hasKey, last4 },
  onSave,
}: {
  provider: ProviderView
  onSave: Save<string>
}) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog.Dialog open={open} onOpenChange={setOpen}>
      <Dialog.DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {hasKey ? TEXT.replaceKey : TEXT.setKey}
        </Button>
      </Dialog.DialogTrigger>
      <Dialog.DialogContent>
        <Dialog.DialogHeader>
          <Dialog.DialogTitle>{TEXT.keyTitle(name)}</Dialog.DialogTitle>
          <Dialog.DialogDescription>{TEXT.addDescription}</Dialog.DialogDescription>
        </Dialog.DialogHeader>
        <KeyForm {...(last4 && { last4 })} onSave={onSave} onClose={() => setOpen(false)} />
      </Dialog.DialogContent>
    </Dialog.Dialog>
  )
}
