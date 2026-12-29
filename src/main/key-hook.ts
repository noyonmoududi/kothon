import { createRequire } from 'node:module'
import type { Accelerator } from '@shared/hotkey'
import type * as Uiohook from 'uiohook-napi'
import { modifiersDown, type Modifiers } from './user32'

type Library = Pick<typeof Uiohook, 'uIOhook' | 'UiohookKey'>
type KeyEvent = Uiohook.UiohookKeyboardEvent

export interface KeyListeners {
  down: () => void
  up: () => void
}

/** Loaded on first use: a broken native module must not stop the app from starting. */
const loadUiohook = (): Library => createRequire(import.meta.url)('uiohook-napi') as Library

/**
 * Key down and key up for one combination, which `globalShortcut` cannot report.
 * Other keys are compared and dropped, never stored or logged.
 */
export function createKeyHook(
  load: () => Library = loadUiohook,
  // Asked from Windows: the hook's own modifier flags miss some keys, such as an injected Ctrl.
  modifiers: () => Modifiers = modifiersDown,
) {
  let detach: (() => void) | undefined

  function stop(): void {
    detach?.()
    detach = undefined
  }

  return {
    /** Throws if the hook cannot be loaded or started. */
    start(accelerator: Accelerator, listeners: KeyListeners): void {
      stop()
      const { uIOhook, UiohookKey: keys } = load()
      const trigger: number = keys[accelerator.key as keyof typeof keys]
      const combination = new Set<number>([trigger])
      if (accelerator.ctrl) combination.add(keys.Ctrl).add(keys.CtrlRight)
      if (accelerator.alt) combination.add(keys.Alt).add(keys.AltRight)
      if (accelerator.shift) combination.add(keys.Shift).add(keys.ShiftRight)
      if (accelerator.meta) combination.add(keys.Meta).add(keys.MetaRight)

      const down = (event: KeyEvent) => {
        if (event.keycode !== trigger) return
        const held = modifiers()
        const exact = (['ctrl', 'alt', 'shift', 'meta'] as const).every(
          (name) => held[name] === accelerator[name],
        )
        if (exact) listeners.down()
      }
      // Letting go of any key of the combination ends the press.
      const up = (event: KeyEvent) => {
        if (combination.has(event.keycode)) listeners.up()
      }
      const remove = () => {
        uIOhook.removeListener('keydown', down)
        uIOhook.removeListener('keyup', up)
      }
      uIOhook.on('keydown', down).on('keyup', up)
      try {
        uIOhook.start()
      } catch (error) {
        remove()
        throw error
      }
      detach = () => {
        remove()
        uIOhook.stop()
      }
    },
    stop,
  }
}

export type KeyHook = ReturnType<typeof createKeyHook>
