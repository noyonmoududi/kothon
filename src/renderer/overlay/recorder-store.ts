import { useSyncExternalStore } from 'react'
import { openCapture } from './capture'
import { createRecorder } from './recorder'

let analyser: AnalyserNode | undefined
const listeners = new Set<() => void>()

const recorder = createRecorder({
  open: openCapture,
  // TODO(P02-F05): send the audio and report errors to main.
  onRecorded: () => {},
  onFailed: () => {},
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
