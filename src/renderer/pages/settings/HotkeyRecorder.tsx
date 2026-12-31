import { useEffect, useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import type { HotkeyResult } from '@/lib/hooks/use-settings'
import { hotkeyLabel, readHotkey } from '@shared/hotkey'

const TEXT = {
  hint: 'Select the button, then press the new keys.',
  recording: 'Press the new keys…',
  cancelHint: 'Press Esc to keep the current hotkey.',
  invalid: 'Use Ctrl, Alt or Win together with a letter, a digit, Space or F1 to F24.',
  reserved: (keys: string) => `${keys} is needed by other apps. Choose another combination.`,
  taken: (keys: string) =>
    `${keys} is already in use. Choose another combination, or close the app that uses it and try again.`,
  failed: 'The hotkey could not be saved. Try again.',
  none: 'None',
  clear: 'Remove',
}

const MODIFIER_KEYS = ['Control', 'Alt', 'AltGraph', 'Shift', 'Meta']

interface HotkeyRecorderProps {
  id: string
  label: string
  /** Missing when no hotkey is set. */
  value?: string
  onRecord: (accelerator: string) => Promise<HotkeyResult>
  /** Offers a button that removes the hotkey. */
  onClear?: () => Promise<HotkeyResult>
}

export function HotkeyRecorder({ id, label, value, onRecord, onClear }: HotkeyRecorderProps) {
  const shown = value ? hotkeyLabel(value) : TEXT.none
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState<string>()

  // The current hotkey would otherwise start a dictation instead of arriving here.
  useEffect(() => {
    if (!recording) return
    void window.kothon.captureHotkey(true)
    return () => void window.kothon.captureHotkey(false)
  }, [recording])

  async function onKeyDown(event: KeyboardEvent) {
    // Tab alone still moves on, which ends the recording.
    if (!recording || event.key === 'Tab') return
    // Keeps the keys from the button itself and from app shortcuts such as Ctrl+K.
    event.preventDefault()
    event.stopPropagation()
    if (event.repeat || MODIFIER_KEYS.includes(event.key)) return
    if (event.key === 'Escape') return setRecording(false)

    const read = readHotkey(event)
    if (!read.ok) {
      setError(read.reason === 'invalid' ? TEXT.invalid : TEXT.reserved(hotkeyLabel(read.keys)))
      return
    }
    setRecording(false)
    const result = await onRecord(read.accelerator)
    if (result === 'taken') setError(TEXT.taken(hotkeyLabel(read.accelerator)))
    else setError(result === 'failed' ? TEXT.failed : undefined)
  }

  return (
    <div className="space-y-2 py-3">
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={id}>{label}</Label>
        {onClear && value && (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            aria-label={`${TEXT.clear}: ${label}`}
            onClick={() =>
              void onClear().then((result) =>
                setError(result === 'failed' ? TEXT.failed : undefined),
              )
            }
          >
            {TEXT.clear}
          </Button>
        )}
        <Button
          id={id}
          variant="outline"
          className="w-56"
          aria-label={`${label}: ${recording ? TEXT.recording : shown}`}
          aria-describedby={`${id}-hint`}
          onClick={() => {
            setError(undefined)
            setRecording(true)
          }}
          onKeyDown={(event) => void onKeyDown(event)}
          onBlur={() => setRecording(false)}
        >
          {recording ? TEXT.recording : shown}
        </Button>
      </div>
      <p id={`${id}-hint`} aria-live="polite" className="text-sm text-muted-foreground">
        {recording ? TEXT.cancelHint : TEXT.hint}
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
