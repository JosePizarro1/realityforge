// Short original sounds synthesized with WebAudio. Off by default; nothing is loaded.
export class Sfx {
  private ctx: AudioContext | null = null;
  enabled = false;

  /** Toggles sound. Must be called from a user gesture so the browser allows audio. */
  toggle(): boolean {
    this.enabled = !this.enabled;
    if (this.enabled) {
      try {
        this.ctx ??= new AudioContext();
        void this.ctx.resume();
      } catch {
        this.enabled = false; // no WebAudio: stay silent
      }
    }
    return this.enabled;
  }

  get state(): string {
    return this.ctx?.state ?? 'none';
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType, gain: number, endFreq = freq) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private play(fn: () => void) {
    if (!this.enabled || !this.ctx) return;
    try {
      fn();
    } catch {
      /* audio is decoration only */
    }
  }

  launch(): void {
    this.play(() => this.tone(220, 0, 0.18, 'triangle', 0.08, 520));
  }

  score(): void {
    this.play(() => {
      this.tone(523.25, 0, 0.14, 'square', 0.05);
      this.tone(659.25, 0.09, 0.14, 'square', 0.05);
      this.tone(783.99, 0.18, 0.28, 'triangle', 0.08);
      this.tone(1567.98, 0.2, 0.3, 'sine', 0.03);
    });
  }

  miss(): void {
    this.play(() => this.tone(196, 0, 0.32, 'sawtooth', 0.045, 98));
  }
}
