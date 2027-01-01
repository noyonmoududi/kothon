import type { EditView } from '@shared/edit'
import { useSyncExternalStore } from 'react'

let view: EditView | undefined
const listeners = new Set<() => void>()

// Subscribed on import, before the first render, so the first view is not missed.
window.kothon.onEditView((next) => {
  view = next
  listeners.forEach((listener) => listener())
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useEditView = (): EditView | undefined => useSyncExternalStore(subscribe, () => view)
