/**
 * Screen feel: shake, recoil, muzzle/hit flashes with ease-out decay.
 * BattleScene should apply shakeOffsetX/Y to the camera (or HUD layer),
 * recoilPitch to view pitch, and flash alphas as full-screen overlays.
 */
export class Juice {
  shakeOffsetX = 0;
  shakeOffsetY = 0;
  recoilPitch = 0;
  flashAlpha = 0;
  hitFlashAlpha = 0;

  private shakeAmp = 0;
  private shakePhase = 0;
  private recoilAmp = 0;
  private flashAmp = 0;
  private hitAmp = 0;

  shake(amount: number): void {
    this.shakeAmp = Math.max(this.shakeAmp, Math.max(0, amount));
  }

  recoil(): void {
    this.recoilAmp = Math.max(this.recoilAmp, 0.045);
    this.shake(0.012);
  }

  muzzleFlash(): void {
    this.flashAmp = 1;
  }

  hitFlash(): void {
    this.hitAmp = 1;
    this.shake(0.02);
  }

  /** Advance decay. dt in seconds. */
  tick(dt: number): void {
    const d = Math.max(0, dt);

    // Ease-out: amp *= e^(-k*dt)
    this.shakeAmp *= Math.exp(-8 * d);
    this.recoilAmp *= Math.exp(-10 * d);
    this.flashAmp *= Math.exp(-14 * d);
    this.hitAmp *= Math.exp(-9 * d);

    if (this.shakeAmp < 0.0005) this.shakeAmp = 0;
    if (this.recoilAmp < 0.0002) this.recoilAmp = 0;
    if (this.flashAmp < 0.01) this.flashAmp = 0;
    if (this.hitAmp < 0.01) this.hitAmp = 0;

    this.shakePhase += d * 48;
    this.shakeOffsetX = Math.sin(this.shakePhase * 1.7) * this.shakeAmp;
    this.shakeOffsetY = Math.cos(this.shakePhase * 2.1) * this.shakeAmp * 0.75;
    this.recoilPitch = this.recoilAmp;
    this.flashAlpha = this.flashAmp * 0.55;
    this.hitFlashAlpha = this.hitAmp * 0.45;
  }
}

export const juice = new Juice();
