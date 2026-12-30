import {
  CLIPBOARD_RESTORE_DELAY_MS,
  FOCUS_TIMEOUT_MS,
  KEY_RELEASE_TIMEOUT_MS,
} from '@shared/constants'
import type { OutputMode } from '@shared/schemas'
import type { TextClipboard } from './clipboard'

/** The Windows calls that pasting needs. */
export interface InputTarget {
  foregroundWindow: () => bigint
  /** Asks Windows to bring the window to the front. It may refuse. */
  focusWindow: (window: bigint) => void
  /** Whether Windows drops our input for this window because it runs with more rights. */
  isElevated: (window: bigint) => boolean
  modifierHeld: () => boolean
  /** Sends Ctrl+V. False if Windows took none or only part of it. */
  sendPaste: () => boolean
}

export interface InserterDeps {
  clipboard: TextClipboard
  target: InputTarget
  log: { warn: (message: string, error?: unknown) => void }
  delay?: (ms: number) => Promise<void>
}

export interface InsertRequest {
  text: string
  mode: OutputMode
  /** The window that had the keyboard when dictation started, or 0n if unknown. */
  targetWindow: bigint
  signal?: AbortSignal
}

/** Why a paste was not possible. The messages are in `INSERT_MESSAGES`. */
export type FallbackReason = 'elevated' | 'focus' | 'keys' | 'blocked'

export type InsertResult =
  | { ok: true; method: 'pasted' }
  | { ok: true; method: 'copied'; reason?: FallbackReason }
  | { ok: false; error: 'cancelled' | 'clipboard' }

const POLL_MS = 25

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
/** Windows stores line breaks as CRLF. */
const sameText = (a: string, b: string) => a.replace(/\r\n/g, '\n') === b.replace(/\r\n/g, '\n')

/**
 * Puts text where the cursor is. Always by clipboard and Ctrl+V: typing key by key breaks
 * Bangla and emoji. When pasting is not possible the text stays on the clipboard.
 */
export function createInserter({ clipboard, target, log, delay = sleep }: InserterDeps) {
  async function waitFor(done: () => boolean, timeoutMs: number): Promise<boolean> {
    for (let waited = 0; !done(); waited += POLL_MS) {
      if (waited >= timeoutMs) return false
      await delay(POLL_MS)
    }
    return true
  }

  /** Brings the target to the front with a free keyboard, or says why it cannot. */
  async function prepare(goal: bigint): Promise<FallbackReason | undefined> {
    if (goal === 0n) return 'focus'
    if (target.isElevated(goal)) return 'elevated'
    if (target.foregroundWindow() !== goal) target.focusWindow(goal)
    if (!(await waitFor(() => target.foregroundWindow() === goal, FOCUS_TIMEOUT_MS))) return 'focus'
    if (!(await waitFor(() => !target.modifierHeld(), KEY_RELEASE_TIMEOUT_MS))) return 'keys'
    // The user may have switched away while a key was still down.
    if (target.foregroundWindow() !== goal) return 'focus'
    return undefined
  }

  async function copy(text: string, reason?: FallbackReason): Promise<InsertResult> {
    await clipboard.writeText(text)
    return { ok: true, method: 'copied', ...(reason && { reason }) }
  }

  async function paste(
    text: string,
    keep: boolean,
    goal: bigint,
    signal?: AbortSignal,
  ): Promise<InsertResult> {
    let restore: (() => Promise<void>) | undefined
    if (!keep) {
      try {
        restore = await clipboard.save()
      } catch (error) {
        log.warn('The clipboard could not be saved, so it will not be restored', error)
      }
      if (signal?.aborted) return { ok: false, error: 'cancelled' }
    }
    await clipboard.writeText(text)
    // A large clipboard takes a while to save, so everything is checked again. From the last
    // check to the paste nothing is awaited.
    await waitFor(() => !target.modifierHeld(), KEY_RELEASE_TIMEOUT_MS)
    if (signal?.aborted) {
      try {
        await restore?.()
      } catch (error) {
        log.warn('The clipboard could not be restored', error)
      }
      return { ok: false, error: 'cancelled' }
    }
    if (target.modifierHeld()) return { ok: true, method: 'copied', reason: 'keys' }
    if (target.foregroundWindow() !== goal) return { ok: true, method: 'copied', reason: 'focus' }
    // The text stays on the clipboard, so the user can paste it by hand.
    if (!target.sendPaste()) return { ok: true, method: 'copied', reason: 'blocked' }
    if (restore) {
      await delay(CLIPBOARD_RESTORE_DELAY_MS)
      try {
        // Something the user copied in the meantime is newer than what we saved.
        if (sameText(await clipboard.readText(), text)) await restore()
      } catch (error) {
        log.warn('The clipboard could not be restored', error)
      }
    }
    return { ok: true, method: 'pasted' }
  }

  return {
    async insert({ text, mode, targetWindow, signal }: InsertRequest): Promise<InsertResult> {
      try {
        if (signal?.aborted) return { ok: false, error: 'cancelled' }
        if (mode === 'clipboard') return await copy(text)
        let goal = targetWindow
        let reason: FallbackReason | undefined
        try {
          goal ||= target.foregroundWindow()
          reason = await prepare(goal)
        } catch (error) {
          log.warn('The target window could not be checked', error)
          reason = 'focus'
        }
        // Cancel may have arrived while waiting.
        if (signal?.aborted) return { ok: false, error: 'cancelled' }
        return reason ? await copy(text, reason) : await paste(text, mode === 'both', goal, signal)
      } catch (error) {
        log.warn('The clipboard could not be written', error)
        return { ok: false, error: 'clipboard' }
      }
    },
  }
}

export type Inserter = ReturnType<typeof createInserter>
