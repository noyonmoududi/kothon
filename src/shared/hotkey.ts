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

/** The parts of a browser key event that make up a hotkey. */
export interface PressedKeys {
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
  /** The Windows virtual-key code, which does not depend on the script being typed. */
  keyCode: number
}

export type ReadHotkey =
  | { ok: true; accelerator: string }
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'reserved'; keys: string }

/** Taking these from every app would break editing (Kothon itself pastes with Ctrl+V) or Windows. */
const RESERVED = [...'ACVXYZ'].map((key) => `Control+${key}`).concat('Alt+F4')

function keyName(code: number): string | undefined {
  if (code === 0x20) return 'Space'
  if (code >= 0x70 && code <= 0x87) return `F${code - 0x6f}`
  const isDigit = code >= 0x30 && code <= 0x39
  const isLetter = code >= 0x41 && code <= 0x5a
  return isDigit || isLetter ? String.fromCharCode(code) : undefined
}

/** Turns pressed keys into an accelerator, or says why they cannot be a hotkey. */
export function readHotkey(pressed: PressedKeys): ReadHotkey {
  const { ctrlKey, altKey, shiftKey, metaKey } = pressed
  const key = keyName(pressed.keyCode)
  // Shift with a letter, a digit or Space is ordinary typing.
  const typing = !ctrlKey && !altKey && !metaKey && !(shiftKey && /^F\d/.test(key ?? ''))
  if (!key || typing) return { ok: false, reason: 'invalid' }

  const accelerator = [
    ctrlKey && 'Control',
    altKey && 'Alt',
    shiftKey && 'Shift',
    metaKey && 'Super',
    key,
  ]
    .filter(Boolean)
    .join('+')
  if (RESERVED.includes(accelerator)) return { ok: false, reason: 'reserved', keys: accelerator }
  return { ok: true, accelerator }
}

/** The Windows virtual-key code of an accelerator's key. */
export function virtualKey(key: string): number {
  if (key === 'Space') return 0x20
  if (key.length > 1) return 0x6f + Number(key.slice(1)) // F1 is 0x70
  return key.charCodeAt(0)
}
