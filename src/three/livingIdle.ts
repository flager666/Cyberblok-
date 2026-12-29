import * as THREE from 'three';
import type { HumanoidRig } from './proceduralGait';
import { bakeKeyedClip, type PoseContext } from './prologueChoreography';

/**
 * Living stand for the player, baked over Fagatka's mocap `wait` (hands on hips, weight on the
 * right leg). The mocap sways the body a little but locks the head (0.1° over 6 s) and never
 * breathes, so a standing Fagatka read as a paused frame. Layered on top, every motion periodic
 * within the loop so it repeats without a seam:
 * - breathing, three breaths per 12 s (in-breath shorter than the out-breath): the chest lifts and
 *   opens, the shoulders rise; the head stays level;
 * - the gaze wanders slowly (yaw ±5°, a little pitch and tilt), shared between neck and head;
 * - the hands stay where the mocap rests them on the hips: the arms re-reach every frame, keeping
 *   the mocap's own elbow and upper-arm roll.
 */

export const LIVING_IDLE_CLIP = 'idle_live';

/** Seconds per breath, rounded so a whole number of breaths fills the loop. */
const BREATH_SECONDS = 4;
const FPS = 15;

/** 0 (breathed out) .. 1 (breathed in): in-breath over 40% of the cycle, out-breath over 60%. */
export function breathAt(phase: number): number {
  const p = ((phase % 1) + 1) % 1;
  const s = (x: number) => x * x * (3 - 2 * x);
  return p < 0.4 ? s(p / 0.4) : 1 - s((p - 0.4) / 0.6);
}

/**
 * Moves the wrist back to `target` and the hand to `rotation` (model space) by bending the elbow and
 * swinging the whole arm, so the arm keeps the roll it already has (an IK solve from scratch would
 * twist the upper arm away from the mocap).
 */
function keepHand(ctx: PoseContext, side: 1 | -1, target: THREE.Vector3, rotation: THREE.Quaternion): void {
  const s = side === 1 ? ctx.rig.left : ctx.rig.right;
  const shoulder = ctx.pos(s.upperarm);
  const elbow = ctx.pos(s.forearm);
  const u = shoulder.clone().sub(elbow);
  const w = ctx.pos(s.hand).sub(elbow);
  const a = u.length();
  const b = w.length();
  const d = THREE.MathUtils.clamp(target.distanceTo(shoulder), Math.abs(a - b) + 1e-5, a + b - 1e-5);
  const want = Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  const hinge = new THREE.Vector3().crossVectors(u, w);
  if (hinge.lengthSq() > 1e-12) {
    ctx.turn(s.forearm, new THREE.Quaternion().setFromAxisAngle(hinge.normalize(), want - u.angleTo(w)));
  }
  const now = ctx.pos(s.hand).sub(shoulder);
  const to = target.clone().sub(shoulder);
  if (now.lengthSq() > 1e-12 && to.lengthSq() > 1e-12) {
    ctx.turn(s.upperarm, new THREE.Quaternion().setFromUnitVectors(now.normalize(), to.normalize()));
  }
  ctx.turn(s.hand, rotation.clone().multiply(ctx.rotation(s.hand).invert()));
}

/**
 * Bakes the living stand over `base` (a whole number of base loops, ~12 s). `handsOut`: the wrists
 * stay at least this far to the side of the middle of the hips (share of the height of the hips),
 * for a mocap that puts a hand into the hip instead of on it.
 */
export function bakeLivingIdleClip(
  model: THREE.Object3D,
  rig: HumanoidRig,
  base: THREE.AnimationClip,
  name = LIVING_IDLE_CLIP,
  handsOut = 0
): THREE.AnimationClip {
  const baseDur = Math.max(base.duration, 0.5);
  const duration = baseDur * Math.max(1, Math.round(12 / baseDur));
  const breaths = Math.max(1, Math.round(duration / BREATH_SECONDS));
  const wave = (cycles: number, t: number, offset = 0) => Math.sin(2 * Math.PI * (cycles * t / duration + offset));
  const chest = rig.spine[rig.spine.length - 1];
  const lowerChest = rig.spine.length > 1 ? rig.spine[rig.spine.length - 2] : null;
  const clavicle = (side: 1 | -1) => {
    const p = (side === 1 ? rig.left : rig.right).upperarm.parent;
    return p && (p as THREE.Bone).isBone && p !== chest ? p : null;
  };

  const clip = bakeKeyedClip(
    model,
    rig,
    name,
    duration,
    FPS,
    true,
    (ctx, t) => {
      // Where the mocap rests the hands, before the chest moves the shoulders.
      const hands = ([1, -1] as const).map((side) => {
        const s = side === 1 ? rig.left : rig.right;
        const wrist = ctx.pos(s.hand);
        const hips = ctx.pos(rig.hips);
        if (handsOut) wrist.x += side * Math.max(0, handsOut * hips.y - side * (wrist.x - hips.x));
        return { side, wrist, rotation: ctx.rotation(s.hand) };
      });

      // Breathing: chest lifts (top back), shoulders rise.
      const b = breathAt((breaths * t) / duration);
      if (lowerChest) ctx.turn(lowerChest, ctx.pitch(-0.7 * b));
      ctx.turn(chest, ctx.pitch(-1.5 * b));
      for (const side of [1, -1] as const) {
        const c = clavicle(side);
        if (c) ctx.turn(c, ctx.roll(side * 2.4 * b));
      }

      // Gaze: a slow wander; the neck takes the chest's lift back out so the head stays level.
      const yaw = 4 * wave(1, t, 0.1) + 1.5 * wave(3, t, 0.4);
      const pitch = 1.6 * wave(2, t, 0.3) + 0.5 * b;
      const tilt = 1.8 * wave(1, t, 0.65);
      const look = ctx.yaw(yaw).multiply(ctx.pitch(pitch)).multiply(ctx.roll(tilt));
      const level = ctx.pitch(2.2 * 0.85 * b);
      const neck = rig.neck[0] ?? null;
      if (neck) {
        ctx.turn(neck, level.multiply(new THREE.Quaternion().slerp(look, 0.4)));
        ctx.turn(rig.head, new THREE.Quaternion().slerp(look, 0.6));
      } else {
        ctx.turn(rig.head, level.multiply(look));
      }

      for (const h of hands) keepHand(ctx, h.side, h.wrist, h.rotation);
    },
    { base }
  );
  clip.userData = { procedural: true, livingIdle: true };
  return clip;
}
