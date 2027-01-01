import {
  COPY_TIMEOUT_MS,
  HOLD_THRESHOLD_MS,
  LATE_COPY_MS,
  MAX_SELECTION_LENGTH,
} from '@shared/constants'
import type { TextClipboard } from './clipboard'
import { POLL_MS, sleep, waitFor } from './wait'

/** The Windows calls that reading a selection needs. */
export interface SelectionTarget {
  foregroundWindow: () => bigint
  isElevated: (window: bigint) => boolean
  /** Alt, Shift or Win, which would turn the copy keys into another shortcut. */
  otherModifierHeld: () => boolean
  /** Sends the copy keys. False if Windows took none or only part of them. */
  sendCopy: () => boolean
  /** Changes whenever something is copied. */
  clipboardSequence: () => number
  /** Whether an editor copied its current line because nothing was selected. */
  copiedLine: (window: bigint, text: string) => boolean
}

export type Selection =
  | { kind: 'text'; text: string }
  /** Nothing is selected, or it cannot be known. */
  | { kind: 'none' }
  | { kind: 'too-long' }

export interface SelectionReaderDeps {
  clipboard: Pick<TextClipboard, 'save' | 'readText'>
  target: SelectionTarget
  log: { warn: (message: string, error?: unknown) => void }
  delay?: (ms: number) => Promise<void>
}

const NONE: Selection = { kind: 'none' }

/** Reads the selected text of another app by copying it, and puts the old clipboard back. */
export function createSelectionReader(deps: SelectionReaderDeps) {
  const { clipboard, target, log, delay = sleep } = deps

  async function putBack(restore: () => Promise<void>): Promise<void> {
    try {
      await restore()
    } catch (error) {
      log.warn('The clipboard could not be restored', error)
    }
  }

  async function restoreLate(copied: () => boolean, restore: () => Promise<void>) {
    if (await waitFor(copied, LATE_COPY_MS, delay)) await putBack(restore)
  }

  async function copy(window: bigint): Promise<Selection> {
    if (window === 0n || target.isElevated(window)) return NONE
    // Held longer than this, the hotkey is push-to-talk.
    if (!(await waitFor(() => !target.otherModifierHeld(), HOLD_THRESHOLD_MS, delay))) return NONE

    const restore = await clipboard.save()
    // Checked last, with nothing awaited before the keys are sent.
    if (target.foregroundWindow() !== window) return NONE
    const before = target.clipboardSequence()
    const copied = () => target.clipboardSequence() !== before
    if (!target.sendCopy()) return NONE
    if (!(await waitFor(copied, COPY_TIMEOUT_MS, delay))) {
      // Not waited for: the dictation starts now.
      void restoreLate(copied, restore)
      return NONE
    }
    try {
      // Some apps clear the clipboard first and write a moment later.
      await delay(POLL_MS)
      const text = await clipboard.readText()
      if (!text.trim() || target.copiedLine(window, text)) return NONE
      return text.length > MAX_SELECTION_LENGTH ? { kind: 'too-long' } : { kind: 'text', text }
    } finally {
      await putBack(restore)
    }
  }

  return {
    /** Never throws. */
    async read(window: bigint): Promise<Selection> {
      try {
        return await copy(window)
      } catch (error) {
        log.warn('The selected text could not be read', error)
        return NONE
      }
    },
  }
}
