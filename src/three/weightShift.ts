import * as THREE from 'three';
import { Eased } from './eased';
import { mirrorName } from './mocapCycle';

/**
 * Nobody stands on the same leg for long. The standing clip has Fagatka's weight on her right leg;
 * every now and then she moves it over to the left one and back again. The other side is the clip
 * seen in a mirror that stands between her feet, so hips, shoulders and the hands on her hips agree
 * with each other all the way across. The feet stay where they are (see PlayerBody.placeLegs).
 */

/** Seconds on one leg: the first time after she has come to a stand, and then. */
const FIRST = [4, 6.5] as const;
const NEXT = [7, 13] as const;
/** In a conversation she keeps still for longer. */
const CALM = 1.7;
/** How fast she moves over (1/s): the hips first, then what is above them. */
const HIPS_RATE = 4.6;
const TRUNK_RATE = 3.9;
/** What is left of it runs out this fast once something else moves her (1/s). */
const LET_GO = 11;
/** Both knees give a little half way (leg lengths). */
const DIP = 0.013;
/** How much of the way from one foot to the other the hips also go forwards or back. */
const FORE = 0.7;

interface Part {
  bone: THREE.Object3D;
  /** In `parts`: the bone it hangs on (-1: none of them) and the one on her other side. */
  parent: number;
  twin: number;
  trunk: boolean;
  /** Rotation at rest, seen from the pivot. */
  rest: THREE.Quaternion;
  /** The turn from there in the standing clip, and where the bone is in the mirror. */
  world: THREE.Quaternion;
  mirrored: THREE.Quaternion;
  /** What she still has of the other side, on top of the pose that has taken over. */
  left: THREE.Quaternion;
}

export class WeightShift {
  private readonly parts: Part[] = [];
  private readonly hips = new Eased(HIPS_RATE);
  private readonly trunk = new Eased(TRUNK_RATE);
  /** Her weight is where the clip has it (0) or on the other leg (1). */
  private side: 0 | 1 = 0;
  private wait = 0;
  private count = 0;
  private stood = false;
  /** 1 as something else takes over, then on its way to 0. */
  private readonly rest = new Eased(LET_GO);
  /** How far the hips are from where the clip has them, in her own axes (tiles). */
  private readonly off = new THREE.Vector3();

  private readonly q1 = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly v1 = new THREE.Vector3();
  private readonly m1 = new THREE.Matrix4();
  private readonly m3 = new THREE.Matrix3();
  private readonly balls = [new THREE.Vector3(), new THREE.Vector3()];

  /** `pivot`: she stands on its origin, turned the way she looks; `root`: her hips. */
  constructor(
    private readonly pivot: THREE.Object3D,
    private readonly root: THREE.Object3D,
    legs: readonly THREE.Object3D[],
    private readonly legLength: number
  ) {
    const from = pivot.getWorldQuaternion(new THREE.Quaternion()).invert();
    const index = new Map<THREE.Object3D, number>();
    const leg = new Set<THREE.Object3D>();
    for (const l of legs) l.traverse((o) => leg.add(o));
    root.traverse((bone) => {
      if (!(bone as THREE.Bone).isBone) return;
      index.set(bone, this.parts.length);
      this.parts.push({
        bone,
        parent: bone === root ? -1 : index.get(bone.parent!)!,
        twin: 0,
        trunk: bone !== root && !leg.has(bone),
        rest: bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(from),
        world: new THREE.Quaternion(),
        mirrored: new THREE.Quaternion(),
        left: new THREE.Quaternion(),
      });
    });
    const named = new Map(this.parts.map((p, i) => [p.bone.name, i]));
    this.parts.forEach((p, i) => (p.twin = named.get(mirrorName(p.bone.name)) ?? i));
  }

  get bones(): THREE.Object3D[] {
    return this.parts.map((p) => p.bone);
  }

  /** How far her weight is over from where the clip has it (0..1). */
  get over(): number {
    return this.hips.value;
  }

  reset(): void {
    this.side = 0;
    this.stood = false;
    for (const e of [this.hips, this.trunk, this.rest]) e.reset();
  }

  /**
   * On top of what the clip shows. `stands`: nothing but the standing clip moves her; `feet`: the
   * balls of her left and right foot (world); `calm`: somebody talks to her.
   */
  apply(dt: number, stands: boolean, feet: readonly THREE.Vector3[], calm: boolean): void {
    if (stands) {
      if (!this.stood) this.wait = this.between(FIRST);
      this.wait -= calm ? dt / CALM : dt;
      if (this.wait <= 0) {
        this.side = this.side === 0 ? 1 : 0;
        this.wait = this.between(NEXT);
      }
      this.hips.to(this.side, dt);
      this.trunk.to(this.side, dt);
    } else if (this.stood && this.hips.value > 1e-3) {
      // What she still has of the other side runs out on top of the pose that takes over.
      this.reset();
      this.rest.reset(1);
    }
    this.stood = stands;
    if (this.hips.value > 1e-3) this.mirror(feet);
    else if (this.rest.to(0, dt) > 1e-3) this.runOut();
  }

  /** Never quite the same time, and always the same row of times. */
  private between([least, most]: readonly [number, number]): number {
    this.count++;
    const x = Math.sin(this.count * 12.9898) * 43758.5453;
    return least + (most - least) * (x - Math.floor(x));
  }

  private mirror(feet: readonly THREE.Vector3[]): void {
    const { parts, root, pivot } = this;
    // Where everything points, seen from the pivot.
    const base = root.parent!.getWorldQuaternion(this.q1).premultiply(pivot.getWorldQuaternion(this.q2).invert());
    for (const p of parts) p.world.copy(p.parent < 0 ? base : parts[p.parent].world).multiply(p.bone.quaternion);
    for (const p of parts) {
      const twin = parts[p.twin];
      const turn = this.q2.copy(twin.rest).invert().premultiply(twin.world);
      p.mirrored.set(turn.x, -turn.y, -turn.z, turn.w).multiply(p.rest);
    }
    for (const p of parts) {
      const own = p.bone.quaternion;
      p.left.copy(own).invert();
      this.q2.copy(p.parent < 0 ? base : parts[p.parent].mirrored).invert().multiply(p.mirrored);
      own.slerp(this.q2, p.trunk ? this.trunk.value : this.hips.value);
      p.left.premultiply(own);
    }

    // The mirror stands between her feet, wherever they are.
    const inv = this.m1.copy(pivot.matrixWorld).invert();
    const [l, r] = this.balls.map((b, i) => b.copy(feet[i]).applyMatrix4(inv));
    const at = this.v1.setFromMatrixPosition(root.matrixWorld).applyMatrix4(inv);
    const onRight = Math.abs(at.x - r.x) < Math.abs(at.x - l.x);
    const by = this.hips.value;
    this.off.set(
      (l.x + r.x - 2 * at.x) * by,
      -DIP * this.legLength * 4 * by * (1 - by),
      (onRight ? l.z - r.z : r.z - l.z) * FORE * by
    );
    this.moveHips(1);
  }

  private runOut(): void {
    for (const p of this.parts) p.bone.quaternion.premultiply(this.q1.identity().slerp(p.left, this.rest.value));
    this.moveHips(this.rest.value);
  }

  private moveHips(by: number): void {
    const { root, pivot } = this;
    const off = this.v1.copy(this.off).multiplyScalar(by).applyMatrix3(this.m3.setFromMatrix4(pivot.matrixWorld));
    root.position.add(off.applyMatrix3(this.m3.setFromMatrix4(this.m1.copy(root.parent!.matrixWorld).invert())));
    root.updateMatrixWorld(true);
  }
}
