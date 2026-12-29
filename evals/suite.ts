import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { compileSchema, type CheckName, type RubricJudge } from './checkers'

const items = z.array(z.string().min(1)).min(1)

/** Checked on load, so a broken schema stops the run instead of failing the model. */
const jsonSchema = z.record(z.string(), z.unknown()).superRefine((schema, ctx) => {
  try {
    compileSchema(schema)
  } catch (error) {
    ctx.addIssue({ code: 'custom', message: (error as Error).message })
  }
})

const expectSchema = z
  .strictObject({
    exact: z.string(),
    must_contain: items,
    must_not_contain: items,
    preserve: items,
    json_schema: jsonSchema,
    tool_call: z
      .strictObject({ name: z.string(), args: z.record(z.string(), z.unknown()).optional() })
      .nullable(),
    rubric: z.string().min(1),
    transcript: z.string().min(1),
  })
  .partial()
  .refine((expect) => Object.keys(expect).length > 0, 'expect needs at least one check')

const caseSchema = z.strictObject({
  id: z.string().min(1),
  lang: z.string().min(1),
  input: z.string(),
  expect: expectSchema,
  tags: z.array(z.string()).optional(),
})

export type EvalCase = z.infer<typeof caseSchema>
export type CaseExpect = z.infer<typeof expectSchema>

export interface ProviderOutput {
  output: string
  toolCalls?: { name: string; args: Record<string, unknown> }[]
  costUsd?: number
}

/** Wraps the production code path under test. */
export interface EvalProvider {
  name: string
  model: string
  run(testCase: EvalCase, signal: AbortSignal): Promise<ProviderOutput>
}

export interface Suite {
  /** `EV-xx`, matching the file name `suites/ev-xx.ts`. */
  id: string
  /** File name inside `datasets/`. */
  dataset: string
  promptVersion: string
  provider: EvalProvider
  /** A single failure of one of these fails the run. */
  hardChecks: CheckName[]
  /** Soft target: share of cases (0 to 1) that must pass all their other checks. */
  target: number
  judge?: RubricJudge
  /** Word error rate per language from the first run. More than 2 points worse fails the run. */
  baselineWer?: Record<string, number>
}

export function parseCases(jsonl: string): EvalCase[] {
  const cases: EvalCase[] = []
  const seen = new Set<string>()
  for (const [index, line] of jsonl.split('\n').entries()) {
    if (!line.trim()) continue
    let testCase: EvalCase
    try {
      testCase = caseSchema.parse(JSON.parse(line))
    } catch (error) {
      throw new Error(`dataset line ${index + 1}: ${(error as Error).message}`, { cause: error })
    }
    if (seen.has(testCase.id)) throw new Error(`dataset: duplicate case id ${testCase.id}`)
    seen.add(testCase.id)
    cases.push(testCase)
  }
  // An empty dataset would pass every gate.
  if (cases.length === 0) throw new Error('dataset has no cases')
  return cases
}

export const loadCases = (path: string) => parseCases(readFileSync(path, 'utf8'))
