/* global AudioWorkletProcessor, registerProcessor */

/** Hands each block of microphone samples to the page. A message asks for a flush marker. */
class PcmCapture extends AudioWorkletProcessor {
  constructor() {
    super()
    this.port.onmessage = () => this.port.postMessage(null)
  }

  process(inputs) {
    const channel = inputs[0]?.[0]
    if (channel) this.port.postMessage(channel.slice())
    return true
  }
}

registerProcessor('pcm-capture', PcmCapture)
