import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark' | 'system'

const systemDark = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()
let theme: Theme = 'system'

function apply() {
  const dark = theme === 'dark' || (theme === 'system' && systemDark.matches)
  document.documentElement.classList.toggle('dark', dark)
}

/** Manual override of the system theme. Not persisted until Settings exists. */
export function setTheme(next: Theme) {
  theme = next
  apply()
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () => theme)
}

/** Call once per window before rendering. Returns the cleanup. */
export function followSystemTheme(): () => void {
  apply()
  systemDark.addEventListener('change', apply)
  return () => systemDark.removeEventListener('change', apply)
}
