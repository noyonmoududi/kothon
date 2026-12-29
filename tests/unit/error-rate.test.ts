import { describe, expect, it } from 'vitest'
import { countErrors, normalizeTranscript } from '../../evals/error-rate'
import { runSuite } from '../../evals/runner'
import { fakeProvider } from '../../evals/suites/fake-provider'
import { parseCases, type Suite } from '../../evals/suite'

describe('error rates', () => {
  it('ignores case, punctuation and digit grouping but keeps decimals', () => {
    expect(normalizeTranscript('Pay 12,450 Taka, now. It is 3.5!')).toBe(
      'pay 12450 taka now it is 3.5',
    )
    expect(normalizeTranscript('আমি যাচ্ছি।')).toBe('আমি যাচ্ছি')
  })

  it('counts wrong, missing and added words', () => {
    expect(countErrors('I go to the office', 'I go the big office')).toMatchObject({
      wordErrors: 2,
      words: 5,
    })
    expect(countErrors('cat', 'cut')).toEqual({ wordErrors: 1, words: 1, charErrors: 1, chars: 3 })
    expect(countErrors('one two', '')).toMatchObject({ wordErrors: 2, charErrors: 6 })
  })

  const cases = parseCases(
    [
      { id: 'a', lang: 'en', input: 'a.wav', expect: { transcript: 'one two three four' } },
      { id: 'b', lang: 'bn', input: 'b.wav', expect: { transcript: 'আমি যাই' } },
    ]
      .map((c) => JSON.stringify(c))
      .join('\n'),
  )
  const suite = (baselineWer?: Record<string, number>): Suite => ({
    id: 'EV-01',
    dataset: 'none',
    promptVersion: 'none',
    provider: fakeProvider({ a: { output: 'one two tree four' }, b: { output: 'আমি যাই।' } }),
    hardChecks: [],
    target: 0,
    baselineWer,
  })

  it('reports each language apart', async () => {
    const result = await runSuite(suite(), cases)
    expect(result.errorRates).toMatchObject({ en: { wer: 0.25 }, bn: { wer: 0, cer: 0 } })
    expect(result.gatePassed).toBe(true)
  })

  it('fails a run more than 2 points worse than the baseline', async () => {
    await expect(runSuite(suite({ en: 0.24, bn: 0 }), cases)).resolves.toMatchObject({
      gatePassed: true,
    })
    await expect(runSuite(suite({ en: 0.2, bn: 0 }), cases)).resolves.toMatchObject({
      gatePassed: false,
      hardFailures: ['wer-en'],
    })
  })
})
