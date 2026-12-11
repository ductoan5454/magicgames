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

  chord(freqs: number[], durationMs = 160, type: OscillatorType = 'triangle'): void {
    freqs.forEach((f, i) => setTimeout(() => this.tone(f, durationMs, type, 0.18), i * 60));
  }
}
