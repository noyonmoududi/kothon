import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { runSuite, saveResult, type SuiteResult } from './runner'
import { loadCases, type Suite } from './suite'

const USAGE = 'usage: npm run eval -- --suite EV-xx | --phase NN | --all'
const EXIT_OK = 0
const EXIT_GATE_FAILED = 1
const EXIT_HARNESS_ERROR = 2

const repoRoot = resolve(import.meta.dirname, '..')

function suiteIdsForPhase(phase: string): string[] {
  const phasesDir = join(repoRoot, 'docs', 'phases')
  const dir = readdirSync(phasesDir).find((name) => name.startsWith(`phase-${phase}-`))
  if (!dir) throw new Error(`unknown phase ${phase}`)
  const ids = new Set<string>()
  for (const file of readdirSync(join(phasesDir, dir))) {
    if (!/^F\d\d-.*\.md$/.test(file)) continue
    const text = readFileSync(join(phasesDir, dir, file), 'utf8')
    const list = /^evals:\s*\[([^\]]*)\]/m.exec(text)?.[1] ?? ''
    for (const id of list.split(',')) if (id.trim()) ids.add(id.trim())
  }
  return [...ids].sort()
}

function allSuiteIds(root: string): string[] {
  return readdirSync(join(root, 'suites'))
    .flatMap((file) => /^(ev-\d\d)\.ts$/.exec(file)?.[1]?.toUpperCase() ?? [])
    .sort()
}

async function loadSuite(root: string, id: string): Promise<Suite> {
  if (!/^EV-\d\d$/.test(id)) throw new Error(`bad suite id ${id}`)
  const path = join(root, 'suites', `${id.toLowerCase()}.ts`)
  if (!existsSync(path)) throw new Error(`${id} has no suite file at ${path}`)
  const module = (await import(pathToFileURL(path).href)) as { suite?: Suite }
  if (module.suite?.id !== id) throw new Error(`${path} must export "suite" with id ${id}`)
  return module.suite
}

function report(result: SuiteResult, path: string): void {
  for (const c of result.cases) {
    const failed = c.checks.filter((check) => !check.pass)
    if (c.error) console.log(`  ${c.id}: error ${c.error}`)
    for (const check of failed) {
      console.log(`  ${c.id}: ${check.name} failed ${check.detail ?? ''}`.trimEnd())
    }
    if (c.rubricScore === null)
      console.log(`  ${c.id}: rubric not scored ${c.rubricError ?? ''}`.trimEnd())
  }
  const score =
    result.score === null
      ? 'n/a'
      : `${(result.score * 100).toFixed(0)}% (target ${(result.target * 100).toFixed(0)}%${result.targetMet ? '' : ', MISSED'})`
  const gate = result.gatePassed ? 'PASS' : `FAIL (${result.hardFailures.join(', ')})`
  console.log(`${result.suite}: hard gate ${gate}, score ${score}, ${result.cases.length} cases`)
  for (const [lang, { wer, cer }] of Object.entries(result.errorRates)) {
    console.log(`  ${lang}: WER ${(wer * 100).toFixed(1)}%, CER ${(cer * 100).toFixed(1)}%`)
  }
  console.log(`  saved ${path}`)
}

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      suite: { type: 'string' },
      phase: { type: 'string' },
      all: { type: 'boolean' },
      // For testing the harness against fixture suites.
      root: { type: 'string', default: import.meta.dirname },
      'results-dir': { type: 'string' },
    },
  })
  const { suite, phase, all, root } = values
  if ([suite, phase, all].filter(Boolean).length !== 1) throw new Error(USAGE)
  const resultsDir = values['results-dir'] ?? join(root, 'results')
  const ids = suite ? [suite] : phase ? suiteIdsForPhase(phase) : allSuiteIds(root)
  if (ids.length === 0) throw new Error('no suites to run')

  let gateFailed = false
  let harnessError = false
  for (const id of ids) {
    try {
      const loaded = await loadSuite(root, id)
      const cases = loadCases(join(root, 'datasets', loaded.dataset))
      const result = await runSuite(loaded, cases)
      report(result, saveResult(result, resultsDir))
      if (!result.gatePassed) gateFailed = true
    } catch (error) {
      // A suite that cannot run must not pass, and must not stop the others.
      console.error(`${id}: ${(error as Error).message}`)
      harnessError = true
    }
  }
  if (gateFailed) return EXIT_GATE_FAILED
  return harnessError ? EXIT_HARNESS_ERROR : EXIT_OK
}

try {
  process.exitCode = await main()
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = EXIT_HARNESS_ERROR
}
