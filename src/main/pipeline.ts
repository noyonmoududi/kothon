import { DICTATION_MESSAGES as TEXT, INSERT_MESSAGES, PROVIDER_NAMES } from '@shared/constants'
import { detectedLabel, languageHint, spokenLanguage, type Language } from '@shared/language'
import type { OverlayView } from '@shared/overlay'
import type { Settings } from '@shared/schemas'
import type { Inserter } from './insert/insert'
import { transcribeWithFallback, type TranscribeResult } from './providers/fallback'
import type { ChainEntry } from './providers/registry'
import { lightPunctuation } from './punctuation'

/** One finished dictation, as history keeps it. */
export interface DictationRecord {
  text: string
  rawText: string
  lang?: Language
  mode: 'dictation'
  providerId: string
  source: 'hotkey'
}

export interface PipelineDeps {
  chain: () => ChainEntry[]
  getSettings: () => Pick<Settings, 'language' | 'outputMode'>
  inserter: Pick<Inserter, 'insert'>
  save: (record: DictationRecord) => void
  log: { warn: (message: string, error?: unknown) => void }
}

export interface PipelineRequest {
  audio: Buffer
  targetWindow: bigint
  signal: AbortSignal
  /** Said together with the result, for example that the length limit was reached. */
  note?: string
}

export interface PipelineOutcome {
  /** What the overlay shows next. `null` after a cancel. */
  view: OverlayView
  /** Every provider that was tried failed, so the same audio is worth sending again. */
  canRetry: boolean
}

type Failed = Extract<TranscribeResult, { ok: false }>

const PREVIEW_LENGTH = 200

function failureMessage({ kind, failures, skipped }: Failed): string {
  if (failures.length > 0) return TEXT.failed[kind]
  return skipped.some(({ reason }) => reason === 'no_key') ? TEXT.noKey : TEXT.noProvider
}

/** Speech to text at the cursor: the provider chain, punctuation, output and history. */
export function createPipeline({ chain, getSettings, inserter, save, log }: PipelineDeps) {
  const outcome = (view: OverlayView, canRetry = false): PipelineOutcome => ({ view, canRetry })
  const cancelled = outcome(null)

  return {
    /** Never throws. */
    async run(request: PipelineRequest): Promise<PipelineOutcome> {
      const { audio, signal, note } = request
      try {
        const { language, outputMode } = getSettings()
        const result = await transcribeWithFallback(chain(), {
          audio,
          mime: 'audio/wav',
          lang: languageHint(language),
          signal,
        })
        if (signal.aborted) return cancelled
        if (!result.ok) {
          return outcome(
            { state: 'error', message: failureMessage(result) },
            result.failures.length > 0,
          )
        }

        const spoken = spokenLanguage(language, result)
        const text = lightPunctuation(result.text)
        const provider = PROVIDER_NAMES[result.providerId] ?? result.providerId
        const labels = { provider, language: detectedLabel(language, spoken) }
        if (!text) return outcome({ state: 'error', message: TEXT.noSpeech, ...labels })

        const inserted = await inserter.insert({
          text,
          mode: outputMode,
          targetWindow: request.targetWindow,
          signal,
        })
        // Cancelled before anything reached the screen or the clipboard.
        if (!inserted.ok && inserted.error === 'cancelled') return cancelled
        try {
          save({
            text,
            rawText: result.text,
            lang: spoken.lang,
            mode: 'dictation',
            providerId: result.providerId,
            source: 'hotkey',
          })
        } catch (error) {
          log.warn('The dictation could not be saved to history', error)
        }
        if (signal.aborted) return cancelled
        if (!inserted.ok) {
          return outcome({ state: 'error', message: TEXT.clipboard, ...labels })
        }

        const warning =
          inserted.method === 'copied'
            ? inserted.reason
              ? INSERT_MESSAGES[inserted.reason]
              : TEXT.copied
            : note
        return outcome({
          state: 'done',
          message: warning ?? text.slice(0, PREVIEW_LENGTH),
          ...(warning && { notice: true }),
          ...labels,
        })
      } catch (error) {
        log.warn('The dictation failed', error)
        return signal.aborted
          ? cancelled
          : outcome({ state: 'error', message: TEXT.failed.unknown })
      }
    },
  }
}

export type Pipeline = ReturnType<typeof createPipeline>
