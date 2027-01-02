import { StreetWalkers, type StreetNow } from '../game/pedestrians';
import { createLocomotionState, stepLocomotion } from '../game/locomotion';
import { PROLOGUE_STROLLS } from './prologueShots';

/** The people under the block in the prologue: each walks straight on, and nobody is in their way. */
export class Strollers extends StreetWalkers {
  constructor() {
    super(PROLOGUE_STROLLS.length);
  }

  override spread(): void {
    this.walkers.forEach((w, i) => {
      const { x, z, toX, toZ, pace } = PROLOGUE_STROLLS[i];
      const yaw = Math.atan2(toX - x, toZ - z);
      const [dirX, dirZ] = [Math.sin(yaw), Math.cos(yaw)];
      Object.assign(w, { out: true, x, z, speed: pace, input: { dirX, dirZ, targetSpeed: pace } });
      Object.assign(w.loco, createLocomotionState(yaw), { mode: 'move', speed: pace, vx: dirX * pace, vz: dirZ * pace });
    });
  }

  override step(dt: number, _now: StreetNow): void {
    for (const w of this.walkers) {
      stepLocomotion(w.loco, w.input, dt);
      w.x += w.loco.vx * dt;
      w.z += w.loco.vz * dt;
      w.speed = Math.hypot(w.loco.vx, w.loco.vz);
    }
  }
}
