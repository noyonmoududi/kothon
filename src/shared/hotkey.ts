export interface Accelerator {
  ctrl: boolean
  alt: boolean
  shift: boolean
  meta: boolean
  /** `Space`, a letter, a digit or `F1` to `F24`. */
  key: string
}

/** The accelerators both Electron and the key hook understand: one or more modifiers and a key. */
const PATTERN =
  /^(?:(?:Control|Ctrl|Alt|Shift|Super)\+)+(?:Space|[A-Z0-9]|F(?:[1-9]|1[0-9]|2[0-4]))$/

export function parseAccelerator(accelerator: string): Accelerator | null {
  if (!PATTERN.test(accelerator)) return null
  const parts = accelerator.split('+')
  const key = parts.pop() as string // the pattern guarantees a last part
  return {
    ctrl: parts.includes('Control') || parts.includes('Ctrl'),
    alt: parts.includes('Alt'),
    shift: parts.includes('Shift'),
    meta: parts.includes('Super'),
    key,
  }
}

/** An accelerator as Windows users write it, for example `Ctrl+F9`. */
export const hotkeyLabel = (accelerator: string) =>
  accelerator.replace('Control', 'Ctrl').replace('Super', 'Win')

/** The Windows virtual-key code of an accelerator's key. */
export function virtualKey(key: string): number {
  if (key === 'Space') return 0x20
  if (key.length > 1) return 0x6f + Number(key.slice(1)) // F1 is 0x70
  return key.charCodeAt(0)
}
