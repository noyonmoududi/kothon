import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const renderer = resolve(import.meta.dirname, '../../src/renderer')
const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/i
const COLOR_FUNCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i
const PALETTE_CLASS =
  /\b(?:bg|text|border|ring|fill|stroke|from|via|to|outline)-(?:(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}|white|black)\b/

function hardCodedColors(path: string, source: string): string[] {
  const rules = [HEX]
  // globals.css defines the tokens. components/ui is shadcn's own code, added by its CLI.
  if (path !== 'globals.css') rules.push(COLOR_FUNCTION)
  if (!path.startsWith('components/ui/')) rules.push(PALETTE_CLASS)
  return source
    .split('\n')
    .flatMap((line, index) =>
      rules.some((rule) => rule.test(line)) ? [`${path}:${index + 1}: ${line.trim()}`] : [],
    )
}

describe('renderer colors', () => {
  it('detects hex values, color functions and palette classes', () => {
    for (const bad of ['color: #fff;', "fill='#4F46E5'", 'rgb(0 0 0)', 'className="bg-red-500"']) {
      expect(hardCodedColors('pages/x.tsx', bad), bad).toHaveLength(1)
    }
    expect(hardCodedColors('pages/x.tsx', 'href="#/dev/ui" className="bg-brand"')).toEqual([])
  })

  it('uses tokens only in src/renderer', () => {
    const found = readdirSync(renderer, { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.(tsx?|css|html)$/.test(file))
      .flatMap((file) => {
        const path = relative(renderer, join(renderer, file)).split(sep).join('/')
        return hardCodedColors(path, readFileSync(join(renderer, file), 'utf8'))
      })
    expect(found).toEqual([])
  })
})
