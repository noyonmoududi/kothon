import {
  focusWindow,
  foregroundWindowHandle,
  modifiersDown,
  sendPaste,
  windowProcessId,
} from '../user32'
import { isProcessElevated } from './elevation'
import type { InputTarget } from './insert'

export const inputTarget: InputTarget = {
  foregroundWindow: foregroundWindowHandle,
  focusWindow,
  // Nothing is out of reach when Kothon itself runs as administrator.
  isElevated: (window) => {
    const pid = windowProcessId(window)
    return pid !== 0 && !isProcessElevated(process.pid) && isProcessElevated(pid)
  },
  modifierHeld: () => Object.values(modifiersDown()).some(Boolean),
  sendPaste,
}
