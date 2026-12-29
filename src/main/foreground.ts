import koffi from 'koffi'

let getForegroundWindow: (() => number | bigint) | undefined

/** The window that had the keyboard, so text can go back to it later (P03). */
export function foregroundWindowHandle(): bigint {
  getForegroundWindow ??= koffi
    .load('user32.dll')
    .func('intptr_t __stdcall GetForegroundWindow()') as () => number | bigint
  return BigInt(getForegroundWindow())
}
