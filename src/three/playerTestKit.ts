import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import {
  addLivingWalkClips,
  getCustomGlbClip,
  graftAnimationClipBetweenSlots,
  instantiateCustomGlb,
  registerCustomGlbFromBuffer,
  type GlbTargetSlot,
} from './customGlbRegistry';
import { MOVING_SPEED, PlayerBody } from './playerBody';
import { readMotionLibrary, setMotionLibrary } from './motionLibrary';
import { resolveHumanoidRig } from './proceduralGait';
import type { ReachInput } from './reach';
import { PlayerReactions, type Surroundings } from './playerReactions';
import type { Manner } from '../game/manner';
import { UseAction, type UseMotion } from './useActions';
import {
  computeTppAutoFollowYaw,
  createLocomotionState,
  normalizeAngle,
  RUN_ANIM_SPEED_THRESHOLD,
  stepLocomotion,
  type LocomotionInput,
  type LocomotionState,
} from '../game/locomotion';

// Tests only: Fagatka's shipped models in Node. Her moves are tuned for these two characters.

/** A shipped GLB without its materials (Node has no image decoder). */
export function modelBuffer(file: string): ArrayBuffer {
  const glb = readFileSync(new URL(`../../public/models/${file}`, import.meta.url));
  const jsonLength = glb.readUInt32LE(12);
  const gltf = JSON.parse(glb.subarray(20, 20 + jsonLength).toString());
  for (const key of ['materials', 'textures', 'images', 'samplers', 'extensionsUsed', 'extensionsRequired']) {
    delete gltf[key];
  }
  for (const mesh of gltf.meshes) for (const primitive of mesh.primitives) delete primitive.material;
  let json = JSON.stringify(gltf);
  while (Buffer.byteLength(json) % 4) json += ' ';
  const body = Buffer.from(json);
  const rest = glb.subarray(20 + jsonLength);
  const head = Buffer.alloc(20);
  head.write('glTF', 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + body.length + rest.length, 8);
  head.writeUInt32LE(body.length, 12);
  head.write('JSON', 16);
  const out = new Uint8Array(20 + body.length + rest.length);
  out.set(head, 0);
  out.set(body, 20);
  out.set(rest, 20 + body.length);
  return out.buffer;
}

/** The recordings her movement is picked from, as the game loads them. */
export function loadRecordings(): void {
  const file = readFileSync(new URL('../../public/models/fagatka_ruch.glb', import.meta.url));
  setMotionLibrary(readMotionLibrary(new Uint8Array(file).buffer));
}

export const PLAYERS = ['player', 'player_underwear'] as const;
export const DEG = 180 / Math.PI;

/** Puts both of Fagatka's models and the donor of her mocap run on their slots, as the game does. */
export async function loadPlayers(): Promise<void> {
  (globalThis as { self?: unknown }).self ??= globalThis;
  const options = { scale: 1, rotationYDeg: 0, applyCelShading: false, lockRootMotion: true, animationMode: 'auto' as const };
  await registerCustomGlbFromBuffer('player', 't', 'fagatka.glb', modelBuffer('fagatka.glb'), options);
  await registerCustomGlbFromBuffer('player_underwear', 't', 'fagatka_rano.glb', modelBuffer('fagatka_rano.glb'), options);
  await registerCustomGlbFromBuffer('hologram', 't', 'kondzio.glb', modelBuffer('kondzio.glb'), { ...options, animationMode: 'loop' });
  for (const clip of ['wait', 'walk']) graftAnimationClipBetweenSlots('player', 'player_underwear', new RegExp(`^${clip}$`));
}

export interface Frame {
  hips: THREE.Vector3;
  lean: number;
  headTilt: number;
  sides: Array<{ knee: number; elbow: number; ankle: THREE.Vector3; toe: THREE.Vector3; hand: THREE.Vector3; elbowOut: number }>;
  joints: THREE.Vector3[];
}

export function poser(slot: GlbTargetSlot) {
  const { model } = instantiateCustomGlb(slot, null)!;
  const rig = resolveHumanoidRig(model)!;
  const at = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  const read = (): Frame => {
    model.updateMatrixWorld(true);
    const hips = at(rig.hips);
    const neck = at(rig.neck[0]).sub(hips);
    const face = new THREE.Vector3(0, 1, 0).applyQuaternion(headTurn());
    return {
      hips,
      lean: Math.atan2(neck.z, neck.y) * DEG,
      headTilt: Math.atan2(face.z, face.y) * DEG,
      sides: ([rig.left, rig.right] as const).map((s, i) => {
        const joint = (a: THREE.Object3D, b: THREE.Object3D, c: THREE.Object3D) =>
          at(a).sub(at(b)).angleTo(at(c).sub(at(b))) * DEG;
        return {
          knee: joint(s.thigh, s.calf, s.foot),
          elbow: joint(s.upperarm, s.forearm, s.hand),
          ankle: at(s.foot),
          toe: at(s.toe!),
          hand: at(s.hand),
          elbowOut: (i === 0 ? 1 : -1) * (at(s.forearm).x - hips.x),
        };
      }),
      joints: [rig.head, rig.left.hand, rig.right.hand, rig.left.foot, rig.right.foot, rig.hips].map(at),
    };
  };
  model.updateMatrixWorld(true);
  const headRest = rig.head.getWorldQuaternion(new THREE.Quaternion()).invert();
  const headTurn = () => rig.head.getWorldQuaternion(new THREE.Quaternion()).multiply(headRest);
  const height = new THREE.Box3().setFromPoints([at(rig.head), at(rig.left.toe!)]).getSize(new THREE.Vector3()).y;
  return { model, rig, read, rest: read(), height };
}

export function framesOf(slot: GlbTargetSlot, clipName: string, count = 48) {
  const p = poser(slot);
  const clip = getCustomGlbClip(slot, clipName, p.model)!;
  assert.ok(clip, `${slot} has no ${clipName}`);
  const mixer = new THREE.AnimationMixer(p.model);
  const action = mixer.clipAction(clip).play();
  const frames: Frame[] = [];
  for (let i = 0; i < count; i++) {
    action.time = (i / count) * clip.duration;
    mixer.update(0);
    frames.push(p.read());
  }
  return { ...p, clip, frames };
}

export const spread = (values: number[]) => Math.max(...values) - Math.min(...values);
export const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/** One part of a performance: where she goes (degrees, 0 is ahead) and how fast, or whom she faces. */
export interface Leg {
  seconds: number;
  speed?: number;
  go?: number;
  /** The stick held this far (degrees, + to her left) off a camera that follows her, as in the game. */
  steer?: number;
  face?: number;
  /** From here on she carries herself another way. */
  manner?: Manner;
  /** She uses a thing that is touched here (tiles from where she stands now, and over the floor). */
  use?: { motion: UseMotion; x: number; y: number; z: number };
}

export interface Moment {
  t: number;
  /** Where she is (tiles). */
  x: number;
  z: number;
  loco: LocomotionState;
  speed: number;
  /** Height of the toes above where they are when she stands. */
  toes: Array<{ p: THREE.Vector3; height: number }>;
  /** Yaw of the feet and where the knees point, against the hips' heading (radians, + to her left). */
  feet: number[];
  kneeWay: number[];
  /** Balls of the feet as seen from her: to the left, ahead (tiles). */
  under: Array<{ left: number; ahead: number }>;
  knees: number[];
  joints: Record<string, THREE.Vector3>;
  /** Yaw of the head and the chest against the hips' heading, radians. */
  head: number;
  chest: number;
  stepped: boolean;
  /** The recording that plays, '' when the clips have her. */
  playing: string;
  /** Using a thing: how far the hand is from where it belongs (tiles), and whether it has taken effect. */
  hand: { off: number; weight: number; elbow: number } | null;
  used: boolean;
  /** Hands against a wall, the same way. */
  brace: Array<{ off: number; weight: number; elbow: number }>;
}

/**
 * Plays the whole player as the game does: movement, clips and the body on top. `figurine` is how
 * it was before: she turns at a constant rate, travels where the input points, nothing is stepped.
 */
export function perform(
  slot: GlbTargetSlot,
  legs: Leg[],
  {
    fps = 60,
    figurine = false,
    look = null as number | null,
    busy = false,
    tired = false,
    manner = 'free' as Manner,
    /** A gesture she makes as it begins. */
    gesture = null as string | null,
    /** Shown the finished pose of every frame. */
    watch = null as ((model: THREE.Object3D, t: number) => void) | null,
    /** What is around her; without it she does not react to anything. */
    around = null as Partial<Pick<Surroundings, 'people' | 'bumped' | 'rain' | 'busy' | 'walkable' | 'probe'>> | null,
  } = {}
): Moment[] {
  if (!figurine) assert.ok(addLivingWalkClips(slot));
  const { root, model, animator } = instantiateCustomGlb(slot, null)!;
  const rig = resolveHumanoidRig(model)!;
  const pivot = new THREE.Group();
  const ground = new THREE.Group();
  pivot.add(root);
  ground.add(pivot);
  ground.updateMatrixWorld(true);
  const at = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  const turnOf = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());
  const chest = rig.spine[rig.spine.length - 1];
  const rest = new Map([rig.head, chest, rig.left.foot, rig.right.foot].map((b): [THREE.Object3D, THREE.Quaternion] => [b, turnOf(b).invert()]));
  const facing = (b: THREE.Object3D) => {
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(turnOf(b).multiply(rest.get(b)!));
    return Math.atan2(f.x, f.z);
  };
  const toeRest = Math.min(at(rig.left.toe!).y, at(rig.right.toe!).y);
  const body = figurine ? null : PlayerBody.create(pivot, root)!;
  const loco = createLocomotionState(0);
  if (gesture) assert.ok(animator!.playOneShot!(new RegExp(`^${gesture}$`)), `${slot} has no ${gesture}`);
  const dt = 1 / fps;
  const out: Moment[] = [];
  let smoothed = 0;
  let t = 0;
  let camera = Math.PI;
  const use = new UseAction();
  const reactions = around && new PlayerReactions();
  let given: LocomotionInput = { dirX: 0, dirZ: 0, targetSpeed: 0 };
  let used = false;
  for (const leg of legs) {
    if (leg.use) {
      const point = new THREE.Vector3(leg.use.x, leg.use.y, leg.use.z).add(ground.position);
      const from = { x: ground.position.x, z: ground.position.z, loco };
      assert.ok(use.begin(leg.use.motion, { point }, from, () => (used = true)), 'too far to use');
    }
    manner = leg.manner ?? manner;
    let go = leg.speed ? (leg.go ?? 0) / DEG : null;
    const face = leg.face === undefined ? null : leg.face / DEG;
    for (let i = 0; i < Math.round(leg.seconds * fps); i++) {
      if (leg.steer !== undefined) {
        const stick = leg.steer / DEG;
        go = normalizeAngle(camera + Math.PI + stick);
        camera = computeTppAutoFollowYaw(camera, loco.yaw, -Math.sin(stick), -Math.cos(stick), smoothed, dt);
      }
      if (figurine) {
        const left = go === null ? 0 : normalizeAngle(go - loco.yaw);
        loco.yaw += Math.sign(left) * Math.min(Math.abs(left), 9.5 * dt);
        loco.vx = go === null ? 0 : Math.sin(go) * leg.speed!;
        loco.vz = go === null ? 0 : Math.cos(go) * leg.speed!;
      } else {
        const hers = { dirX: Math.sin(go ?? 0), dirZ: Math.cos(go ?? 0), targetSpeed: leg.speed ?? 0, faceYaw: face };
        const its = use.steer({ x: ground.position.x, z: ground.position.z, loco });
        given = its && (use.reaching || !leg.speed) ? its : hers;
        stepLocomotion(loco, given, dt);
        use.update(dt, !!leg.speed && !use.reaching);
      }
      const speed = Math.hypot(loco.vx, loco.vz);
      const was = ground.position.clone();
      if (around?.walkable?.(was.x + loco.vx * dt, was.z) ?? true) ground.position.x += loco.vx * dt;
      if (around?.walkable?.(ground.position.x, was.z + loco.vz * dt) ?? true) ground.position.z += loco.vz * dt;
      const moved = around ? ground.position.distanceTo(was) / dt : speed;
      const held = given.targetSpeed > 0 && moved < 0.25 * speed;
      if (held) loco.speed = Math.min(loco.speed, 0.5);
      smoothed += (moved - smoothed) * (1 - Math.exp(-(speed > 0.015 ? 12 : 14) * dt));
      if (speed < 0.015 && smoothed < 0.01) smoothed = 0;
      pivot.rotation.y = loco.yaw;
      ground.updateMatrixWorld(true);
      let stepped: boolean;
      const doing = use.pose();
      const reaction = reactions?.update(dt, {
        x: ground.position.x, z: ground.position.z, loco, speed: smoothed,
        goYaw: given.targetSpeed > 0 ? Math.atan2(given.dirX, given.dirZ) : null,
        people: [], rain: false, weak: tired, manner, busy: use.active, walkable: () => true, probe: () => null, ...around,
      });
      const holds = (r: ReachInput) => ({
        off: body!.hands!.contact(r.side, r.grip).distanceTo(r.point),
        weight: r.weight,
        elbow: ((arm) => at(arm.upperarm).sub(at(arm.forearm)).angleTo(at(arm.hand).sub(at(arm.forearm))) * DEG)(
          r.side === 1 ? rig.left : rig.right
        ),
      });
      if (body) {
        stepped = body.animate(animator!, dt, {
          ...doing,
          held,
          brace: reaction?.brace,
          posture: reaction?.posture,
          sway: reaction?.sway,
          thrown: reaction?.thrown,
          watch: doing.watch ?? reaction?.watch,
          loco,
          goYaw: given.targetSpeed > 0 ? Math.atan2(given.dirX, given.dirZ) : null,
          look: look === null ? null : { yaw: look / DEG, pitch: 0 },
          speed: smoothed,
          targetSpeed: given.targetSpeed,
          faceYaw: given.faceYaw,
          quick: given.quick,
          tired,
          manner,
          headBusy: busy || face !== null,
        });
      } else {
        animator!.update(dt, smoothed > MOVING_SPEED, smoothed, smoothed >= RUN_ANIM_SPEED_THRESHOLD);
        stepped = animator!.consumeFootstep!();
      }
      ground.updateMatrixWorld(true);
      t += dt;
      watch?.(model, t);
      const sides = [rig.left, rig.right];
      out.push({
        t,
        x: ground.position.x,
        z: ground.position.z,
        loco: { ...loco },
        speed: smoothed,
        toes: sides.map((s) => ({ p: at(s.toe!), height: at(s.toe!).y - toeRest })),
        feet: sides.map((s) => normalizeAngle(facing(s.foot) - loco.yaw)),
        kneeWay: sides.map((s) => {
          const hip = at(s.thigh);
          const leg = at(s.foot).sub(hip).normalize();
          const knee = at(s.calf).sub(hip);
          knee.addScaledVector(leg, -knee.dot(leg));
          return normalizeAngle(Math.atan2(knee.x, knee.z) - loco.yaw);
        }),
        under: sides.map((s) => {
          const d = at(s.toe!).sub(ground.position);
          return {
            left: d.x * Math.cos(loco.yaw) - d.z * Math.sin(loco.yaw),
            ahead: d.x * Math.sin(loco.yaw) + d.z * Math.cos(loco.yaw),
          };
        }),
        knees: sides.map((s) => at(s.thigh).sub(at(s.calf)).angleTo(at(s.foot).sub(at(s.calf))) * DEG),
        joints: {
          head: at(rig.head),
          hips: at(rig.hips),
          leftHand: at(rig.left.hand),
          rightHand: at(rig.right.hand),
          leftFoot: at(rig.left.foot),
          rightFoot: at(rig.right.foot),
          leftKnee: at(rig.left.calf),
          rightKnee: at(rig.right.calf),
        },
        head: normalizeAngle(facing(rig.head) - loco.yaw),
        chest: normalizeAngle(facing(chest) - loco.yaw),
        stepped,
        playing: body?.recorded.playing ?? '',
        hand: doing.reach && holds(doing.reach),
        used,
        brace: (reaction?.brace ?? []).map(holds),
      });
    }
  }
  return out;
}

/** How fast the feet that are on the ground slide over it, tiles/s, frame by frame. */
export function slides(track: Moment[], low = 0.015): number[] {
  return track.slice(1).flatMap((m, i) => {
    const was = track[i];
    return m.toes.flatMap((toe, side) =>
      toe.height < low && was.toes[side].height < low
        ? [Math.hypot(toe.p.x - was.toes[side].p.x, toe.p.z - was.toes[side].p.z) / (m.t - was.t)]
        : []
    );
  });
}

/** The hardest jerk: how much the speed of any joint changes from one frame to the next, tiles/s. */
export function jerk(track: Moment[]): { size: number; what: string } {
  let worst = { size: 0, what: '' };
  for (let i = 2; i < track.length; i++) {
    const [a, b, c] = [track[i - 2], track[i - 1], track[i]];
    for (const name of Object.keys(c.joints)) {
      const v1 = b.joints[name].clone().sub(a.joints[name]).divideScalar(b.t - a.t);
      const v2 = c.joints[name].clone().sub(b.joints[name]).divideScalar(c.t - b.t);
      const size = v1.distanceTo(v2);
      if (size > worst.size) worst = { size, what: `${name} at ${c.t.toFixed(2)} s` };
    }
  }
  return worst;
}
