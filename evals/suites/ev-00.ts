import type { Suite } from '../suite'
import { fakeProvider } from './fake-provider'

/** Tests the harness itself. It measures no AI quality. */
export const suite: Suite = {
  id: 'EV-00',
  dataset: 'ev-00.jsonl',
  promptVersion: 'none',
  provider: fakeProvider({
    'harness-001': { output: 'Rahim and I go to the office.' },
    'harness-002': { output: '{"total": 1500, "currency": "BDT"}' },
    'harness-003': { output: '', toolCall: { name: 'open_app', args: { app: 'notepad' } } },
  }),
  hardChecks: ['preserve', 'tool_call'],
  target: 1,
}
