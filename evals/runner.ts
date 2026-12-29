import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CHECK_NAMES, runChecks, stubJudge, type CheckResult } from './checkers'
import type { ErrorCounts } from './error-rate'
import type { EvalCase, Suite } from './suite'

export const CASE_TIMEOUT_MS = 60_000
/** `docs/ai-eval.md`: no regression over 2 points of word error rate. */
const WER_MARGIN = 0.02

export interface CaseResult {
  id: string
  output?: string
  checks: CheckResult[]
  /** `null`: the case has a rubric that was not scored. */
  rubricScore?: number | null
  rubricError?: string
  error?: string
}

export interface SuiteResult {
  suite: string
  provider: string
  model: string
  promptVersion: string
  date: string
  costEstimateUsd: number
  /** `null` when the suite has only hard checks. */
  score: number | null
  target: number
  targetMet: boolean
  gatePassed: boolean
  hardFailures: string[]
  cases: CaseResult[]
  /** By language, over the cases with a transcript. Empty for other suites. */
  errorRates: Record<string, { wer: number; cer: number }>
}

/** Only the kind of error: provider messages can echo parts of a request or a key. */
function errorKind(error: unknown): string {
  const { type, name } = (error ?? {}) as { type?: unknown; name?: unknown }
  return String(type ?? name ?? 'unknown')
}

export async function runSuite(
  suite: Suite,
  cases: EvalCase[],
  timeoutMs = CASE_TIMEOUT_MS,
): Promise<SuiteResult> {
  const judge = suite.judge ?? stubJudge
  const results: CaseResult[] = []
  const hardFailures: string[] = []
  const totals: Record<string, ErrorCounts> = {}
  let cost = 0
  let scored = 0
  let passed = 0

  // One case at a time, to stay inside provider rate limits.
  for (const testCase of cases) {
    const { id, input, expect } = testCase
    const expected = CHECK_NAMES.filter((name) => expect[name] !== undefined)
    const signal = AbortSignal.timeout(timeoutMs)
    const result: CaseResult = { id, checks: [] }
    try {
      const response = await suite.provider.run(testCase, signal)
      cost += response.costUsd ?? 0
      result.output = response.output
      result.checks = runChecks(response, expect)
    } catch (error) {
      result.error = errorKind(error)
    }
    if (expect.rubric && result.output !== undefined) {
      // Judge scores are advisory, so a judge error must not fail the case.
      try {
        const judgeSignal = AbortSignal.timeout(timeoutMs)
        result.rubricScore = await judge.score(input, result.output, expect.rubric, judgeSignal)
      } catch (error) {
        result.rubricScore = null
        result.rubricError = errorKind(error)
      }
    }
    results.push(result)

    for (const { errors } of result.checks) {
      if (!errors) continue
      const total = (totals[testCase.lang] ??= { wordErrors: 0, words: 0, charErrors: 0, chars: 0 })
      for (const key of Object.keys(total) as (keyof ErrorCounts)[]) total[key] += errors[key]
    }

    // A case that could not be run fails the run, whatever it expects.
    const failed = (name: (typeof CHECK_NAMES)[number]) =>
      result.error !== undefined || result.checks.some((c) => c.name === name && !c.pass)
    const hardFailed = expected.some((name) => suite.hardChecks.includes(name) && failed(name))
    if (result.error !== undefined || hardFailed) {
      hardFailures.push(id)
    }
    const soft = expected.filter((name) => !suite.hardChecks.includes(name))
    if (soft.length > 0) {
      scored += 1
      if (!soft.some(failed)) passed += 1
    }
  }

  const errorRates: SuiteResult['errorRates'] = {}
  for (const [lang, total] of Object.entries(totals)) {
    const wer = total.wordErrors / total.words
    errorRates[lang] = { wer, cer: total.charErrors / total.chars }
    const baseline = suite.baselineWer?.[lang]
    if (baseline !== undefined && wer > baseline + WER_MARGIN) hardFailures.push(`wer-${lang}`)
  }

  const score = scored > 0 ? passed / scored : null
  return {
    suite: suite.id,
    provider: suite.provider.name,
    model: suite.provider.model,
    promptVersion: suite.promptVersion,
    date: new Date().toISOString(),
    costEstimateUsd: cost,
    score,
    target: suite.target,
    targetMet: score === null || score >= suite.target,
    gatePassed: hardFailures.length === 0,
    hardFailures,
    cases: results,
    errorRates,
  }
}

export function saveResult(result: SuiteResult, dir: string): string {
  mkdirSync(dir, { recursive: true })
  const path = join(dir, `${result.suite}-${result.date.replaceAll(':', '-')}.json`)
  writeFileSync(path, `${JSON.stringify(result, null, 2)}\n`, 'utf8')
  return path
}
