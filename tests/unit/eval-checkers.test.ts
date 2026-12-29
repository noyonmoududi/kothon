import { describe, expect, it } from 'vitest'
import { isPreserved, runChecks, stubJudge } from '../../evals/checkers'
import { parseCases, type CaseExpect } from '../../evals/suite'

const passes = (output: string, expected: CaseExpect) =>
  runChecks({ output }, expected).every((c) => c.pass)

describe('text checkers', () => {
  it('exact ignores outer whitespace only', () => {
    expect(passes(' Hello. \n', { exact: 'Hello.' })).toBe(true)
    expect(passes('Hello', { exact: 'Hello.' })).toBe(false)
  })

  it('must_contain needs every item', () => {
    expect(passes('Rahim and I go', { must_contain: ['Rahim', 'I go'] })).toBe(true)
    expect(passes('Rahim goes', { must_contain: ['Rahim', 'I go'] })).toBe(false)
  })

  it('must_not_contain fails on any item', () => {
    expect(passes('I go', { must_not_contain: ['goes'] })).toBe(true)
    expect(passes('he goes', { must_not_contain: ['went', 'goes'] })).toBe(false)
  })

  it('preserve matches whole names and numbers only', () => {
    expect(isPreserved('Pay Rahim 1500.', '1500')).toBe(true)
    expect(isPreserved('Pay Rahim 1500.', 'Rahim')).toBe(true)
    expect(isPreserved('at 15:00', '5')).toBe(false)
    expect(isPreserved('15000', '1500')).toBe(false)
    expect(isPreserved('1500.5', '1500')).toBe(false)
    expect(isPreserved('1,500', '500')).toBe(false)
    expect(isPreserved('Rahima came', 'Rahim')).toBe(false)
    expect(isPreserved('৫০০ টাকা', '৫০০')).toBe(true)
    expect(isPreserved('৫০০০ টাকা', '৫০০')).toBe(false)
  })
})

describe('number preservation', () => {
  it.each([
    ['-5', '5'],
    ['−5', '5'],
    ['-$5', '5'],
    ['1/5', '5'],
    ['5/1', '5'],
  ])('BUG-006 "%s" does not preserve "%s"', (output, item) => {
    expect(isPreserved(output, item)).toBe(false)
  })

  it.each([
    ['COVID-19 cases', '19'],
    ['pages 10-15', '15'],
    ['it is -5 today', '-5'],
    ['on 12/29', '12/29'],
  ])('BUG-006 "%s" preserves "%s"', (output, item) => {
    expect(isPreserved(output, item)).toBe(true)
  })
})

describe('json_schema checker', () => {
  const schema = {
    type: 'object',
    properties: { n: { type: 'number' } },
    required: ['n'],
    additionalProperties: false,
  }

  it('accepts matching JSON', () => {
    expect(passes('{"n":1}', { json_schema: schema })).toBe(true)
  })

  it.each(['{"n":"1"}', '{"n":1,"extra":2}', '{}', 'not json'])('rejects %s', (output) => {
    expect(passes(output, { json_schema: schema })).toBe(false)
  })
})

describe('tool_call checker', () => {
  const call = { name: 'open_app', args: { app: 'notepad' } }
  const check = (toolCalls: (typeof call)[], tool_call: CaseExpect['tool_call']) =>
    runChecks({ output: '', toolCalls }, { tool_call })[0]?.pass

  it('matches name and arguments', () => {
    expect(check([call], call)).toBe(true)
    expect(check([call], { name: 'open_app' })).toBe(true)
    expect(check([call], { name: 'delete_file' })).toBe(false)
    expect(check([call], { name: 'open_app', args: { app: 'calc' } })).toBe(false)
  })

  it('rejects extra or missing calls', () => {
    expect(check([call, call], call)).toBe(false)
    expect(check([], call)).toBe(false)
  })

  it('null expects no call', () => {
    expect(check([], null)).toBe(true)
    expect(check([call], null)).toBe(false)
  })
})

describe('rubric judge stub', () => {
  it('does not score', async () => {
    await expect(stubJudge.score('a', 'b', 'c', AbortSignal.timeout(1000))).resolves.toBeNull()
  })
})

describe('case format', () => {
  const line = '{"id":"a","lang":"en","input":"x","expect":{"exact":"x"}}'

  it('reads one case per line', () => {
    expect(parseCases(`${line}\r\n\n`)).toHaveLength(1)
  })

  it.each([
    ['BUG-003 an invalid type', { type: 'nope' }],
    ['BUG-003 an unresolved $ref', { $ref: '#/$defs/missing' }],
    ['BUG-004 a misspelled keyword', { type: 'object', requried: ['a'] }],
    ['BUG-004 a required name that is not a property', { type: 'object', required: ['a'] }],
  ])('rejects a schema with %s', (_, json_schema) => {
    const bad = JSON.stringify({ id: 'a', lang: 'en', input: 'x', expect: { json_schema } })
    expect(() => parseCases(bad)).toThrow(/dataset line 1[\s\S]*json_schema/)
  })

  it.each([
    ['an empty dataset', ''],
    ['a duplicate id', `${line}\n${line}`],
    ['an unknown check', line.replace('exact', 'contain')],
    ['a case with no check', line.replace('{"exact":"x"}', '{}')],
    ['invalid JSON', '{'],
  ])('rejects %s', (_, jsonl) => {
    expect(() => parseCases(jsonl)).toThrow(/dataset/)
  })
})
