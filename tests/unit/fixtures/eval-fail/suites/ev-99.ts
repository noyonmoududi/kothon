import type { Suite } from '../../../../../evals/suite'
import { fakeProvider } from '../../../../../evals/suites/fake-provider'

/** Deliberately fails its hard gate: the number is changed. */
export const suite: Suite = {
  id: 'EV-99',
  dataset: 'ev-99.jsonl',
  promptVersion: 'none',
  provider: fakeProvider({ 'fail-001': { output: 'The total is 1600 taka.' } }),
  hardChecks: ['preserve'],
  target: 1,
}
