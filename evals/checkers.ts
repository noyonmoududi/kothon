import { isDeepStrictEqual } from 'node:util'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { countErrors, type ErrorCounts } from './error-rate'
import type { CaseExpect, ProviderOutput } from './suite'

/** Deterministic checks, named after their `expect` key. */
export const CHECK_NAMES = [
  'exact',
  'must_contain',
  'must_not_contain',
  'preserve',
  'json_schema',
  'tool_call',
  'transcript',
] as const
export type CheckName = (typeof CHECK_NAMES)[number]

export interface CheckResult {
  name: CheckName
  pass: boolean
  detail?: string
  /** Only for `transcript`: what the suite's error rates are summed from. */
  errors?: ErrorCounts
}

/** Strict mode throws on a broken schema and on typos such as "requried". */
export function compileSchema(schema: Record<string, unknown>) {
  return new Ajv2020({ strict: true, allErrors: true }).compile(schema)
}

const nfc = (text: string) => text.normalize('NFC')

/**
 * True when `item` appears as a whole token: "5" is not preserved by "15", "5.5", "5:30", "1/5"
 * or "-5".
 * Suffixed forms (Bangla case endings) do not match, so list the form the output must keep.
 */
export function isPreserved(output: string, item: string): boolean {
  const escaped = nfc(item).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const word = '[\\p{L}\\p{M}\\p{N}]'
  // A minus after a letter or digit is a hyphen or a range ("COVID-19", "10-15"), not a sign.
  const notNumberTail = `(?<!\\p{N}[.,:/])(?<!(?<!${word})[-−]\\p{Sc}?)`
  const before = `(?<!${word})${/^\p{N}/u.test(item) ? notNumberTail : ''}`
  const after = `(?!${word})${/\p{N}$/u.test(item) ? '(?![.,:/]\\p{N})' : ''}`
  return new RegExp(before + escaped + after, 'u').test(nfc(output))
}

function listResult(name: CheckName, label: string, offending: string[]): CheckResult {
  if (offending.length === 0) return { name, pass: true }
  return { name, pass: false, detail: `${label}: ${offending.join(', ')}` }
}

function matchesSchema(output: string, schema: Record<string, unknown>): CheckResult {
  let value: unknown
  try {
    value = JSON.parse(output)
  } catch {
    return { name: 'json_schema', pass: false, detail: 'output is not JSON' }
  }
  const validate = compileSchema(schema)
  if (validate(value)) return { name: 'json_schema', pass: true }
  const detail = validate.errors?.map((e) => `${e.instancePath || '/'} ${e.message}`).join(', ')
  return { name: 'json_schema', pass: false, detail }
}

/** `null` means no tool may be called. Otherwise exactly one call, with these arguments if given. */
function matchesToolCall(
  calls: NonNullable<ProviderOutput['toolCalls']>,
  expected: NonNullable<CaseExpect['tool_call']> | null,
): CheckResult {
  const [call] = calls
  const pass =
    expected === null
      ? calls.length === 0
      : calls.length === 1 &&
        call?.name === expected.name &&
        (expected.args === undefined || isDeepStrictEqual(call.args, expected.args))
  if (pass) return { name: 'tool_call', pass }
  return { name: 'tool_call', pass, detail: `got ${JSON.stringify(calls)}` }
}

export function runChecks(result: ProviderOutput, expect: CaseExpect): CheckResult[] {
  const { output, toolCalls = [] } = result
  const text = nfc(output)
  const checks: CheckResult[] = []
  if (expect.exact !== undefined) {
    checks.push({ name: 'exact', pass: text.trim() === nfc(expect.exact).trim() })
  }
  if (expect.must_contain) {
    const missing = expect.must_contain.filter((item) => !text.includes(nfc(item)))
    checks.push(listResult('must_contain', 'missing', missing))
  }
  if (expect.must_not_contain) {
    const found = expect.must_not_contain.filter((item) => text.includes(nfc(item)))
    checks.push(listResult('must_not_contain', 'found', found))
  }
  if (expect.preserve) {
    const lost = expect.preserve.filter((item) => !isPreserved(output, item))
    checks.push(listResult('preserve', 'lost', lost))
  }
  if (expect.json_schema) checks.push(matchesSchema(output, expect.json_schema))
  if (expect.tool_call !== undefined) checks.push(matchesToolCall(toolCalls, expect.tool_call))
  if (expect.transcript !== undefined) {
    const errors = countErrors(expect.transcript, output)
    const pass = errors.charErrors === 0
    const detail = pass ? undefined : `${errors.wordErrors} of ${errors.words} words wrong`
    checks.push({ name: 'transcript', pass, detail, errors })
  }
  return checks
}

/** Second-model judge for open-ended quality. Scores are advisory unless a suite says otherwise. */
export interface RubricJudge {
  score(input: string, output: string, rubric: string, signal: AbortSignal): Promise<number | null>
}

/** Placeholder until a suite needs a real judge model: every rubric is reported as not scored. */
export const stubJudge: RubricJudge = { score: () => Promise.resolve(null) }
