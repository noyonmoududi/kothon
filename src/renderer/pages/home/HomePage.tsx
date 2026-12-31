import { HouseIcon } from 'lucide-react'
import { EmptyState } from '@/components/shell/EmptyState'
import { ModeSwitcher, type ModeSwitcherProps } from '@/components/shell/ModeSwitcher'
import { Button } from '@/components/ui/button'
import { useHistory } from '@/lib/hooks/use-history'
import { DictationCard } from '@/pages/library/DictationCard'

const TEXT = {
  title: 'Nothing here yet',
  description: 'Your status, quick actions and recent results will show up here.',
  mode: 'Active mode',
  last: 'Last result',
  history: 'View history',
}

export function HomePage({ switcher }: { switcher?: ModeSwitcherProps }) {
  const last = useHistory('', 1).page?.items[0]

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {switcher && (
        <div className="flex items-center justify-between gap-4">
          <span className="font-semibold">{TEXT.mode}</span>
          <ModeSwitcher {...switcher} className="w-56" />
        </div>
      )}
      {last ? (
        <div className="space-y-3">
          <h2 className="font-semibold">{TEXT.last}</h2>
          <DictationCard dictation={last} />
          <Button asChild variant="link">
            <a href="#/library">{TEXT.history}</a>
          </Button>
        </div>
      ) : (
        <EmptyState icon={HouseIcon} title={TEXT.title} description={TEXT.description} />
      )}
    </div>
  )
}
