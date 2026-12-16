/** Screen shake, recoil, flashes with ease-out weight. */

export class Juice {
  shakeX = 0;
  shakeY = 0;
  recoilPitch = 0;
  flashAlpha = 0;
  hitFlashAlpha = 0;
  private shakeAmt = 0;
  private recoilAmt = 0;

  shake(amount = 0.35): void {
    this.shakeAmt = Math.max(this.shakeAmt, amount);
  }

  recoil(): void {
    this.recoilAmt = Math.max(this.recoilAmt, 0.12);
    this.shake(0.45);
    this.flashAlpha = 1;
  }

  muzzleFlash(): void {
    this.flashAlpha = 1;
  }

  hitFlash(): void {
    this.hitFlashAlpha = 0.85;
    this.shake(0.25);
  }

  tick(dt: number): void {
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 2.4);
    this.shakeX = (Math.random() - 0.5) * this.shakeAmt * 18;
    this.shakeY = (Math.random() - 0.5) * this.shakeAmt * 14;
    this.recoilAmt = Math.max(0, this.recoilAmt - dt * 1.6);
    this.recoilPitch = this.recoilAmt;
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 4.5);
    this.hitFlashAlpha = Math.max(0, this.hitFlashAlpha - dt * 3.2);
  }
}

export const juice = new Juice();