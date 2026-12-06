const BGM_MELODY = [
  523.25, 659.25, 783.99, 659.25, 587.33, 659.25,
  523.25, 392.0, 440.0, 523.25, 659.25, 587.33,
];

export class AudioSystem {
  private audioCtx: AudioContext | null = null;
  private soundEnabled = true;
  private bgmStep = 0;
  private bgmInterval: number | null = null;

  private ensureAudio(): AudioContext | null {
    if (!this.soundEnabled) return null;
    if (!this.audioCtx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) this.audioCtx = new AC();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  public isEnabled(): boolean {
    return this.soundEnabled;
  }

  public setEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
    if (enabled) {
      this.playChimeNotes([523.25, 659.25], 0.08);
      if (this.bgmInterval === null) this.startBGM();
    }
  }

  public playNote(
    freq: number,
    durationSec = 0.35,
    type: OscillatorType = 'triangle',
    peakGain = 0.08
  ): void {
    const ctx = this.ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.05);
  }

  public playMissSound(): void {
    this.playNote(185, 0.16, 'sine', 0.04);
  }

  public playChimeNotes(freqs: number[], stepSec: number): void {
    const ctx = this.ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * stepSec);
      gain.gain.setValueAtTime(0.0001, now + idx * stepSec);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * stepSec + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * stepSec + 0.75);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * stepSec);
      osc.stop(now + idx * stepSec + 0.8);
    });
  }

  public startBGM(): void {
    if (this.bgmInterval !== null) clearInterval(this.bgmInterval);
    this.bgmInterval = window.setInterval(() => {
      if (!this.soundEnabled) return;
      const ctx = this.ensureAudio();
      if (!ctx) return;
      const f = BGM_MELODY[this.bgmStep % BGM_MELODY.length];
      this.bgmStep++;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.025, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.4);
    }, 1250);
  }

  public dispose(): void {
    if (this.bgmInterval !== null) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
  }
}
