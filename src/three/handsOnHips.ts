import * as THREE from 'three';
import type { HumanoidRig } from './proceduralGait';
import { bakeKeyedClip, keyed, namedFingers } from './prologueChoreography';

/**
 * Having stood for a while Fagatka puts her hands on her hips for a few seconds: the body stays as
 * she stands, only the arms come up and go down again. The palms lie on what she wears, wherever
 * that is on this model, fingers ahead and thumbs behind.
 */
export const HANDS_ON_HIPS_CLIP = 'hands_on_hips';

const SECONDS = 7.5;
const FPS = 20;
/** From hanging (0) to resting on the hips (1); the left hand is a little later. */
const REACH = [[0.05, 0], [1.25, 1], [5.9, 1], [7.1, 0]] as const;
const LATER = 0.16;

/** Everything up, ahead and outwards. The place on her side, above the hip joints (leg lengths)... */
const AT = { up: 0.07, ahead: 0.02 };
/** ...where the knuckle of the index finger comes to lie, this far off the cloth; she leans to the right, into that hand. */
const OFF = { left: 0.035, right: 0.052 };
const FINGERS = [-0.55, 0.75, -0.25] as const;
const PALM = [-0.6, -0.12, -0.8] as const;
const ELBOW = [-0.7, -0.45, 1] as const;
const CURL = { index: [8, 10, 4], middle: [12, 16, 8], ring: [18, 20, 10], little: [22, 24, 12], thumb: 44 };

export function bakeHandsOnHipsClip(model: THREE.Object3D, rig: HumanoidRig, stand: THREE.AnimationClip): THREE.AnimationClip {
  const sides = sidesOf(model, rig);
  const clip = bakeKeyedClip(
    model,
    rig,
    HANDS_ON_HIPS_CLIP,
    SECONDS,
    FPS,
    false,
    (ctx, t) => {
      for (const side of [1, -1] as const) {
        const e = keyed(t - (side === 1 ? LATER : 0), REACH);
        if (e <= 0) continue;
        const arm = side === 1 ? rig.left : rig.right;
        const named = namedFingers(arm.fingers);
        const way = ([up, ahead, out]: readonly [number, number, number]) => ctx.v(up, ahead, side * out).normalize();
        const shoulder = ctx.pos(arm.upperarm);
        const hangs = { wrist: ctx.pos(arm.hand), elbow: ctx.pos(arm.forearm), hand: ctx.rotation(arm.hand) };

        // On the cloth, which goes with the hips.
        const rest = ctx.pos(rig.hips).add(ctx.v(AT.up, AT.ahead, side * (sides + (side === 1 ? OFF.left : OFF.right))).applyQuaternion(ctx.rotation(rig.hips)));
        const hand = ctx.handRotationFor(side, way(FINGERS), way(PALM));
        if (!hand) return;
        const knuckle = ctx.rest((named.index ?? arm.fingers[0])[0]).clone().sub(ctx.rest(arm.hand)).applyQuaternion(hand);
        const goal = rest.sub(knuckle);
        ctx.arm(side, goal, way(ELBOW));
        const bent = ctx.pos(arm.forearm);

        // Out and round the hip, not through it.
        const round = Math.sin(Math.PI * e);
        const wrist = hangs.wrist.lerp(goal, e).add(ctx.v(0, 0.02 * round, side * 0.07 * Math.sqrt(round)));
        const elbow = hangs.elbow.lerp(bent, e).add(ctx.v(0, -0.03 * round, side * 0.06 * Math.sqrt(round)));
        ctx.arm(side, wrist, elbow.sub(shoulder.clone().lerp(wrist, 0.5)).normalize());

        const lies = THREE.MathUtils.smoothstep(e, 0.15, 1);
        const frame = ctx.setHand(side, hangs.hand.slerp(hand, lies), lies);
        if (frame) {
          for (const finger of ['index', 'middle', 'ring', 'little'] as const) {
            ctx.curl(named[finger], CURL[finger].map((d) => d * lies), frame.curlAxis);
          }
          if (arm.thumb) ctx.curl([arm.thumb[0]], [CURL.thumb * lies], frame.thumbAxis);
        }
        ctx.mix(arm.upperarm, THREE.MathUtils.smoothstep(e, 0, 0.1));
      }
    },
    { base: stand }
  );
  clip.userData = { procedural: true };
  return clip;
}

/** How far her sides, clothes and all, are from the middle where the hands go (leg lengths). */
function sidesOf(model: THREE.Object3D, rig: HumanoidRig): number {
  model.updateMatrixWorld(true);
  const place = (o: THREE.Object3D) => model.worldToLocal(new THREE.Vector3().setFromMatrixPosition(o.matrixWorld));
  const hips = place(rig.hips);
  const leg = place(rig.left.thigh).distanceTo(place(rig.left.calf)) + place(rig.left.calf).distanceTo(place(rig.left.foot));
  let most = 0.15;
  model.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const arms = new Set(mesh.skeleton.bones.flatMap((b, i) => (/Clavicle|Upperarm|Forearm|Hand|Thumb|Index|Mid|Ring|Pinky/.test(b.name) ? [i] : [])));
    const p = new THREE.Vector3();
    for (let v = 0; v < position.count; v++) {
      if (arms.has(skinIndex.getX(v)) && skinWeight.getX(v) > 0.3) continue;
      model.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(v, p)));
      if (Math.abs(p.y - hips.y - AT.up * leg) < 0.05 * leg && Math.abs(p.z - hips.z - AT.ahead * leg) < 0.08 * leg) {
        most = Math.max(most, Math.abs(p.x - hips.x) / leg);
      }
    }
  });
  return most;
}
