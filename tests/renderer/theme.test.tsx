// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { stubBrowser } from './setup-dom'

const system = stubBrowser()
const { followSystemTheme } = await import('@/lib/theme')

const dark = () => document.documentElement.classList.contains('dark')

describe('theme', () => {
  it('follows the system color scheme until cleanup', () => {
    const stop = followSystemTheme()
    expect(dark()).toBe(false)

    system.setSystemDark(true)
    expect(dark()).toBe(true)
    system.setSystemDark(false)
    expect(dark()).toBe(false)

    stop()
    system.setSystemDark(true)
    expect(dark()).toBe(false)
  })
})
