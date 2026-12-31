import { hotkeyLabel, parseAccelerator, virtualKey } from '@shared/hotkey'
import type { RecordingMode } from '@shared/schemas'
import type { GlobalShortcut } from 'electron'
import type { KeyHook } from './key-hook'

export const hotkeyConflictMessage = (accelerator: string) =>
  `The hotkey ${hotkeyLabel(accelerator)} is already in use by another app. ` +
  'Close that app, then choose Pause hotkey and Resume hotkey from the tray menu.'

export const HOOK_FAILED_MESSAGE =
  'Hold to talk is not available on this computer. ' +
  'Press the hotkey once to start listening and again to stop.'

export interface HotkeyDeps {
  shortcut: Pick<GlobalShortcut, 'register' | 'unregister'>
  hook: KeyHook
  isKeyDown: (virtualKey: number) => boolean
  /** Toggle mode: the combination was pressed. */
  onPress: () => void
  onKeyDown: (mode: RecordingMode) => void
  onKeyUp: (mode: RecordingMode) => void
  /** The key could not be registered, usually because another app holds it. */
  onConflict: (accelerator: string) => void
  onHookFailure: (error: unknown) => void
}

/** How often a held key is checked for release, only while it is held. */
const RELEASE_POLL_MS = 30

export interface HotkeyConfig {
  accelerator: string
  mode: RecordingMode
}

export function createHotkeyService(deps: HotkeyDeps) {
  let wanted: HotkeyConfig | undefined
  let registered: string | undefined
  let paused = false
  /** New keys are being recorded in Settings, so the current ones must reach that page. */
  let capturing = false

  let releaseWatch: ReturnType<typeof setInterval> | undefined
  /** What the release of the held key does. */
  let whenReleased: (() => void) | undefined

  function stopWatching(): void {
    clearInterval(releaseWatch)
    releaseWatch = undefined
    whenReleased = undefined
  }

  function watchRelease(key: number, onRelease: () => void): void {
    if (releaseWatch !== undefined) return
    whenReleased = onRelease
    releaseWatch = setInterval(() => {
      if (deps.isKeyDown(key)) return
      stopWatching()
      onRelease()
    }, RELEASE_POLL_MS)
  }

  /** Windows repeats a held hotkey. Only the first event counts until the key is let go. */
  function pressOnce(key: number): void {
    if (releaseWatch !== undefined) return
    watchRelease(key, () => {})
    deps.onPress()
  }

  function release(): void {
    stopWatching()
    deps.hook.stop()
    if (registered) deps.shortcut.unregister(registered)
    registered = undefined
  }

  /** True when key down and up are being delivered for the hold and both modes. */
  function startHook({ accelerator, mode }: HotkeyConfig): boolean {
    const parsed = parseAccelerator(accelerator)
    if (mode === 'toggle' || !parsed) return false
    try {
      const up = () => {
        stopWatching()
        deps.onKeyUp(mode)
      }
      const down = () => {
        // The hook misses a release on the lock screen, in a UAC prompt or in an elevated window.
        watchRelease(virtualKey(parsed.key), up)
        deps.onKeyDown(mode)
      }
      deps.hook.start(parsed, { down, up })
      return true
    } catch (error) {
      deps.onHookFailure(error)
      return false
    }
  }

  function activate(): void {
    if (paused || capturing || !wanted || registered) return
    const hooked = startHook(wanted)
    const key = virtualKey(parseAccelerator(wanted.accelerator)?.key ?? '')
    let ok: boolean
    try {
      // With the hook running, registering only keeps the key away from the active app.
      ok = deps.shortcut.register(wanted.accelerator, hooked ? () => {} : () => pressOnce(key))
    } catch {
      ok = false
    }
    if (ok) registered = wanted.accelerator
    else {
      deps.hook.stop()
      deps.onConflict(wanted.accelerator)
    }
  }

  return {
    apply(config: HotkeyConfig): void {
      if (config.accelerator === wanted?.accelerator && config.mode === wanted.mode) return
      release()
      wanted = config
      activate()
    },
    /**
     * Whether a key is free, asked before it is stored. If it is the wanted key, which another
     * app held until now, it starts working.
     */
    claim(accelerator: string): boolean {
      if (accelerator === registered) return true
      try {
        if (!deps.shortcut.register(accelerator, () => {})) return false
      } catch {
        return false
      }
      deps.shortcut.unregister(accelerator)
      if (accelerator === wanted?.accelerator) activate()
      return true
    },
    /** A paused hotkey is released, so the key reaches other apps again. */
    setPaused(next: boolean): void {
      if (next === paused) return
      paused = next
      if (paused) release()
      else activate()
    },
    /** Releases the hotkey while new keys are recorded. */
    setCapturing(next: boolean): void {
      if (next === capturing) return
      capturing = next
      if (capturing) {
        // Its release will not be seen any more, so a held key counts as let go now.
        const letGo = whenReleased
        release()
        return letGo?.()
      }
      const key = virtualKey(parseAccelerator(wanted?.accelerator ?? '')?.key ?? '')
      // The recorded keys are often still down, and Windows repeats them: that is no press.
      if (!paused && deps.isKeyDown(key)) watchRelease(key, activate)
      else activate()
    },
    destroy: release,
  }
}
