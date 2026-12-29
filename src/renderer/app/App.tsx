import { lazy, Suspense, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { APP_NAME } from '@shared/constants'

// Dev server and E2E builds only. A normal build drops the gallery entirely.
const Gallery =
  import.meta.env.DEV || import.meta.env.MODE === 'e2e'
    ? lazy(() => import('@/pages/dev/Gallery'))
    : null

function subscribeToHash(listener: () => void) {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}

export function App() {
  const hash = useSyncExternalStore(subscribeToHash, () => window.location.hash)

  if (Gallery && hash === '#/dev/ui') {
    return (
      <Suspense fallback={<p className="p-6 text-muted-foreground">Loading gallery…</p>}>
        <Gallery />
      </Suspense>
    )
  }

  return (
    <main className="p-6">
      <h1 className="text-2xl font-semibold">{APP_NAME}</h1>
      {Gallery && (
        <Button asChild variant="link" className="px-0">
          <a href="#/dev/ui">Component gallery</a>
        </Button>
      )}
    </main>
  )
}
