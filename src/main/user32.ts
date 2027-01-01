import type { Accelerator } from '@shared/hotkey'
import koffi from 'koffi'

export type Modifiers = Pick<Accelerator, 'ctrl' | 'alt' | 'shift' | 'meta'>

const VK = { shift: 0x10, ctrl: 0x11, alt: 0x12, leftWin: 0x5b, rightWin: 0x5c }

const INPUT_MOUSE = 0
const INPUT_KEYBOARD = 1
const MOUSEEVENTF_MOVE = 0x0001
const KEYEVENTF_EXTENDEDKEY = 0x0001
const KEYEVENTF_KEYUP = 0x0002
const VK_INSERT = 0x2d
const VK_V = 0x56
const SW_RESTORE = 9

/** The `INPUT` structure. The mouse member is unused but gives the union its size. */
function inputType() {
  const mouse = koffi.struct({
    dx: 'long',
    dy: 'long',
    mouseData: 'uint32_t',
    dwFlags: 'uint32_t',
    time: 'uint32_t',
    dwExtraInfo: 'uintptr_t',
  })
  const keyboard = koffi.struct({
    wVk: 'uint16_t',
    wScan: 'uint16_t',
    dwFlags: 'uint32_t',
    time: 'uint32_t',
    dwExtraInfo: 'uintptr_t',
  })
  return koffi.struct({ type: 'uint32_t', data: koffi.union({ mi: mouse, ki: keyboard }) })
}

function bind() {
  const user32 = koffi.load('user32.dll')
  const input = inputType()
  return {
    inputSize: koffi.sizeof(input),
    sendInput: user32.func('__stdcall', 'SendInput', 'uint32_t', [
      'uint32_t',
      koffi.pointer(input),
      'int',
    ]) as (count: number, inputs: object[], size: number) => number,
    isWindow: user32.func('int __stdcall IsWindow(intptr_t window)') as (window: bigint) => number,
    isIconic: user32.func('int __stdcall IsIconic(intptr_t window)') as (window: bigint) => number,
    showWindow: user32.func('int __stdcall ShowWindow(intptr_t window, int command)') as (
      window: bigint,
      command: number,
    ) => number,
    setForeground: user32.func('int __stdcall SetForegroundWindow(intptr_t window)') as (
      window: bigint,
    ) => number,
    processId: user32.func(
      'uint32_t __stdcall GetWindowThreadProcessId(intptr_t window, _Out_ uint32_t *pid)',
    ) as (window: bigint, pid: [number]) => number,
    foreground: user32.func('intptr_t __stdcall GetForegroundWindow()') as () => number | bigint,
    clipboardSequence: user32.func(
      'uint32_t __stdcall GetClipboardSequenceNumber()',
    ) as () => number,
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

/** 0 if the window is gone. */
export function windowProcessId(window: bigint): number {
  const pid: [number] = [0]
  return api().processId(window, pid) ? pid[0] : 0
}

/** Windows may refuse, so the caller checks which window is in front afterwards. */
export function focusWindow(window: bigint): void {
  const { isWindow, isIconic, showWindow, setForeground, sendInput, inputSize } = api()
  if (!isWindow(window)) return
  if (isIconic(window)) showWindow(window, SW_RESTORE)
  // Windows lets the process that sent the last input change the front window. A mouse move
  // by nothing counts and no app sees a difference.
  const mouse = { dx: 0, dy: 0, mouseData: 0, dwFlags: MOUSEEVENTF_MOVE, time: 0, dwExtraInfo: 0 }
  sendInput(1, [{ type: INPUT_MOUSE, data: { mi: mouse } }], inputSize)
  setForeground(window)
}

const keyInput = (key: number, flags: number) => ({
  type: INPUT_KEYBOARD,
  data: { ki: { wVk: key, wScan: 0, dwFlags: flags, time: 0, dwExtraInfo: 0 } },
})

/** Changes whenever anything is put on the clipboard. */
export const clipboardSequence = (): number => api().clipboardSequence()

/** Sends key events in one call, so no other input can land in the middle of them. */
function send(inputs: object[]): boolean {
  const { sendInput, inputSize } = api()
  return sendInput(inputs.length, inputs, inputSize) === inputs.length
}

export const sendPaste = (): boolean =>
  send([
    keyInput(VK.ctrl, 0),
    keyInput(VK_V, 0),
    keyInput(VK_V, KEYEVENTF_KEYUP),
    keyInput(VK.ctrl, KEYEVENTF_KEYUP),
  ])

/**
 * Ctrl+Insert, which copies like Ctrl+C but never stops a program in a terminal. A Ctrl that
 * the user holds stays down, so that holding the hotkey is not cut short.
 */
export function sendCopy(): boolean {
  const held = isKeyDown(VK.ctrl)
  return send([
    keyInput(VK.ctrl, 0),
    keyInput(VK_INSERT, KEYEVENTF_EXTENDEDKEY),
    keyInput(VK_INSERT, KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP),
    ...(held ? [] : [keyInput(VK.ctrl, KEYEVENTF_KEYUP)]),
  ])
}
