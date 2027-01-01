import { ErrorBoundary } from '@/components/shell/ErrorBoundary'
import { useHash } from '@/lib/route'
import { Shell } from './Shell'

export function App() {
  const hash = useHash()

  return (
    <ErrorBoundary>
      <Shell hash={hash} />
    </ErrorBoundary>
  )
}
