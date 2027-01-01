import { LINE_COPY_PROGRAMS } from '@shared/constants'
import {
  clipboardSequence,
  focusWindow,
  foregroundWindowHandle,
  modifiersDown,
  sendCopy,
  sendPaste,
  windowProcessId,
} from '../user32'
import { isProcessElevated, programName } from './elevation'
import { copiedWholeLine } from './line-copy'
import type { InputTarget } from './insert'
import type { SelectionTarget } from './selection'

export const inputTarget: InputTarget & SelectionTarget = {
  foregroundWindow: foregroundWindowHandle,
  focusWindow,
  // Nothing is out of reach when Kothon itself runs as administrator.
  isElevated: (window) => {
    const pid = windowProcessId(window)
    return pid !== 0 && !isProcessElevated(process.pid) && isProcessElevated(pid)
  },
  otherModifierHeld: () => {
    const { alt, shift, meta } = modifiersDown()
    return alt || shift || meta
  },
  copiedLine: (window, text) =>
    copiedWholeLine() ||
    // One line with its line break, from an editor that copies lines without saying so.
    (/^[^\n]*\n$/.test(text) && LINE_COPY_PROGRAMS.includes(programName(windowProcessId(window)))),
  modifierHeld: () => Object.values(modifiersDown()).some(Boolean),
  sendPaste,
  sendCopy,
  clipboardSequence,
}
