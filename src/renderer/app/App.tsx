import { lazy, Suspense } from 'react'
import { ErrorBoundary } from '@/components/shell/ErrorBoundary'
import { useHash } from '@/lib/route'
import { Shell } from './Shell'

// Dev server and E2E builds only. A normal build drops the gallery entirely.
const Gallery =
  import.meta.env.DEV || import.meta.env.MODE === 'e2e'
    ? lazy(() => import('@/pages/dev/Gallery'))
    : null

export function App() {
  const hash = useHash()

  return (
    <ErrorBoundary>
      {Gallery && hash === '#/dev/ui' ? (
        <Suspense fallback={<p className="p-6 text-muted-foreground">Loading gallery…</p>}>
          <Gallery />
        </Suspense>
      ) : (
        <Shell hash={hash} showGalleryLink={Gallery !== null} />
      )}
    </ErrorBoundary>
  )
}
