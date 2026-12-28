class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastPlay: Record<string, number> = {};

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private throttled(key: string, minGapMs: number): boolean {
    const now = performance.now();
    const prev = this.lastPlay[key] ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastPlay[key] = now;
    return true;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  public swing(): void {
    if (!this.throttled('swing', 120)) return;
    this.tone(320, 120, 0.11, 'triangle', 0.06);
  }

  public dash(): void {
    if (!this.throttled('dash', 180)) return;
    this.tone(240, 520, 0.12, 'sine', 0.07);
    this.tone(180, 90, 0.14, 'triangle', 0.04, 0.03);
  }

  public chopWood(): void {
    if (!this.throttled('wood', 90)) return;
    this.tone(165, 82, 0.09, 'square', 0.05);
    this.tone(260, 120, 0.06, 'triangle', 0.04);
  }

  public mineStone(): void {
    if (!this.throttled('stone', 95)) return;
    this.tone(760, 460, 0.08, 'triangle', 0.06);
    this.tone(1120, 880, 0.05, 'sine', 0.04);
  }

  public pickBerry(): void {
    if (!this.throttled('berry', 90)) return;
    this.tone(480, 690, 0.08, 'sine', 0.05);
  }

  public hitEnemy(): void {
    if (!this.throttled('hit', 70)) return;
    this.tone(190, 68, 0.1, 'sawtooth', 0.065);
  }

  public arrow(): void {
    if (!this.throttled('arrow', 110)) return;
    this.tone(620, 260, 0.07, 'triangle', 0.035);
  }

  public lootPickup(): void {
    if (!this.throttled('loot', 80)) return;
    this.tone(540, 760, 0.08, 'sine', 0.055);
    this.tone(760, 980, 0.09, 'sine', 0.05, 0.04);
  }

  public bankSupplies(): void {
    if (!this.throttled('bank', 250)) return;
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.01, 0.24, 'triangle', 0.06, i * 0.055);
    });
  }

  public claimCamp(): void {
    const notes = [261.63, 329.63, 392, 523.25];
    notes.forEach((n, i) => {
      this.tone(n, n, 0.36, 'triangle', 0.085, i * 0.075);
    });
  }

  public build(): void {
    if (!this.throttled('build', 120)) return;
    this.tone(150, 90, 0.11, 'square', 0.065);
    this.tone(330, 440, 0.12, 'triangle', 0.06, 0.06);
  }

  public recruit(): void {
    this.tone(392, 440, 0.12, 'triangle', 0.065);
    this.tone(523.25, 659.25, 0.18, 'triangle', 0.065, 0.07);
  }

  public heal(): void {
    this.tone(420, 630, 0.14, 'sine', 0.06);
    this.tone(630, 840, 0.18, 'sine', 0.05, 0.06);
  }

  public alarm(): void {
    if (!this.throttled('alarm', 3500)) return;
    this.tone(220, 200, 0.28, 'sawtooth', 0.055);
    this.tone(196, 185, 0.36, 'sawtooth', 0.055, 0.22);
  }

  public defeat(): void {
    const notes = [329.63, 293.66, 261.63, 196];
    notes.forEach((n, i) => {
      this.tone(n, n * 0.96, 0.38, 'sawtooth', 0.055, i * 0.13);
    });
  }

  public victory(): void {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.005, 0.42, 'triangle', 0.08, i * 0.09);
    });
  }
}

export const sound = new SoundEngine();
