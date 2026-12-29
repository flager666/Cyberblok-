/** Follows a target like a critically damped spring: never a jolt, whatever the target does. */
export class Eased {
  value = 0;
  private speed = 0;
  constructor(private readonly rate: number) {}
  to(target: number, dt: number, rate = this.rate): number {
    const gap = this.value - target;
    const push = this.speed + rate * gap;
    const decay = Math.exp(-rate * dt);
    this.speed = (this.speed - rate * push * dt) * decay;
    this.value = target + (gap + push * dt) * decay;
    return this.value;
  }
  reset(value = 0): void {
    this.value = value;
    this.speed = 0;
  }
}
