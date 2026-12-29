import type { GlobalShortcut } from 'electron'

export const hotkeyConflictMessage = (accelerator: string) =>
  `The hotkey ${accelerator.replace('Control', 'Ctrl')} is already in use by another app. ` +
  'Close that app, then choose Pause hotkey and Resume hotkey from the tray menu.'

export interface HotkeyDeps {
  shortcut: Pick<GlobalShortcut, 'register' | 'unregister'>
  onPress: () => void
  /** The key could not be registered, usually because another app holds it. */
  onConflict: (accelerator: string) => void
}

export function createHotkeyService(deps: HotkeyDeps) {
  let wanted: string | undefined
  let registered: string | undefined
  let paused = false

  function unregister(): void {
    if (registered) deps.shortcut.unregister(registered)
    registered = undefined
  }

  function register(): void {
    if (paused || !wanted || registered === wanted) return
    unregister()
    let ok: boolean
    try {
      ok = deps.shortcut.register(wanted, deps.onPress)
    } catch {
      ok = false
    }
    if (ok) registered = wanted
    else deps.onConflict(wanted)
  }

  return {
    apply(accelerator: string): void {
      if (accelerator === wanted) return
      unregister()
      wanted = accelerator
      register()
    },
    /** A paused hotkey is released, so the key reaches other apps again. */
    setPaused(next: boolean): void {
      paused = next
      if (paused) unregister()
      else register()
    },
    destroy: unregister,
  }
}
