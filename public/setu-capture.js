/* global AudioWorkletProcessor, registerProcessor, sampleRate */
class SetuCapture extends AudioWorkletProcessor {
  frame = new Int16Array(320);
  offset = 0;
  phase = 0;
  sum = 0;
  count = 0;

  process(inputs) {
    const samples = inputs[0]?.[0];
    if (!samples) return true;
    // Average input samples before decimation. Carry phase across render quanta.
    for (const sample of samples) {
      this.sum += sample;
      this.count++;
      this.phase += 16000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      const value = Math.max(-1, Math.min(1, this.sum / this.count));
      this.frame[this.offset++] = value * (value < 0 ? 32768 : 32767);
      this.sum = 0;
      this.count = 0;
      if (this.offset === this.frame.length) {
        this.port.postMessage(this.frame.buffer, [this.frame.buffer]);
        this.frame = new Int16Array(320);
        this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor("setu-capture", SetuCapture);
