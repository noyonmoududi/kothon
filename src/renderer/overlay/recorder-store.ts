import { useSyncExternalStore } from 'react'
import { openCapture } from './capture'
import { createRecorder, failureReason } from './recorder'

let analyser: AnalyserNode | undefined
const listeners = new Set<() => void>()

const recorder = createRecorder({
  open: openCapture,
  onRecorded: (id, audio, usedDefaultMicrophone) =>
    void window.kothon.completeRecording({ id, audio, usedDefaultMicrophone }),
  onFailed: (id, error) => void window.kothon.failRecording({ id, reason: failureReason(error) }),
  onAnalyser: (next) => {
    analyser = next
    listeners.forEach((listener) => listener())
  },
})

window.kothon.onRecorderCommand(recorder.handle)

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useAnalyser = (): AnalyserNode | undefined =>
  useSyncExternalStore(subscribe, () => analyser)
