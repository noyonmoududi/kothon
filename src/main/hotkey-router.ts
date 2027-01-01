import type { RecordingMode } from '@shared/schemas'
import type { Dictation } from './dictation'
import type { SelectionEdit } from './edit-selection'
import type { Selection } from './insert/selection'

export interface HotkeyRouterDeps {
  dictation: Pick<Dictation, 'state' | 'press' | 'keyDown' | 'keyUp'>
  edit: Pick<SelectionEdit, 'open' | 'press' | 'isFocused' | 'close'>
  foregroundWindow: () => bigint
  /** Must not throw. */
  readSelection: (window: bigint) => Promise<Selection>
}

/**
 * Decides what the one hotkey does: with text selected it opens the edit popup, and otherwise
 * it dictates. While the popup has the keyboard, it is the popup's microphone button.
 */
export function createHotkeyRouter(deps: HotkeyRouterDeps) {
  const { dictation, edit } = deps
  /** The press whose selection is being read. */
  let checking: object | undefined
  let held = false

  async function decide(dictate: () => void): Promise<void> {
    if (checking) return
    if (edit.isFocused()) return edit.press()
    // Left open behind another window: this press is about that window.
    edit.close()
    if (dictation.state() !== 'idle') return dictate()
    const current = {}
    checking = current
    const window = deps.foregroundWindow()
    const selection = await deps.readSelection(window)
    // Cancelled, for example because the hotkey was paused.
    if (checking !== current) return
    checking = undefined
    if (selection.kind === 'none') dictate()
    else edit.open(window, selection)
  }

  return {
    /** Toggle mode. */
    press: () => void decide(dictation.press),

    keyDown(mode: RecordingMode): void {
      // A held key repeats. Only the first event counts.
      if (held) return
      held = true
      void decide(() => {
        dictation.keyDown(mode)
        // Let go while the selection was being read: the dictation still has to hear of it.
        if (!held) dictation.keyUp(mode)
      })
    },

    keyUp(mode: RecordingMode): void {
      held = false
      // Ignored by the dictation if it has not seen the key go down.
      dictation.keyUp(mode)
    },

    /** Forgets a press that is still being decided. */
    cancel(): void {
      checking = undefined
      held = false
    },
  }
}
