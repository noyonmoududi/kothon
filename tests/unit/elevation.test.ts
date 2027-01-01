import { describe, expect, it } from 'vitest'
import { isProcessElevated } from '../../src/main/insert/elevation'

describe.runIf(process.platform === 'win32')('elevation check', () => {
  it('counts the System process and a process that is gone as elevated', () => {
    expect(isProcessElevated(4)).toBe(true)
    expect(isProcessElevated(0xfffffff0)).toBe(true)
  })
})
