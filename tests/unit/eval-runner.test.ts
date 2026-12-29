import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { runSuite } from '../../evals/runner'
import type { EvalCase, EvalProvider, Suite } from '../../evals/suite'

const root = resolve(import.meta.dirname, '../..')
const resultsDir = mkdtempSync(join(tmpdir(), 'kothon-eval-'))
afterAll(() => rmSync(resultsDir, { recursive: true, force: true }))

function cli(...args: string[]) {
  return spawnSync(
    process.execPath,
    [
      'node_modules/tsx/dist/cli.mjs',
      '--tsconfig',
      'tsconfig.node.json',
      'evals/run.ts',
      ...args,
      '--results-dir',
      resultsDir,
    ],
    { cwd: root, encoding: 'utf8' },
  )
}

describe('eval command', { timeout: 30_000 }, () => {
  it('passes EV-00 with code 0 and saves the result', () => {
    const run = cli('--suite', 'EV-00')
    expect(run.status, run.stderr).toBe(0)
    const file = readdirSync(resultsDir).find((name) => name.startsWith('EV-00-'))
    const saved = JSON.parse(readFileSync(join(resultsDir, file ?? ''), 'utf8'))
    expect(saved).toMatchObject({
      provider: 'fake',
      model: 'fake-1',
      promptVersion: 'none',
      costEstimateUsd: 0,
      gatePassed: true,
      score: 1,
    })
    expect(Date.parse(saved.date)).not.toBeNaN()
  })

  it('exits with code 1 when a hard gate fails', () => {
    const run = cli('--suite', 'EV-99', '--root', 'tests/unit/fixtures/eval-fail')
    expect(run.status, run.stderr).toBe(1)
    expect(run.stdout).toContain('hard gate FAIL (fail-001)')
  })

  it.each([
    ['an unknown suite', ['--suite', 'EV-98']],
    ['no selection', []],
    ['a phase without suites', ['--phase', '00']],
  ])('exits with code 2 for %s', (_, args) => {
    expect(cli(...args).status).toBe(2)
  })
})

describe('gates', () => {
  const testCase: EvalCase = {
    id: 'a',
    lang: 'en',
    input: 'x',
    expect: { preserve: ['5'], must_contain: ['five'] },
  }
  const suiteWith = (run: EvalProvider['run']): Suite => ({
    id: 'EV-00',
    dataset: 'unused',
    promptVersion: '1',
    provider: { name: 'fake', model: 'fake-1', run },
    hardChecks: ['preserve'],
    target: 0.9,
  })

  it('a missed soft target does not fail the hard gate', async () => {
    const result = await runSuite(
      suiteWith(() => Promise.resolve({ output: '5', costUsd: 0.5 })),
      [testCase],
    )
    expect(result).toMatchObject({
      gatePassed: true,
      targetMet: false,
      score: 0,
      costEstimateUsd: 0.5,
    })
  })

  it('a provider error fails the gate and keeps only the error type', async () => {
    const failure = Object.assign(new Error('key sk-secret rejected'), { type: 'auth' })
    const result = await runSuite(
      suiteWith(() => Promise.reject(failure)),
      [testCase],
    )
    expect(result).toMatchObject({ gatePassed: false, hardFailures: ['a'], score: 0 })
    expect(JSON.stringify(result)).not.toContain('sk-secret')
  })

  it.each([{ rubric: 'natural' }, { must_contain: ['x'] }])(
    'BUG-001 a provider error fails the run when the case expects only %j',
    async (expected) => {
      const suite = suiteWith(() => Promise.reject(new Error('down')))
      const result = await runSuite(suite, [{ ...testCase, expect: expected }])
      expect(result).toMatchObject({ gatePassed: false, hardFailures: ['a'] })
    },
  )

  it('BUG-002 a judge error leaves the hard gate passing and the rubric not scored', async () => {
    const suite = suiteWith(() => Promise.resolve({ output: '5' }))
    suite.judge = { score: () => Promise.reject(new TypeError('judge down')) }
    const rubricCase = { ...testCase, expect: { preserve: ['5'], rubric: 'natural' } }
    const result = await runSuite(suite, [rubricCase])
    expect(result.gatePassed).toBe(true)
    expect(result.cases[0]).toMatchObject({ rubricScore: null, rubricError: 'TypeError' })
    expect(result.cases[0]?.error).toBeUndefined()
  })

  it('aborts a case that runs too long', async () => {
    const hang: EvalProvider['run'] = (_, signal) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason))
      })
    const result = await runSuite(suiteWith(hang), [testCase], 10)
    expect(result.cases[0]?.error).toBe('TimeoutError')
  })
})
