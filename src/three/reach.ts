import * as THREE from 'three';
import { namedFingers } from './prologueChoreography';
import type { HumanoidRig } from './proceduralGait';

/**
 * Fagatka's hand on a thing of the world: the trunk leans and turns as far as it has to, the
 * shoulder follows, the arm bends to where the hand belongs and the fingers take the shape of what
 * they are doing. Runs behind everything else that moves her (see PlayerBody), on top of any pose.
 */

/** How the hand meets the thing: a fingertip on a button, round a handle, or laid flat. */
export type Grip = 'press' | 'grip' | 'flat';

export interface ReachInput {
  /** 1: left hand, -1: right hand. */
  side: 1 | -1;
  /** Where the hand touches (world). */
  point: THREE.Vector3;
  /** The thing is touched from above. */
  onTop: boolean;
  grip: Grip;
  /** 0: the arm does what it did, 1: the hand is there. */
  weight: number;
  /** Laid flat: straight into the surface, where that is known (world). */
  into?: THREE.Vector3;
  /** Gripping an upright pole she carries: thumb up, and the trunk has no part in it. */
  pole?: boolean;
}

/** How she carries herself on top of any motion (radians). */
export interface Posture {
  /** Upper body forward, and the head down on top of that. */
  stoop: number;
  nod: number;
  /** Chest and shoulders round (+ to her left) and over to a side (+ to her left); the head stays. */
  turn: number;
  tilt: number;
  /** Shoulders up. */
  shrug: number;
  /** Arms kept close with the hands up a little (0..1), and held out for balance (0..1). */
  guard: number;
  wide: number;
  /** Hips lower, the knees give (leg lengths); see PlayerBody. */
  crouch: number;
}

/** Which way the upper arm and the forearm point: out from the body, up, ahead. */
interface ArmPose {
  upper: readonly [number, number, number];
  fore: readonly [number, number, number];
}
const GUARD: ArmPose = { upper: [0.14, -1, -0.1], fore: [-0.16, -0.62, 0.77] };
const WIDE: ArmPose = { upper: [0.72, -0.68, 0.06], fore: [0.5, -0.55, 0.6] };

const DEG = Math.PI / 180;
/** The arm bends to reach; closer to straight than this the trunk helps instead. */
const COMFORT = 0.9;
const STRAIGHT = 0.985;
const LEAN_MAX = 30 * DEG;
const TWIST = 13 * DEG;
/** How fast the trunk follows what the arm needs (1/s). */
const TRUNK_RATE = 13;
/** How much of the way to the thing the shoulder turns, and how far at most. */
const SHOULDER_SHARE = 0.16;
const SHOULDER_MAX = 13 * DEG;
/** The hand swings out a little on its way (tiles). */
const BULGE = 0.035;
/** Share of a turn of the hand that the forearm takes. */
const FOREARM_TWIST = 0.5;

/** Bend of the finger joints, degrees, knuckle first: index, the others, thumb. */
const SHAPES: Record<Grip, { index: number[]; others: number[]; thumb: number[] }> = {
  press: { index: [4, 6, 4], others: [48, 62, 40], thumb: [18, 16, 10] },
  grip: { index: [38, 50, 28], others: [44, 54, 30], thumb: [22, 14, 8] },
  flat: { index: [2, 5, 4], others: [4, 6, 5], thumb: [0, 0, 0] },
};

const UP = new THREE.Vector3(0, 1, 0);
const IDENTITY = new THREE.Quaternion();

interface Shape {
  /** Local rotations of the finger bones. */
  turns: THREE.Quaternion[];
  /** From the wrist to what touches the thing, in the space of the hand at rest. */
  contact: THREE.Vector3;
}

interface Arm {
  clavicle: THREE.Object3D | null;
  upper: THREE.Object3D;
  fore: THREE.Object3D;
  hand: THREE.Object3D;
  fingers: THREE.Object3D[];
  /** The hand's world rotation in the rest pose (the body facing +Z), and its axes there. */
  rest: THREE.Quaternion;
  axes: THREE.Matrix4;
  shapes: Record<Grip, Shape>;
}

const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

export class ReachLayer {
  /** Every bone this layer may turn. */
  readonly bones: THREE.Object3D[];
  private readonly left: Arm;
  private readonly right: Arm;
  private lean = 0;
  private twist = 0;

  private readonly q1 = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly q3 = new THREE.Quaternion();
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly s1 = new THREE.Vector3();
  private readonly s2 = new THREE.Vector3();

  /** Call while the model is in its rest pose. */
  static create(rig: HumanoidRig, pivot: THREE.Object3D): ReachLayer | null {
    const hands = [rig.left, rig.right].every((s) => {
      const f = namedFingers(s.fingers);
      return f.index && f.little;
    });
    return hands ? new ReachLayer(rig, pivot) : null;
  }

  private constructor(private readonly rig: HumanoidRig, pivot: THREE.Object3D) {
    pivot.updateWorldMatrix(true, true);
    this.left = this.readArm(1, pivot);
    this.right = this.readArm(-1, pivot);
    this.bones = [this.left, this.right].flatMap((a) => [
      ...(a.clavicle ? [a.clavicle] : []), a.upper, a.fore, a.hand, ...a.fingers,
    ]);
  }

  private readArm(side: 1 | -1, pivot: THREE.Object3D): Arm {
    const s = side === 1 ? this.rig.left : this.rig.right;
    const inv = pivot.getWorldQuaternion(new THREE.Quaternion()).invert();
    const at = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
    const direction = (from: THREE.Object3D, to: THREE.Object3D) => at(to).sub(at(from)).applyQuaternion(inv);
    const named = namedFingers(s.fingers);
    const finger = direction(s.hand, named.index![0]).normalize();
    const across = direction(named.little![0], named.index![0]);
    across.addScaledVector(finger, -across.dot(finger)).normalize();
    const cross = new THREE.Vector3().crossVectors(finger, across);
    const palm = cross.clone().multiplyScalar(side);

    // The shapes, tried on the hand at rest.
    const chains = [...s.fingers, ...(s.thumb ? [s.thumb] : [])];
    const fingers = chains.flat();
    const own = fingers.map((b) => b.quaternion.clone());
    const world = pivot.getWorldQuaternion(new THREE.Quaternion());
    const curl = across.clone().multiplyScalar(-side).applyQuaternion(world);
    const fold = finger.clone().multiplyScalar(side).applyQuaternion(world);
    const unit = at(s.hand).distanceTo(at(named.index![0]));
    const shapes = Object.fromEntries(
      (Object.keys(SHAPES) as Grip[]).map((grip) => {
        const shape = SHAPES[grip];
        const locals = new Map<THREE.Object3D, THREE.Quaternion>();
        for (const chain of chains) {
          const thumb = chain === s.thumb;
          const bend = thumb ? shape.thumb : chain === named.index ? shape.index : shape.others;
          chain.forEach((b, i) => {
            const parent = b.parent!.getWorldQuaternion(new THREE.Quaternion());
            const by = new THREE.Quaternion().setFromAxisAngle(thumb ? fold : curl, (bend[i] ?? 0) * DEG);
            // The bend about a world axis, seen from the bone's parent.
            locals.set(b, parent.clone().invert().multiply(by).multiply(parent).multiply(b.quaternion));
          });
        }
        const turns = fingers.map((b) => locals.get(b)!);
        fingers.forEach((b, i) => b.quaternion.copy(turns[i]));
        s.hand.updateWorldMatrix(true, true);
        const from = (o: THREE.Object3D) => direction(s.hand, o);
        const tip = (chain: THREE.Object3D[]) => {
          const last = from(chain[chain.length - 1]);
          return last.clone().addScaledVector(last.clone().sub(from(chain[chain.length - 2] ?? s.hand)), 0.85);
        };
        const knuckles = s.fingers.reduce((v, c) => v.add(from(c[0])), new THREE.Vector3()).divideScalar(s.fingers.length);
        const contact =
          grip === 'press'
            ? tip(named.index!)
            : grip === 'grip'
              ? knuckles.clone().addScaledVector(finger, 0.12 * unit).addScaledVector(palm, 0.32 * unit)
              : knuckles.clone().addScaledVector(palm, 0.2 * unit);
        fingers.forEach((b, i) => b.quaternion.copy(own[i]));
        s.hand.updateWorldMatrix(true, true);
        return [grip, { turns, contact } satisfies Shape];
      })
    ) as Record<Grip, Shape>;

    const parent = s.upperarm.parent;
    return {
      clavicle: parent && !this.rig.spine.includes(parent as THREE.Bone) ? parent : null,
      upper: s.upperarm,
      fore: s.forearm,
      hand: s.hand,
      fingers,
      rest: s.hand.getWorldQuaternion(new THREE.Quaternion()).premultiply(inv),
      axes: new THREE.Matrix4().makeBasis(finger, across, cross).invert(),
      shapes,
    };
  }

  /** Where the wrist belongs, and how far from the shoulder it may be without a stretch. */
  goal(input: ReachInput, yaw: number): { wrist: THREE.Vector3; arm: number } {
    const arm = input.side === 1 ? this.left : this.right;
    const wrist = new THREE.Vector3();
    this.handGoal(arm, input, yaw, wrist, new THREE.Quaternion());
    const [a, b] = this.lengths(arm);
    return { wrist, arm: COMFORT * (a + b) };
  }

  /** Where the part of the hand is that touches things (world). */
  contact(side: 1 | -1, grip: Grip): THREE.Vector3 {
    const arm = side === 1 ? this.left : this.right;
    const turn = arm.hand.getWorldQuaternion(new THREE.Quaternion()).multiply(arm.rest.clone().invert());
    return arm.shapes[grip].contact.clone().applyQuaternion(turn).add(this.v1.setFromMatrixPosition(arm.hand.matrixWorld));
  }

  /** The bones' world matrices must be those of the pose to start from. `yaw`: where she faces. */
  apply(dt: number, yaw: number, inputs: readonly ReachInput[], posture: Posture | null = null): void {
    const follow = 1 - Math.exp(-TRUNK_RATE * dt);
    let lean = 0;
    let twist = 0;
    const busy = inputs.flatMap((input) => {
      const w = THREE.MathUtils.clamp(input.weight, 0, 1);
      if (w === 0) return [];
      const arm = input.side === 1 ? this.left : this.right;
      const wrist = new THREE.Vector3();
      const turn = new THREE.Quaternion();
      this.handGoal(arm, input, yaw, wrist, turn);
      if (!input.pole) {
        lean = Math.max(lean, this.neededLean(arm, wrist, yaw) * w);
        twist -= input.side * TWIST * w;
      }
      return [{ input, w, arm, wrist, turn }];
    });
    this.lean += (lean - this.lean) * follow;
    this.twist += (twist - this.twist) * follow;
    this.leanTrunk(yaw, this.lean + (posture?.stoop ?? 0), this.twist + (posture?.turn ?? 0), posture?.tilt ?? 0, posture?.nod ?? 0);
    if (posture && Math.abs(posture.shrug) > 1e-3) this.raiseShoulders(yaw, posture.shrug);
    if (posture?.guard) this.holdArms(yaw + posture.turn, GUARD, posture.guard);
    if (posture?.wide) this.holdArms(yaw + posture.turn, WIDE, posture.wide);
    for (const { input, w, arm, wrist, turn } of busy) this.moveArm(arm, input, wrist, turn, w, yaw);
  }

  /** Both shoulders up; the arms hang from them as before. */
  private raiseShoulders(yaw: number, by: number): void {
    const forward = this.v2.set(Math.sin(yaw), 0, Math.cos(yaw)).clone();
    for (const [arm, side] of [[this.left, 1], [this.right, -1]] as const) {
      if (!arm.clavicle) continue;
      this.turnBone(arm.clavicle, this.q3.setFromAxisAngle(forward, by * side));
      this.refresh(arm.clavicle);
      this.turnBone(arm.upper, this.q3.setFromAxisAngle(forward, -by * side));
      arm.clavicle.updateMatrixWorld(true);
    }
  }

  /** Takes both arms part of the way to a pose of their own; so far their swing gets smaller. */
  private holdArms(yaw: number, { upper, fore }: ArmPose, by: number): void {
    const ahead = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const w = Math.min(1, by);
    for (const [arm, side] of [[this.left, 1], [this.right, -1]] as const) {
      const out = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(side);
      for (const [bone, end, way] of [[arm.upper, arm.fore, upper], [arm.fore, arm.hand, fore]] as const) {
        const now = this.v1.setFromMatrixPosition(end.matrixWorld).sub(this.v2.setFromMatrixPosition(bone.matrixWorld)).normalize();
        const to = this.v2.set(0, way[1], 0).addScaledVector(out, way[0]).addScaledVector(ahead, way[2]).normalize();
        to.multiplyScalar(w).addScaledVector(now, 1 - w).normalize();
        this.turnBone(bone, this.q2.setFromUnitVectors(now, to));
        bone.updateMatrixWorld(true);
      }
    }
  }

  /** Wrist and hand as they are when the hand touches the thing. */
  private handGoal(arm: Arm, { side, point, onTop, grip, into, pole }: ReachInput, yaw: number, wrist: THREE.Vector3, turn: THREE.Quaternion): void {
    const shoulder = this.v1.setFromMatrixPosition(arm.upper.matrixWorld);
    const ahead = new THREE.Vector3(point.x - shoulder.x, 0, point.z - shoulder.z);
    // Right below her shoulder there is no such way: then where she faces counts.
    ahead.addScaledVector(this.v2.set(Math.sin(yaw), 0, Math.cos(yaw)), 0.3).normalize();
    const fingers = new THREE.Vector3();
    const palm = new THREE.Vector3();
    if (pole) {
      fingers.set(Math.sin(yaw), 0.3, Math.cos(yaw));
      palm.set(-Math.cos(yaw) * side, 0, Math.sin(yaw) * side);
    } else if (onTop) {
      // From above: the fingers slant down past the thing's edge.
      fingers.copy(ahead).multiplyScalar(grip === 'flat' ? 0.95 : 0.62).addScaledVector(UP, grip === 'flat' ? -0.3 : -0.78);
      palm.copy(UP).multiplyScalar(-1);
    } else if (grip === 'flat') {
      fingers.copy(UP).multiplyScalar(0.86).addScaledVector(ahead, into ? 0 : 0.4);
      palm.copy(into ?? ahead);
    } else {
      fingers.copy(ahead).multiplyScalar(0.94).addScaledVector(UP, grip === 'press' ? 0.12 : -0.3);
      palm.copy(UP).multiplyScalar(-1);
    }
    fingers.normalize();
    palm.addScaledVector(fingers, -palm.dot(fingers)).normalize();
    const across = new THREE.Vector3().crossVectors(palm, fingers).multiplyScalar(side);
    const cross = new THREE.Vector3().crossVectors(fingers, across);
    const by = this.q1.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fingers, across, cross).multiply(arm.axes));
    turn.copy(by).multiply(arm.rest);
    wrist.copy(arm.shapes[grip].contact).applyQuaternion(by).negate().add(point);
  }

  /** How far the trunk has to come forward for the arm to get there without stretching. */
  private neededLean(arm: Arm, wrist: THREE.Vector3, yaw: number): number {
    const base = this.v1.setFromMatrixPosition(this.rig.spine[0].matrixWorld);
    const shoulder = this.v2.setFromMatrixPosition(arm.upper.matrixWorld).sub(base);
    const goal = wrist.clone().sub(base);
    const reach = COMFORT * this.lengths(arm).reduce((a, b) => a + b, 0);
    const axis = this.s1.set(Math.cos(yaw), 0, -Math.sin(yaw));
    const p = new THREE.Vector3();
    // The spine bends along its length: the shoulder comes as far as with a stiff trunk bent by less.
    const missing = (angle: number) => p.copy(shoulder).applyAxisAngle(axis, angle * 0.72).distanceTo(goal) - reach;
    if (missing(0) <= 0) return 0;
    let low = 0;
    let high = LEAN_MAX;
    if (missing(high) > 0) return high;
    for (let i = 0; i < 10; i++) {
      const mid = (low + high) / 2;
      if (missing(mid) > 0) low = mid;
      else high = mid;
    }
    return high;
  }

  private lengths(arm: Arm): [number, number] {
    const a = new THREE.Vector3().setFromMatrixPosition(arm.upper.matrixWorld);
    const b = new THREE.Vector3().setFromMatrixPosition(arm.fore.matrixWorld);
    const c = new THREE.Vector3().setFromMatrixPosition(arm.hand.matrixWorld);
    return [a.distanceTo(b), b.distanceTo(c)];
  }

  /** Spine bone by spine bone; the head keeps looking where it did, but for a nod. */
  private leanTrunk(yaw: number, lean: number, twist: number, tilt: number, nod: number): void {
    if (Math.abs(lean) + Math.abs(twist) + Math.abs(tilt) + Math.abs(nod) < 1e-3) return;
    const { spine, neck, head } = this.rig;
    head.matrixWorld.decompose(this.s1, this.q3, this.s2);
    const looked = this.q3.clone();
    const share = 1 / spine.length;
    const by = new THREE.Quaternion()
      .setFromAxisAngle(this.v1.set(Math.cos(yaw), 0, -Math.sin(yaw)), lean * share)
      .premultiply(this.q2.setFromAxisAngle(this.v1.set(Math.sin(yaw), 0, Math.cos(yaw)), -tilt * share))
      .premultiply(this.q2.setFromAxisAngle(UP, twist * share));
    for (const b of spine) {
      this.turnBone(b, by);
      this.refresh(b);
    }
    // Everything on the last spine bone: neck, both shoulders.
    spine[spine.length - 1].updateMatrixWorld(true);
    head.matrixWorld.decompose(this.s1, this.q3, this.s2);
    const back = looked.multiply(this.q3.invert());
    const parts = neck.length + 1;
    const part = new THREE.Quaternion().slerpQuaternions(IDENTITY, back, 0.85 / parts)
      .premultiply(this.q2.setFromAxisAngle(this.v1.set(Math.cos(yaw), 0, -Math.sin(yaw)), nod / parts));
    for (const b of [...neck, head]) {
      this.turnBone(b, part);
      b.updateMatrixWorld(true);
    }
  }

  private moveArm(arm: Arm, input: ReachInput, goal: THREE.Vector3, turn: THREE.Quaternion, w: number, yaw: number): void {
    const { side } = input;
    if (arm.clavicle) {
      const joint = this.v1.setFromMatrixPosition(arm.clavicle.matrixWorld);
      const now = this.v2.setFromMatrixPosition(arm.upper.matrixWorld).sub(joint).normalize();
      const to = this.s1.copy(goal).sub(joint).normalize();
      this.q2.setFromUnitVectors(now, to);
      const angle = 2 * Math.acos(Math.min(1, Math.abs(this.q2.w)));
      const share = angle < 1e-4 ? 0 : Math.min(SHOULDER_SHARE, SHOULDER_MAX / angle) * w;
      this.turnBone(arm.clavicle, this.q3.slerpQuaternions(IDENTITY, this.q2, share));
      arm.clavicle.updateMatrixWorld(true);
    }
    const shoulder = new THREE.Vector3().setFromMatrixPosition(arm.upper.matrixWorld);
    const elbow = new THREE.Vector3().setFromMatrixPosition(arm.fore.matrixWorld);
    const hand = new THREE.Vector3().setFromMatrixPosition(arm.hand.matrixWorld);
    const [a, b] = this.lengths(arm);
    const out = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(side);
    const wrist = hand.clone().lerp(goal, w).addScaledVector(out, BULGE * Math.sin(Math.PI * w));

    const line = wrist.clone().sub(shoulder);
    const far = line.length();
    line.normalize();
    // Out of reach the arm stretches towards it softly instead of snapping straight.
    const most = STRAIGHT * (a + b);
    const free = COMFORT * (a + b) * 1.02;
    const d = THREE.MathUtils.clamp(
      far <= free ? far : free + (most - free) * (1 - Math.exp(-(far - free) / (most - free))),
      Math.abs(a - b) + 0.02, most
    );
    // The elbow hangs: down, a bit out and back.
    const was = elbow.clone().sub(shoulder);
    was.addScaledVector(line, -was.dot(line));
    const pole = new THREE.Vector3(0, -1, 0).addScaledVector(out, 0.42)
      .add(this.v1.set(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(0.25));
    pole.addScaledVector(line, -pole.dot(line)).normalize();
    if (was.lengthSq() > 1e-8) pole.multiplyScalar(smooth(w * 1.6)).addScaledVector(was.normalize(), 1 - smooth(w * 1.6));
    pole.addScaledVector(line, -pole.dot(line)).normalize();
    const along = (a * a + d * d - b * b) / (2 * d);
    const bent = shoulder.clone().addScaledVector(line, along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
    const end = shoulder.clone().addScaledVector(line, d);

    this.turnBone(arm.upper, this.q2.setFromUnitVectors(elbow.sub(shoulder).normalize(), bent.clone().sub(shoulder).normalize()));
    arm.upper.updateMatrixWorld(true);
    elbow.setFromMatrixPosition(arm.fore.matrixWorld);
    hand.setFromMatrixPosition(arm.hand.matrixWorld);
    const bone = end.sub(elbow).normalize();
    this.turnBone(arm.fore, this.q2.setFromUnitVectors(hand.sub(elbow).normalize(), bone));
    arm.fore.updateMatrixWorld(true);

    // The hand turns to its place, the forearm takes part of the twist.
    arm.hand.matrixWorld.decompose(this.s1, this.q2, this.s2);
    const now = this.q2.clone();
    const want = now.clone().slerp(turn, smooth(w * 1.15));
    const by = want.clone().multiply(now.invert());
    if (by.w < 0) by.set(-by.x, -by.y, -by.z, -by.w);
    const spin = 2 * Math.atan2(this.v1.set(by.x, by.y, by.z).dot(bone), by.w);
    this.turnBone(arm.fore, this.q3.setFromAxisAngle(bone, Math.atan2(Math.sin(spin), Math.cos(spin)) * FOREARM_TWIST));
    arm.fore.updateMatrixWorld(true);
    arm.fore.matrixWorld.decompose(this.s1, this.q1, this.s2);
    arm.hand.quaternion.copy(this.q1.invert()).multiply(want);

    const closed = smooth((w - 0.15) / 0.7);
    const { turns } = arm.shapes[input.grip];
    arm.fingers.forEach((f, i) => f.quaternion.slerp(turns[i], closed));
    arm.hand.updateMatrixWorld(true);
  }

  private refresh(o: THREE.Object3D): void {
    o.updateMatrix();
    o.matrixWorld.multiplyMatrices(o.parent!.matrixWorld, o.matrix);
  }

  /** Turns a bone (and what hangs on it) by a world rotation. */
  private turnBone(bone: THREE.Object3D, by: THREE.Quaternion): void {
    bone.parent!.matrixWorld.decompose(this.s1, this.q1, this.s2);
    bone.quaternion.premultiply(this.q1).premultiply(by).premultiply(this.q1.invert());
  }
}
