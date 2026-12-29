import { HouseIcon } from 'lucide-react'
import { EmptyState } from '@/components/shell/EmptyState'
import { Button } from '@/components/ui/button'

const TEXT = {
  title: 'Nothing here yet',
  description: 'Your status, quick actions and recent results will show up here.',
  gallery: 'Component gallery',
}

export function HomePage({ showGalleryLink }: { showGalleryLink: boolean }) {
  return (
    <EmptyState icon={HouseIcon} title={TEXT.title} description={TEXT.description}>
      {showGalleryLink && (
        <Button asChild variant="link">
          <a href="#/dev/ui">{TEXT.gallery}</a>
        </Button>
      )}
    </EmptyState>
  )
}
