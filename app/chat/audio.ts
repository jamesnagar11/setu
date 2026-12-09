export type Meter = { level: number; low: number; mid: number; high: number };
export const silence: Meter = { level: 0, low: 0, mid: 0, high: 0 };

export class VoiceAudio {
  private context: AudioContext;
  private stream?: MediaStream;
  private input?: MediaStreamAudioSourceNode;
  private worklet?: AudioWorkletNode;
  private mic?: AnalyserNode;
  private output: AnalyserNode;
  private samples = new Float32Array(1024);
  private spectrum = new Uint8Array(512);
  private sources = new Set<AudioBufferSourceNode>();
  private cursor = 0;
  private closed = false;

  constructor() {
    this.context = new AudioContext({ latencyHint: "interactive" });
    this.output = this.context.createAnalyser();
    this.output.fftSize = 1024;
    this.output.connect(this.context.destination);
  }

  async start(signal: AbortSignal, onFrame: ((frame: ArrayBuffer) => void) | undefined, onLost: () => void) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("Microphone access requires a supported browser on HTTPS or localhost.");
    await this.context.resume();
    signal.throwIfAborted();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    if (this.closed || signal.aborted) {
      stream.getTracks().forEach(track => track.stop());
      signal.throwIfAborted();
      return;
    }
    this.stream = stream;
    stream.getAudioTracks().forEach(track => track.addEventListener("ended", onLost, { once: true }));
    this.input = this.context.createMediaStreamSource(stream);
    this.mic = this.context.createAnalyser();
    this.mic.fftSize = 1024;
    this.input.connect(this.mic);
    if (onFrame) {
      await this.context.audioWorklet.addModule("/setu-capture.js");
      signal.throwIfAborted();
      this.worklet = new AudioWorkletNode(this.context, "setu-capture");
      this.worklet.port.onmessage = event => onFrame(event.data);
      this.input.connect(this.worklet);
      // The processor writes silence to its output.
      this.worklet.connect(this.context.destination);
    }
  }

  setMuted(muted: boolean) {
    this.stream?.getAudioTracks().forEach(track => { track.enabled = !muted; });
  }

  measure(playback = false): Meter {
    const analyser = playback ? this.output : this.mic;
    if (!analyser || this.closed) return silence;
    analyser.getFloatTimeDomainData(this.samples);
    analyser.getByteFrequencyData(this.spectrum);
    const binHz = this.context.sampleRate / analyser.fftSize;
    function band(spectrum: Uint8Array, from: number, to: number) {
      let total = 0;
      let count = 0;
      for (let i = Math.max(1, Math.floor(from / binHz)); i <= Math.min(spectrum.length - 1, Math.ceil(to / binHz)); i++) {
        total += spectrum[i];
        count++;
      }
      return count ? total / (255 * count) : 0;
    }
    let sum = 0;
    for (const sample of this.samples) sum += sample * sample;
    return {
      level: Math.sqrt(sum / this.samples.length),
      low: band(this.spectrum, 80, 300),
      mid: band(this.spectrum, 300, 1800),
      high: band(this.spectrum, 1800, 5500),
    };
  }

  play(frame: ArrayBuffer) {
    if (this.closed || !frame.byteLength || frame.byteLength % 2 || frame.byteLength > 48000) return false;
    const data = new DataView(frame);
    const duration = frame.byteLength / 48000;
    if (Math.max(0, this.cursor - this.context.currentTime) + duration > 2) return false;
    const buffer = this.context.createBuffer(1, frame.byteLength / 2, 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < channel.length; i++) channel[i] = data.getInt16(i * 2, true) / 32768;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.output);
    this.cursor = Math.max(this.context.currentTime + 0.04, this.cursor);
    source.start(this.cursor);
    this.cursor += buffer.duration;
    this.sources.add(source);
    source.onended = () => { source.disconnect(); this.sources.delete(source); };
    return true;
  }

  get playing() { return this.sources.size > 0; }

  stopPlayback() {
    this.sources.forEach(source => source.stop());
    this.sources.clear();
    this.cursor = 0;
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.stopPlayback();
    this.stream?.getTracks().forEach(track => track.stop());
    if (this.worklet) {
      this.worklet.port.onmessage = null;
      this.worklet.port.close();
      this.worklet.disconnect();
    }
    this.input?.disconnect();
    void this.context.close().catch(() => undefined);
  }
}
