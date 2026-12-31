import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { openCapture } from '../../overlay/capture'
import { failureReason } from '../../overlay/recorder'
import type { AudioInput } from '@shared/audio-input'
import { MIC_TEST_MS, RECORDING_MESSAGES } from '@shared/constants'
import { startMicrophoneTest, type MicrophoneTestState } from './mic-test'

const TEXT = {
  level: 'Microphone level',
  start: 'Test microphone',
  stop: 'Stop and play back',
  states: {
    idle: `Records up to ${MIC_TEST_MS / 1000} seconds and plays it back. Nothing is saved or sent.`,
    starting: 'Starting microphone',
    recording: 'Recording. Say something.',
    playing: 'Playing back',
  } satisfies Record<MicrophoneTestState, string>,
}

export function MicrophoneTest({ input }: { input: AudioInput }) {
  const [state, setState] = useState<MicrophoneTestState>('idle')
  const [level, setLevel] = useState(0)
  const [message, setMessage] = useState('')
  const test = useRef<ReturnType<typeof startMicrophoneTest>>(undefined)

  useEffect(() => () => test.current?.cancel(), [])

  function start(): void {
    test.current?.cancel()
    setMessage('')
    test.current = startMicrophoneTest({
      open: (onLost) => openCapture(onLost, input),
      onState: setState,
      onLevel: setLevel,
      onUsedDefault: () => setMessage(RECORDING_MESSAGES.defaultMicrophone),
      onFailed: (error) => setMessage(RECORDING_MESSAGES[failureReason(error)]),
    })
  }

  return (
    <div className="space-y-3 py-3">
      <div className="flex items-center gap-4">
        {state === 'recording' ? (
          <Button variant="outline" onClick={() => test.current?.stop()}>
            {TEXT.stop}
          </Button>
        ) : (
          <Button variant="outline" disabled={state !== 'idle'} onClick={start}>
            {TEXT.start}
          </Button>
        )}
        <Progress aria-label={TEXT.level} value={level} />
      </div>
      <p role="status" className="text-sm text-muted-foreground">
        {TEXT.states[state]}
        {message && <span className="block">{message}</span>}
      </p>
    </div>
  )
}
