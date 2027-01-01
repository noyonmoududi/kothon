import { useEffect, useRef } from 'react'

const BARS = 40
/** Quiet speech should still move the bars visibly. */
const GAIN = 3
const REDUCED_MOTION_MS = 250

/** The loudest sample of each slice, as a bar mirrored around the middle. */
function draw(canvas: HTMLCanvasElement, samples: Float32Array): void {
  const context = canvas.getContext('2d')
  if (!context) return
  const { width, height } = canvas
  context.clearRect(0, 0, width, height)
  context.fillStyle = getComputedStyle(canvas).color
  const slice = Math.floor(samples.length / BARS)
  for (let bar = 0; bar < BARS; bar++) {
    let peak = 0
    for (let index = bar * slice; index < (bar + 1) * slice; index++) {
      peak = Math.max(peak, Math.abs(samples[index] ?? 0))
    }
    const size = Math.max(4, Math.min(1, peak * GAIN) * height)
    context.beginPath()
    context.roundRect(
      (bar * width) / BARS,
      (height - size) / 2,
      width / BARS / 2,
      size,
      width / BARS / 4,
    )
    context.fill()
  }
}

export function Waveform({ analyser }: { analyser: AnalyserNode }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const samples = new Float32Array(analyser.fftSize)
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let drawnAt = 0
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick)
      if (calm && time - drawnAt < REDUCED_MOTION_MS) return
      drawnAt = time
      analyser.getFloatTimeDomainData(samples)
      if (canvas.current) draw(canvas.current, samples)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [analyser])

  return (
    <canvas
      ref={canvas}
      width={320}
      height={24}
      aria-hidden
      className="h-6 w-full max-w-80 text-brand"
    />
  )
}
