import { parseAccelerator, virtualKey } from '@shared/hotkey'
import { MODE_IDS, type ModeId } from '@shared/modes'
import type { Settings } from '@shared/schemas'
import type { GlobalShortcut } from 'electron'

export interface ModeHotkeyDeps {
  shortcut: Pick<GlobalShortcut, 'register' | 'unregister'>
  isKeyDown: (virtualKey: number) => boolean
  onPress: (mode: ModeId) => void
  /** Another app holds the key. */
  onConflict: (accelerator: string) => void
}

/** How often a key still held after recording it is checked for release. */
const RELEASE_POLL_MS = 30

/** The keys that switch mode. Only a press matters, so no key hook is needed. */
export function createModeHotkeys(deps: ModeHotkeyDeps) {
  const { shortcut, isKeyDown, onPress, onConflict } = deps
  let wanted: Settings['modeHotkeys'] = {}
  const registered = new Set<string>()
  let paused = false
  let capturing = false
  let waiting: ReturnType<typeof setTimeout> | undefined

  function release(): void {
    clearTimeout(waiting)
    for (const accelerator of registered) shortcut.unregister(accelerator)
    registered.clear()
  }

  function register(accelerator: string, run: () => void): boolean {
    try {
      return shortcut.register(accelerator, run)
    } catch {
      return false
    }
  }

  function activate(): void {
    release()
    if (paused || capturing) return
    for (const mode of MODE_IDS) {
      const accelerator = wanted[mode]
      if (!accelerator) continue
      if (register(accelerator, () => onPress(mode))) registered.add(accelerator)
      else onConflict(accelerator)
    }
  }

  /** The recorded keys are often still down, and Windows repeats them: that is no press. */
  function activateWhenReleased(): void {
    clearTimeout(waiting)
    const held = Object.values(wanted).some((accelerator) =>
      isKeyDown(virtualKey(parseAccelerator(accelerator)?.key ?? '')),
    )
    if (held) waiting = setTimeout(activateWhenReleased, RELEASE_POLL_MS)
    else activate()
  }

  return {
    apply(keys: Settings['modeHotkeys']): void {
      if (MODE_IDS.every((mode) => keys[mode] === wanted[mode])) return
      wanted = keys
      activate()
    },
    /** Whether a key is free, asked before it is stored. */
    claim(accelerator: string): boolean {
      if (registered.has(accelerator)) return true
      if (!register(accelerator, () => {})) return false
      shortcut.unregister(accelerator)
      return true
    },
    setPaused(next: boolean): void {
      if (next === paused) return
      paused = next
      activate()
    },
    /** Releases the keys while new ones are recorded. */
    setCapturing(next: boolean): void {
      if (next === capturing) return
      capturing = next
      if (capturing) release()
      else activateWhenReleased()
    },
    destroy: release,
  }
}
