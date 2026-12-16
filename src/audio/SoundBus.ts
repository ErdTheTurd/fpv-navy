/** Original WebAudio SFX (no sample files). */

export class SoundBus {
  private ctx: AudioContext | null = null;
  private ambience: OscillatorNode | null = null;
  private ambienceGain: GainNode | null = null;
  private master: GainNode | null = null;

  private ensure(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  async resume(): Promise<void> {
    const ctx = this.ensure();
    if (ctx.state === 'suspended') await ctx.resume();
  }

  private noise(duration: number, density = 0.5): AudioBufferSourceNode {
    const ctx = this.ensure();
    const n = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      data[i] = (Math.random() * 2 - 1) * density;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    return src;
  }

  playGun(): void {
    const ctx = this.ensure();
    if (!this.master) return;
    const t = ctx.currentTime;
    const boom = ctx.createOscillator();
    boom.type = 'triangle';
    boom.frequency.setValueAtTime(90, t);
    boom.frequency.exponentialRampToValueAtTime(40, t + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    boom.connect(g);
    g.connect(this.master);
    boom.start(t);
    boom.stop(t + 0.25);

    const crack = this.noise(0.12, 0.7);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.35, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    crack.connect(bp);
    bp.connect(cg);
    cg.connect(this.master);
    crack.start(t);
  }

  playSplash(): void {
    const ctx = this.ensure();
    if (!this.master) return;
    const t = ctx.currentTime;
    const src = this.noise(0.35, 0.55);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(200, t + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  playHit(): void {
    const ctx = this.ensure();
    if (!this.master) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(80, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + 0.15);
  }

  playClick(): void {
    const ctx = this.ensure();
    if (!this.master) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = 520;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + 0.06);
  }

  setAmbience(on: boolean): void {
    const ctx = this.ensure();
    if (!this.master) return;
    if (on && !this.ambience) {
      const noise = this.noise(2, 0.2);
      noise.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 280;
      this.ambienceGain = ctx.createGain();
      this.ambienceGain.gain.value = 0.08;
      noise.connect(lp);
      lp.connect(this.ambienceGain);
      this.ambienceGain.connect(this.master);
      noise.start();
      this.ambience = noise as unknown as OscillatorNode;
    } else if (!on && this.ambienceGain) {
      this.ambienceGain.gain.value = 0;
    }
  }
}

export const sound = new SoundBus();