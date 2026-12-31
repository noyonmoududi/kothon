import type { NewDictation } from '@shared/history'
import {
  DICTATION_MESSAGES as TEXT,
  INSERT_MESSAGES,
  STT_TIMEOUT_MS,
  STT_TIMEOUT_PER_MINUTE_MS,
} from '@shared/constants'
import { detectedLabel, languageHint, spokenLanguage } from '@shared/language'
import type { OverlayView } from '@shared/overlay'
import type { Settings } from '@shared/schemas'
import { wavDurationMs } from '@shared/wav'
import type { Inserter } from './insert/insert'
import { transcribeWithFallback, type TranscribeResult } from './providers/fallback'
import type { ChainEntry } from './providers/registry'
import { lightPunctuation } from './punctuation'

export interface PipelineDeps {
  chain: () => ChainEntry[]
  getSettings: () => Pick<Settings, 'language' | 'outputMode' | 'historyEnabled'>
  inserter: Pick<Inserter, 'insert'>
  save: (record: NewDictation) => void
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
  /** The text was not obtained or was lost, so the same audio is worth sending again. */
  canRetry: boolean
}

type Failed = Extract<TranscribeResult, { ok: false }>

/** Abort reason when all data was cleared: unlike after a cancel, nothing may be saved. */
export const DATA_CLEARED = 'data_cleared'

const PREVIEW_LENGTH = 200

/** How long each provider gets for this recording. */
function timeoutFor(audio: Buffer): number {
  const minutes = (wavDurationMs(new Uint8Array(audio).buffer) ?? 0) / 60_000
  return Math.round(STT_TIMEOUT_MS + minutes * STT_TIMEOUT_PER_MINUTE_MS)
}

function failureMessage({ kind, failures, skipped }: Failed): string {
  if (failures.length > 0) return TEXT.failed[kind]
  // Language is only checked for a provider with a key, so that is the more exact reason.
  if (skipped.some(({ reason }) => reason === 'unsupported_language')) return TEXT.noProvider
  if (skipped.some(({ reason }) => reason === 'no_key')) return TEXT.noKey
  return TEXT.disabled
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
        const providers = chain()
        const result = await transcribeWithFallback(providers, {
          audio,
          mime: 'audio/wav',
          lang: languageHint(language),
          signal,
          timeoutMs: timeoutFor(audio),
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
        const provider =
          providers.find(({ id }) => id === result.providerId)?.name ?? result.providerId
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
        if (signal.reason === DATA_CLEARED) return cancelled
        // Read now, so turning history off also covers the dictation in progress.
        let saved = false
        if (getSettings().historyEnabled) {
          try {
            save({
              text,
              rawText: result.text,
              lang: spoken.lang,
              mode: 'dictation',
              providerId: result.providerId,
              source: 'hotkey',
            })
            saved = true
          } catch (error) {
            log.warn('The dictation could not be saved to history', error)
          }
        }
        if (signal.aborted) return cancelled
        if (!inserted.ok) {
          // Without the note when it can be retried: the result of the retry carries it.
          const message = saved ? [TEXT.clipboard, note].filter(Boolean).join(' ') : TEXT.lost
          return outcome({ state: 'error', message, ...labels }, !saved)
        }

        const copied =
          inserted.method === 'copied'
            ? inserted.reason
              ? INSERT_MESSAGES[inserted.reason]
              : TEXT.copied
            : undefined
        // The note about the recording is shown however the text was delivered.
        const warning = [copied, note].filter(Boolean).join(' ') || undefined
        return outcome({
          state: 'done',
          message: warning ?? text.slice(0, PREVIEW_LENGTH),
          ...(warning && { notice: true }),
          // The text did not get to the cursor, or something about the recording needs saying.
          ...((note || (inserted.method !== 'pasted' && inserted.reason)) && { urgent: true }),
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
