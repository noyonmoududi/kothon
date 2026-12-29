import { useSyncExternalStore } from 'react'
import { PAGES, type PageId } from '@shared/pages'

function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}

export function useHash(): string {
  return useSyncExternalStore(subscribe, () => window.location.hash)
}

export function navigate(page: PageId): void {
  window.location.hash = `#/${page}`
}

/** Unknown and empty routes show Home. */
export function pageFromHash(hash: string): (typeof PAGES)[number] {
  return PAGES.find((page) => hash === `#/${page.id}`) ?? PAGES[0]
}
