import type { Accelerator } from '@shared/hotkey'
import koffi from 'koffi'

export type Modifiers = Pick<Accelerator, 'ctrl' | 'alt' | 'shift' | 'meta'>

const VK = { shift: 0x10, ctrl: 0x11, alt: 0x12, leftWin: 0x5b, rightWin: 0x5c }

function bind() {
  const user32 = koffi.load('user32.dll')
  return {
    foreground: user32.func('intptr_t __stdcall GetForegroundWindow()') as () => number | bigint,
    keyState: user32.func('short __stdcall GetAsyncKeyState(int)') as (key: number) => number,
  }
}

let bound: ReturnType<typeof bind> | undefined
const api = () => (bound ??= bind())

/** The window that had the keyboard, so text can go back to it later (P03). */
export const foregroundWindowHandle = (): bigint => BigInt(api().foreground())

/** Whether the key is physically down right now. */
export const isKeyDown = (virtualKey: number): boolean =>
  (api().keyState(virtualKey) & 0x8000) !== 0

export const modifiersDown = (): Modifiers => ({
  ctrl: isKeyDown(VK.ctrl),
  alt: isKeyDown(VK.alt),
  shift: isKeyDown(VK.shift),
  meta: isKeyDown(VK.leftWin) || isKeyDown(VK.rightWin),
})
