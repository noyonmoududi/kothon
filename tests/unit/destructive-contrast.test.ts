import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (path: string) =>
  readFileSync(resolve(import.meta.dirname, '../../src/renderer', path), 'utf8')
const css = read('globals.css')
const button = read('components/ui/button.tsx')
const WCAG_AA = 4.5

type Rgb = [number, number, number]

function token(theme: ':root' | '.dark', name: string): Rgb {
  const block = css.slice(css.indexOf(`${theme} {`))
  const match = new RegExp(`--${name}: oklch\\(([\\d.]+) ([\\d.]+) ([\\d.]+)\\)`).exec(block)
  if (!match) throw new Error(`no ${name} in ${theme}`)
  const [L, C, hue] = match.slice(1).map(Number) as Rgb
  const a = C * Math.cos((hue * Math.PI) / 180)
  const b = C * Math.sin((hue * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const linear: Rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  return linear.map((x) => {
    const v = Math.min(1, Math.max(0, x))
    return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055
  }) as Rgb
}

function luminance(color: Rgb): number {
  const [r, g, b] = color.map((v) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  ) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Contrast of a text color on its own tint, the way the destructive button is drawn. */
function contrastOnTint(text: Rgb, background: Rgb, alpha: number): number {
  const tint = text.map((v, i) => v * alpha + (background[i] ?? 0) * (1 - alpha)) as Rgb
  const [high, low] = [luminance(text), luminance(tint)].sort((x, y) => y - x) as [number, number]
  return (high + 0.05) / (low + 0.05)
}

describe('BUG-008 destructive text contrast', () => {
  it.each([
    [':root', 'background', 'bg-destructive/10'],
    [':root', 'background', 'hover:bg-destructive/20'],
    ['.dark', 'background', 'dark:bg-destructive/20'],
    ['.dark', 'card', 'dark:bg-destructive/20'],
    ['.dark', 'background', 'dark:hover:bg-destructive/30'],
    ['.dark', 'card', 'dark:hover:bg-destructive/30'],
  ] as const)('%s on %s with %s meets WCAG AA', (theme, surface, tintClass) => {
    expect(button).toContain(tintClass)
    const alpha = Number(tintClass.split('/')[1]) / 100
    const ratio = contrastOnTint(token(theme, 'destructive'), token(theme, surface), alpha)
    expect(ratio).toBeGreaterThanOrEqual(WCAG_AA)
  })
})
