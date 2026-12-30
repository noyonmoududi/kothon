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
  gallery: 'Component gallery',
}

export function HomePage({ showGalleryLink }: { showGalleryLink: boolean }) {
  const last = useHistory('', 1).page?.items[0]
  const gallery = showGalleryLink && (
    <Button asChild variant="link">
      <a href="#/dev/ui">{TEXT.gallery}</a>
    </Button>
  )

  if (!last) {
    return (
      <EmptyState icon={HouseIcon} title={TEXT.title} description={TEXT.description}>
        {gallery}
      </EmptyState>
    )
  }
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <h2 className="font-semibold">{TEXT.last}</h2>
      <DictationCard dictation={last} />
      <Button asChild variant="link">
        <a href="#/library">{TEXT.history}</a>
      </Button>
      {gallery}
    </div>
  )
}
