import type { Dictation } from '@shared/history'
import { GEMINI_ID, GEMINI_NAME } from '@shared/constants'
import { Copy, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

const TEXT = {
  copy: 'Copy',
  delete: 'Delete',
  copied: 'Copied to the clipboard',
  copyFailed: 'Could not copy the text',
  deleteFailed: 'Could not delete the dictation',
  languages: { en: 'English', bn: 'Bangla' },
}

async function copy(id: number) {
  const result = await window.kothon.copyDictation(id)
  if (result.ok) toast.success(TEXT.copied)
  else toast.error(TEXT.copyFailed)
}

async function remove(id: number) {
  const result = await window.kothon.deleteDictation(id)
  if (!result.ok) toast.error(TEXT.deleteFailed)
}

/** One saved dictation. `children` are extra actions beside Copy. */
export function DictationCard({
  dictation,
  deletable = false,
  children,
}: {
  dictation: Dictation
  deletable?: boolean
  children?: ReactNode
}) {
  const { id, text, createdAt, providerId, lang } = dictation
  const meta = [
    new Date(createdAt).toLocaleString(),
    // Older dictations can come from another service.
    providerId === GEMINI_ID ? GEMINI_NAME : providerId,
    lang && TEXT.languages[lang],
  ].filter(Boolean)

  return (
    <Card>
      <CardContent className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="whitespace-pre-wrap break-words">{text}</p>
          <p className="text-xs text-muted-foreground">{meta.join(' · ')}</p>
        </div>
        {children}
        <Button variant="ghost" size="icon-sm" aria-label={TEXT.copy} onClick={() => void copy(id)}>
          <Copy />
        </Button>
        {deletable && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={TEXT.delete}
            onClick={() => void remove(id)}
          >
            <Trash2 />
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
