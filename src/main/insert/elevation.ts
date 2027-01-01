import { win32 } from 'node:path'
import koffi from 'koffi'

const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
const TOKEN_QUERY = 0x0008
/** `TOKEN_INFORMATION_CLASS.TokenElevation`. */
const TOKEN_ELEVATION = 20

type Out = [number | bigint]

function bind() {
  const kernel32 = koffi.load('kernel32.dll')
  const advapi32 = koffi.load('advapi32.dll')
  return {
    openProcess: kernel32.func(
      'intptr_t __stdcall OpenProcess(uint32_t access, int inherit, uint32_t pid)',
    ) as (access: number, inherit: number, pid: number) => number | bigint,
    closeHandle: kernel32.func('int __stdcall CloseHandle(intptr_t handle)') as (
      handle: number | bigint,
    ) => number,
    imageName: kernel32.func(
      'int __stdcall QueryFullProcessImageNameW(intptr_t process, uint32_t flags, _Out_ uint16_t *name, _Inout_ uint32_t *size)',
    ) as (process: number | bigint, flags: number, name: Uint16Array, size: [number]) => number,
    openToken: advapi32.func(
      'int __stdcall OpenProcessToken(intptr_t process, uint32_t access, _Out_ intptr_t *token)',
    ) as (process: number | bigint, access: number, token: Out) => number,
    tokenInfo: advapi32.func(
      'int __stdcall GetTokenInformation(intptr_t token, int kind, _Out_ uint32_t *info, uint32_t size, _Out_ uint32_t *used)',
    ) as (token: number | bigint, kind: number, info: Out, size: number, used: Out) => number,
  }
}

let bound: ReturnType<typeof bind> | undefined
const api = () => (bound ??= bind())

/**
 * Whether the process runs as administrator. A process we are not allowed to ask counts as
 * elevated: copying instead of pasting is the harmless mistake.
 */
export function isProcessElevated(pid: number): boolean {
  const { openProcess, closeHandle, openToken, tokenInfo } = api()
  const handle = openProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid)
  if (!handle) return true
  try {
    const token: Out = [0]
    if (!openToken(handle, TOKEN_QUERY, token)) return true
    try {
      const elevated: Out = [0]
      return !tokenInfo(token[0], TOKEN_ELEVATION, elevated, 4, [0]) || elevated[0] !== 0
    } finally {
      closeHandle(token[0])
    }
  } finally {
    closeHandle(handle)
  }
}

const MAX_PATH_LENGTH = 1024

/** The file name of the program, in lower case, for example `notepad.exe`. Empty if unknown. */
export function programName(pid: number): string {
  const { openProcess, closeHandle, imageName } = api()
  const handle = openProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid)
  if (!handle) return ''
  try {
    const path = new Uint16Array(MAX_PATH_LENGTH)
    const size: [number] = [MAX_PATH_LENGTH]
    if (!imageName(handle, 0, path, size)) return ''
    return win32.basename(String.fromCharCode(...path.subarray(0, size[0]))).toLowerCase()
  } finally {
    closeHandle(handle)
  }
}
