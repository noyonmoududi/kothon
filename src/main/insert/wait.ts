export const POLL_MS = 25

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Checks until `done` holds. False when the time is up. */
export async function waitFor(
  done: () => boolean,
  timeoutMs: number,
  delay: (ms: number) => Promise<void> = sleep,
): Promise<boolean> {
  for (let waited = 0; !done(); waited += POLL_MS) {
    if (waited >= timeoutMs) return false
    await delay(POLL_MS)
  }
  return true
}
