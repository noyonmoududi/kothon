import { spawnSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(import.meta.dirname, '../..')
const isIgnored = (path: string) =>
  spawnSync('git', ['check-ignore', '-q', path], { cwd: root }).status === 0

describe('ignored files', { timeout: 30_000 }, () => {
  it('BUG-005 the eval command writes to evals/results, which git ignores', () => {
    const run = spawnSync(
      process.execPath,
      [
        'node_modules/tsx/dist/cli.mjs',
        '--tsconfig',
        'tsconfig.node.json',
        'evals/run.ts',
        '--suite',
        'EV-00',
      ],
      { cwd: root, encoding: 'utf8' },
    )
    expect(run.status, run.stderr).toBe(0)
    const saved = /saved (.+\.json)/.exec(run.stdout)?.[1] ?? ''
    try {
      expect(dirname(saved)).toBe(join(root, 'evals', 'results'))
      expect(existsSync(saved)).toBe(true)
      expect(isIgnored(saved)).toBe(true)
    } finally {
      if (saved) rmSync(saved, { force: true })
    }
  })

  // Asks git about the names only, the files are never opened.
  it.each(['.env', '.env.local'])('git ignores %s', (name) => {
    expect(isIgnored(name)).toBe(true)
  })
})
