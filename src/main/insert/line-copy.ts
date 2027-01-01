import koffi from 'koffi'

/** Where Chromium keeps the formats that web pages add, such as the one of VS Code's editor. */
const CHROMIUM_FORMAT = 'Chromium Web Custom MIME Data Format'
/** Present when Visual Studio copied a line because nothing was selected. */
const VISUAL_STUDIO_FORMAT = 'VisualStudioEditorOperationsLineCutCopyClipboardTag'
const EMPTY_SELECTION = Buffer.from('"isFromEmptySelection":true', 'utf16le')

function bind() {
  const user32 = koffi.load('user32.dll')
  const kernel32 = koffi.load('kernel32.dll')
  const format = user32.func('uint32_t __stdcall RegisterClipboardFormatW(str16 name)') as (
    name: string,
  ) => number
  return {
    chromium: format(CHROMIUM_FORMAT),
    visualStudio: format(VISUAL_STUDIO_FORMAT),
    available: user32.func('int __stdcall IsClipboardFormatAvailable(uint32_t format)') as (
      format: number,
    ) => number,
    open: user32.func('int __stdcall OpenClipboard(intptr_t window)') as (window: number) => number,
    close: user32.func('int __stdcall CloseClipboard()') as () => number,
    data: user32.func('intptr_t __stdcall GetClipboardData(uint32_t format)') as (
      format: number,
    ) => number | bigint,
    lock: kernel32.func('void * __stdcall GlobalLock(intptr_t memory)') as (
      memory: number | bigint,
    ) => unknown,
    unlock: kernel32.func('int __stdcall GlobalUnlock(intptr_t memory)') as (
      memory: number | bigint,
    ) => number,
    size: kernel32.func('size_t __stdcall GlobalSize(intptr_t memory)') as (
      memory: number | bigint,
    ) => number | bigint,
  }
}

let bound: ReturnType<typeof bind> | undefined
const api = () => (bound ??= bind())

/** Whether an editor put its current line on the clipboard because nothing was selected. */
export function copiedWholeLine(): boolean {
  const { chromium, visualStudio, available, open, close, data, lock, unlock, size } = api()
  if (available(visualStudio)) return true
  if (!available(chromium) || !open(0)) return false
  try {
    const memory = data(chromium)
    const address = memory && lock(memory)
    if (!address) return false
    try {
      const bytes = koffi.decode(address, 'uint8_t', Number(size(memory))) as number[]
      return Buffer.from(bytes).includes(EMPTY_SELECTION)
    } finally {
      unlock(memory)
    }
  } finally {
    close()
  }
}
