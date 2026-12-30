import { HISTORY_PAGE_SIZE, HISTORY_QUERY_MAX_LENGTH } from '@shared/constants'
import { useState } from 'react'
import { toast } from 'sonner'
import { EmptyState } from '@/components/shell/EmptyState'
import { PAGE_ICONS } from '@/components/shell/page-icons'
import * as AlertDialog from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useHistory } from '@/lib/hooks/use-history'
import { DictationCard } from './DictationCard'

const TEXT = {
  emptyTitle: 'Your library is empty',
  emptyDescription: 'Your dictations will show up here.',
  heading: 'Dictation history',
  search: 'Search history',
  noMatch: 'No dictation matches this search.',
  more: 'Show more',
  clear: 'Clear all',
  confirmTitle: 'Clear the whole history?',
  confirmDescription: 'Every saved dictation is deleted. This cannot be undone.',
  cancel: 'Keep history',
  confirm: 'Delete all',
  loadFailed: 'The history could not be loaded.',
  clearFailed: 'Could not clear the history',
}

async function clearAll() {
  const result = await window.kothon.clearHistory()
  if (!result.ok) toast.error(TEXT.clearFailed)
}

export function LibraryPage() {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(HISTORY_PAGE_SIZE)
  const { page, failed } = useHistory(query, limit)

  if (failed) return <p role="alert">{TEXT.loadFailed}</p>
  if (!page) return null
  // Right after a search is cleared, the page still answers that search.
  if (page.total === 0 && !query && !page.query) {
    return (
      <EmptyState
        icon={PAGE_ICONS.library}
        title={TEXT.emptyTitle}
        description={TEXT.emptyDescription}
      />
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <h2 className="sr-only">{TEXT.heading}</h2>
      <div className="flex gap-2">
        <Input
          type="search"
          value={query}
          maxLength={HISTORY_QUERY_MAX_LENGTH}
          placeholder={TEXT.search}
          aria-label={TEXT.search}
          onChange={(event) => {
            setQuery(event.target.value)
            setLimit(HISTORY_PAGE_SIZE)
          }}
        />
        <AlertDialog.AlertDialog>
          <AlertDialog.AlertDialogTrigger asChild>
            <Button variant="outline">{TEXT.clear}</Button>
          </AlertDialog.AlertDialogTrigger>
          <AlertDialog.AlertDialogContent>
            <AlertDialog.AlertDialogHeader>
              <AlertDialog.AlertDialogTitle>{TEXT.confirmTitle}</AlertDialog.AlertDialogTitle>
              <AlertDialog.AlertDialogDescription>
                {TEXT.confirmDescription}
              </AlertDialog.AlertDialogDescription>
            </AlertDialog.AlertDialogHeader>
            <AlertDialog.AlertDialogFooter>
              <AlertDialog.AlertDialogCancel>{TEXT.cancel}</AlertDialog.AlertDialogCancel>
              <AlertDialog.AlertDialogAction variant="destructive" onClick={() => void clearAll()}>
                {TEXT.confirm}
              </AlertDialog.AlertDialogAction>
            </AlertDialog.AlertDialogFooter>
          </AlertDialog.AlertDialogContent>
        </AlertDialog.AlertDialog>
      </div>
      {page.total === 0 && <p className="text-muted-foreground">{TEXT.noMatch}</p>}
      {page.items.map((dictation) => (
        <DictationCard key={dictation.id} dictation={dictation} deletable />
      ))}
      {page.total > page.items.length && (
        <Button variant="ghost" onClick={() => setLimit(limit + HISTORY_PAGE_SIZE)}>
          {TEXT.more}
        </Button>
      )}
    </div>
  )
}
