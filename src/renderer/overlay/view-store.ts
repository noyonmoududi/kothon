import type { OverlayView } from '@shared/overlay'
import { useSyncExternalStore } from 'react'

let view: OverlayView = null
const listeners = new Set<() => void>()

// Subscribed on import, before the first render, so no state sent at startup is missed.
window.kothon.onOverlayState((next) => {
  view = next
  listeners.forEach((listener) => listener())
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useOverlayView = (): OverlayView => useSyncExternalStore(subscribe, () => view)
