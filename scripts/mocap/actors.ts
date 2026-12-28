import * as THREE from 'three';
import { parseBvh, worldFrame, type BvhTake, type WorldFrame } from './bvh';
import { bridge, faults } from './mend';

/** The joints both recording sets have, under one name. */
export const JOINTS = [
  'hips', 'chest', 'neck', 'head',
  'claviL', 'upperL', 'foreL', 'handL',
  'claviR', 'upperR', 'foreR', 'handR',
  'thighL', 'calfL', 'footL', 'toeL',
  'thighR', 'calfR', 'footR', 'toeR',
] as const;
export type Joint = (typeof JOINTS)[number];

export type ActorKind = 'cmu' | 'bandai';

const NAMES: Record<ActorKind, Record<Joint, string>> = {
  cmu: {
    hips: 'Hips', chest: 'Spine1', neck: 'Neck1', head: 'Head',
    claviL: 'LeftShoulder', upperL: 'LeftArm', foreL: 'LeftForeArm', handL: 'LeftHand',
    claviR: 'RightShoulder', upperR: 'RightArm', foreR: 'RightForeArm', handR: 'RightHand',
    thighL: 'LeftUpLeg', calfL: 'LeftLeg', footL: 'LeftFoot', toeL: 'LeftToeBase',
    thighR: 'RightUpLeg', calfR: 'RightLeg', footR: 'RightFoot', toeR: 'RightToeBase',
  },
  bandai: {
    hips: 'Hips', chest: 'Chest', neck: 'Neck', head: 'Head',
    claviL: 'Shoulder_L', upperL: 'UpperArm_L', foreL: 'LowerArm_L', handL: 'Hand_L',
    claviR: 'Shoulder_R', upperR: 'UpperArm_R', foreR: 'LowerArm_R', handR: 'Hand_R',
    thighL: 'UpperLeg_L', calfL: 'LowerLeg_L', footL: 'Foot_L', toeL: 'Toes_L',
    thighR: 'UpperLeg_R', calfR: 'LowerLeg_R', footR: 'Foot_R', toeR: 'Toes_R',
  },
};

/** One moment of a recording: +Y up, the actor's T-pose faces +Z with the left hand at +X. */
export interface ActorFrame {
  /** World rotation of every joint from the T-pose. */
  turn: Record<Joint, THREE.Quaternion>;
  position: Record<Joint, THREE.Vector3>;
}

export interface Actor {
  frames: ActorFrame[];
  fps: number;
  /** Thigh and calf. */
  leg: number;
}

/** Joints whose faults are mended, each against the one it hangs on. */
const MENDED: Joint[] = ['thighL', 'thighR', 'calfL', 'calfR', 'foreL', 'foreR', 'handL', 'handR', 'footL', 'footR'];
/** A foot turned further than this from where it is in the T-pose is on back to front. */
const FOOT_MOST = (100 * Math.PI) / 180;

/** Every frame of a recording, without its faults. */
function sound(take: BvhTake, index: Record<Joint, number>, first: number): WorldFrame[] {
  const world = Array.from({ length: take.frames }, (_, i) => worldFrame(take, i));
  const local = world.map(({ rotation }) =>
    take.joints.map((j, i) => (j.parent < 0 ? rotation[i].clone() : rotation[j.parent].clone().invert().multiply(rotation[i])))
  );
  const offset = world.map(({ position, rotation }) =>
    take.joints.map((j, i) =>
      j.parent < 0 ? position[i] : position[i].clone().sub(position[j.parent]).applyQuaternion(rotation[j.parent].clone().invert())
    )
  );
  for (const joint of MENDED) {
    const foot = joint.startsWith('foot');
    const track = (j: Joint) => local.slice(first).map((q) => q[index[j]]);
    // Only CMU's files begin with a T-pose to compare with.
    const rest = first > 0 && foot ? local[0][index[joint]] : undefined;
    const gaps = faults(track(joint), take.frameTime, rest, FOOT_MOST);
    // A foot that was read back to front takes the shin along.
    const off: Joint[] = foot ? [joint, joint === 'footL' ? 'calfL' : 'calfR'] : [joint];
    for (const j of off) bridge(track(j), gaps, take.frameTime).forEach((q, k) => (local[first + k][index[j]] = q));
  }
  return world.map((_, f) => {
    const rotation: THREE.Quaternion[] = [];
    const position: THREE.Vector3[] = [];
    take.joints.forEach((j, i) => {
      rotation[i] = j.parent < 0 ? local[f][i] : rotation[j.parent].clone().multiply(local[f][i]);
      position[i] = j.parent < 0 ? offset[f][i] : offset[f][i].clone().applyQuaternion(rotation[j.parent]).add(position[j.parent]);
    });
    return { position, rotation };
  });
}

const axes = (x: number[], y: number[], z: number[]) =>
  new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z))
  );

/**
 * Bandai Namco's files hold no T-pose; their bones all point along the limb (left side +X, right
 * side -X), so the T-pose follows from the axes: where X, Y and Z of each bone point in it.
 */
const BANDAI_T: Record<Joint, THREE.Quaternion> = (() => {
  const trunk = axes([0, 1, 0], [0, 0, 1], [1, 0, 0]);
  const armL = new THREE.Quaternion();
  const armR = axes([1, 0, 0], [0, -1, 0], [0, 0, -1]);
  const legL = axes([0, -1, 0], [1, 0, 0], [0, 0, 1]);
  const legR = axes([0, 1, 0], [1, 0, 0], [0, 0, -1]);
  const down = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const footL = down.clone().multiply(legL);
  const footR = down.clone().multiply(legR);
  return {
    hips: axes([0, 1, 0], [-1, 0, 0], [0, 0, 1]), chest: trunk, neck: trunk, head: trunk,
    claviL: armL, upperL: armL, foreL: armL, handL: armL,
    claviR: armR, upperR: armR, foreR: armR, handR: armR,
    thighL: legL, calfL: legL, footL, toeL: footL,
    thighR: legR, calfR: legR, footR, toeR: footR,
  };
})();

/** Reads a take at `fps`, every frame the mean of the recording around it, played `pace` times as fast. */
export function readActor(text: string, kind: ActorKind, fps: number, pace = 1): Actor {
  const take = parseBvh(text);
  const index = Object.fromEntries(
    JOINTS.map((j) => {
      const i = take.joints.findIndex((x) => x.name === NAMES[kind][j]);
      if (i < 0) throw new Error(`No ${NAMES[kind][j]} in the recording`);
      return [j, i];
    })
  ) as Record<Joint, number>;
  // CMU: frame 0 is a T-pose somebody put in front of the motion.
  const first = kind === 'cmu' ? 1 : 0;
  const tInv = Object.fromEntries(
    JOINTS.map((j) => [j, (kind === 'cmu' ? tPose(take)[index[j]] : BANDAI_T[j]).clone().invert()])
  ) as Record<Joint, THREE.Quaternion>;

  const whole = sound(take, index, first);
  const step = pace / fps / take.frameTime;
  const half = Math.max(0, Math.floor(step / 2));
  const count = Math.floor((take.frames - first - 1) / step) + 1;
  const frames: ActorFrame[] = [];
  for (let i = 0; i < count; i++) {
    const centre = Math.round(first + i * step);
    const near: number[] = [];
    for (let f = centre - half; f <= centre + half; f++) if (f >= first && f < take.frames) near.push(f);
    const world = near.map((f) => whole[f]);
    const turn = {} as ActorFrame['turn'];
    const position = {} as ActorFrame['position'];
    for (const j of JOINTS) {
      position[j] = new THREE.Vector3();
      const sum = new THREE.Quaternion(0, 0, 0, 0);
      for (const w of world) {
        position[j].add(w.position[index[j]]);
        const q = w.rotation[index[j]];
        const k = q.dot(world[0].rotation[index[j]]) < 0 ? -1 : 1;
        sum.set(sum.x + q.x * k, sum.y + q.y * k, sum.z + q.z * k, sum.w + q.w * k);
      }
      position[j].divideScalar(world.length);
      turn[j] = sum.normalize().multiply(tInv[j]);
    }
    frames.push({ turn, position });
  }
  const p = frames[0].position;
  const leg = p.thighL.distanceTo(p.calfL) + p.calfL.distanceTo(p.footL);
  return { frames, fps, leg };
}

const tPoses = new WeakMap<BvhTake, THREE.Quaternion[]>();
function tPose(take: BvhTake): THREE.Quaternion[] {
  let t = tPoses.get(take);
  if (!t) tPoses.set(take, (t = worldFrame(take, 0).rotation));
  return t;
}

/** The same motion seen in a mirror: left and right change places. */
export function mirrored(actor: Actor): Actor {
  const twin = (j: Joint) => (/L$/.test(j) ? j.replace(/L$/, 'R') : /R$/.test(j) ? j.replace(/R$/, 'L') : j) as Joint;
  return {
    ...actor,
    frames: actor.frames.map((f) => ({
      turn: Object.fromEntries(
        JOINTS.map((j) => {
          const q = f.turn[twin(j)];
          return [j, new THREE.Quaternion(q.x, -q.y, -q.z, q.w)];
        })
      ) as ActorFrame['turn'],
      position: Object.fromEntries(
        JOINTS.map((j) => {
          const p = f.position[twin(j)];
          return [j, new THREE.Vector3(-p.x, p.y, p.z)];
        })
      ) as ActorFrame['position'],
    })),
  };
}
