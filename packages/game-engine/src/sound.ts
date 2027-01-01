/** Procedural sound manager (WebAudio oscillators). No external audio assets needed. */
export class SoundManager {
  private ctx: AudioContext | null = null;
  muted = false;
  volume = 0.6;

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
    if (!Ctor) return null;
    try { this.ctx = new Ctor(); } catch { this.ctx = null; }
    return this.ctx;
  }

  /** Must be called from a user gesture on some browsers. */
  unlock(): void { const c = this.ensure(); if (c && c.state === 'suspended') void c.resume(); }

  tone(freq: number, durationMs = 90, type: OscillatorType = 'sine', gain = 0.25, slideTo?: number): void {
    if (this.muted || this.volume <= 0) return;
    const c = this.ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + durationMs / 1000);
    g.gain.setValueAtTime(gain * this.volume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + durationMs / 1000 + 0.02);
  }

  private loop: { osc: OscillatorNode; g: GainNode } | null = null;
  /** Continuous engine hum. Call it every frame: it fades out by itself when the calls stop (pause, menu, end). */
  hum(freq: number, gain = 0.04): void {
    const c = this.muted || this.volume <= 0 ? null : this.ensure();
    if (!c) return;
    if (!this.loop) {
      const osc = c.createOscillator(), low = c.createBiquadFilter(), g = c.createGain();
      osc.type = 'sawtooth'; low.type = 'lowpass'; low.frequency.value = 520; g.gain.value = 0;
      osc.connect(low).connect(g).connect(c.destination); osc.start();
      this.loop = { osc, g };
    }
    const now = c.currentTime, { osc, g } = this.loop;
    osc.frequency.setTargetAtTime(freq, now, 0.05);
    g.gain.cancelScheduledValues(now);
    g.gain.setTargetAtTime(gain * this.volume, now, 0.04);
    g.gain.setTargetAtTime(0, now + 0.16, 0.05);
  }

  /** Short filtered noise: tyre screech, nitro whoosh, crash. */
  noise(durationMs = 300, gain = 0.15, freq = 900): void {
    const c = this.muted || this.volume <= 0 ? null : this.ensure();
    if (!c) return;
    const n = Math.floor(c.sampleRate * durationMs / 1000), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource(), band = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; band.type = 'bandpass'; band.frequency.value = freq; g.gain.value = gain * this.volume;
    src.connect(band).connect(g).connect(c.destination); src.start();
  }

  chord(freqs: number[], durationMs = 160, type: OscillatorType = 'triangle'): void {
    freqs.forEach((f, i) => setTimeout(() => this.tone(f, durationMs, type, 0.18), i * 60));
  }
}
