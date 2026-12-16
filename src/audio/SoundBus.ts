/**
 * Procedural WebAudio SFX bus. No sample files.
 * Call resume() from a user gesture before first playback.
 */
export class SoundBus {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceNodes: AudioNode[] = [];
  private ambienceOn = false;

  private ensure(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.85;
      this.master.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private out(): GainNode {
    this.ensure();
    return this.master!;
  }

  async resume(): Promise<void> {
    const ctx = this.ensure();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  }

  /** Noise burst + low boom for deck gun fire. */
  playGun(): void {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    const dest = this.out();

    const noise = this.noiseBuffer(0.12);
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noise;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(1800, t);
    noiseFilter.Q.value = 0.8;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.55, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(dest);
    noiseSrc.start(t);
    noiseSrc.stop(t + 0.12);

    const boom = ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(90, t);
    boom.frequency.exponentialRampToValueAtTime(45, t + 0.22);
    const boomGain = ctx.createGain();
    boomGain.gain.setValueAtTime(0.7, t);
    boomGain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    boom.connect(boomGain);
    boomGain.connect(dest);
    boom.start(t);
    boom.stop(t + 0.26);
  }

  /** Filtered noise splash. */
  playSplash(): void {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    const dest = this.out();

    const noise = this.noiseBuffer(0.35);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, t);
    filter.frequency.exponentialRampToValueAtTime(400, t + 0.3);
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(t);
    src.stop(t + 0.35);
  }

  /** Short metallic hit. */
  playHit(): void {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    const dest = this.out();

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.08);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(t);
    osc.stop(t + 0.13);

    const ring = ctx.createOscillator();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(1400, t);
    ring.frequency.exponentialRampToValueAtTime(700, t + 0.06);
    const ringGain = ctx.createGain();
    ringGain.gain.setValueAtTime(0.18, t);
    ringGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    ring.connect(ringGain);
    ringGain.connect(dest);
    ring.start(t);
    ring.stop(t + 0.09);
  }

  /** Soft UI click. */
  playClick(): void {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    const dest = this.out();

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(440, t + 0.04);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  /** Soft filtered noise loop for wave ambience. */
  setAmbience(on: boolean): void {
    if (on === this.ambienceOn) return;
    this.ambienceOn = on;
    const ctx = this.ensure();

    if (!on) {
      for (const n of this.ambienceNodes) {
        try {
          if ('stop' in n && typeof (n as AudioScheduledSourceNode).stop === 'function') {
            (n as AudioScheduledSourceNode).stop();
          }
          n.disconnect();
        } catch {
          /* already stopped */
        }
      }
      this.ambienceNodes = [];
      if (this.ambienceGain) {
        this.ambienceGain.disconnect();
        this.ambienceGain = null;
      }
      return;
    }

    const gain = ctx.createGain();
    gain.gain.value = 0.06;
    gain.connect(this.out());
    this.ambienceGain = gain;

    const noise = this.noiseBuffer(2);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    filter.Q.value = 0.4;
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 80;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    src.connect(filter);
    filter.connect(gain);
    src.start();
    lfo.start();
    this.ambienceNodes = [src, filter, lfo, lfoGain];
  }

  private noiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ensure();
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }
}

export const soundBus = new SoundBus();
