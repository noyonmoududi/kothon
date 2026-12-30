import { HouseIcon } from 'lucide-react'
import { EmptyState } from '@/components/shell/EmptyState'
import { Button } from '@/components/ui/button'
import { useHistory } from '@/lib/hooks/use-history'
import { DictationCard } from '@/pages/library/DictationCard'

const TEXT = {
  title: 'Nothing here yet',
  description: 'Your status, quick actions and recent results will show up here.',
  last: 'Last result',
  history: 'View history',
}

export function HomePage() {
  const last = useHistory('', 1).page?.items[0]

  if (!last) {
    return <EmptyState icon={HouseIcon} title={TEXT.title} description={TEXT.description} />
  }
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <h2 className="font-semibold">{TEXT.last}</h2>
      <DictationCard dictation={last} />
      <Button asChild variant="link">
        <a href="#/library">{TEXT.history}</a>
      </Button>
    </div>
  )
}
