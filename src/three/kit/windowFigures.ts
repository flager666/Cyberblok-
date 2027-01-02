import * as THREE from 'three';
import { GeometryBatcher } from './batcher';
import type { Figure } from '../tenants';

/**
 * The people in the windows further off: a few hundred triangles each, with the light of their room
 * painted on their outline, so that they stay dark against it. Their joints have names and are moved
 * by the swings of src/three/tenants.ts.
 */
let skin: THREE.MeshBasicMaterial | null = null;
const material = () => (skin ??= new THREE.MeshBasicMaterial({ vertexColors: true }));

/** From behind and above, where the lamp is. */
const LAMP = new THREE.Vector3(0.2, 0.65, -0.75).normalize();

function paint(geo: THREE.BufferGeometry, hex: number, rim: THREE.Color, own = 0): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.getAttribute('normal');
  const base = new THREE.Color(hex);
  const v = new THREE.Vector3();
  const out: number[] = [];
  for (let i = 0; i < n.count; i++) {
    const k = own || 0.13 + 0.85 * Math.max(0, v.fromBufferAttribute(n, i).dot(LAMP) * 0.8 + 0.2) ** 1.4;
    out.push(base.r * k * (own ? 1 : rim.r), base.g * k * (own ? 1 : rim.g), base.b * k * (own ? 1 : rim.b));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
  return g;
}

/** A node whose own shape is one mesh of its name. */
class Joint {
  readonly node = new THREE.Group();
  private readonly batch = new GeometryBatcher();
  constructor(name: string, private readonly rim: THREE.Color, parent: THREE.Object3D | null, x = 0, y = 0, z = 0) {
    this.node.name = name;
    this.node.rotation.order = 'YXZ';
    this.node.position.set(x, y, z);
    parent?.add(this.node);
  }
  add(geo: THREE.BufferGeometry, hex: number, x: number, y: number, z: number, scale: [number, number, number] = [1, 1, 1], turn: { x?: number; y?: number; z?: number } = {}, own = 0): this {
    geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(turn.x ?? 0, turn.y ?? 0, turn.z ?? 0)), new THREE.Vector3(...scale)));
    geo.computeVertexNormals();
    this.batch.add(paint(geo, hex, this.rim, own), material(), { x: 0, y: 0, z: 0 });
    return this;
  }
  done(): THREE.Group {
    this.batch.flush(this.node);
    return this.node;
  }
}

const ball = (r: number) => (r < 0.03 ? new THREE.SphereGeometry(r, 5, 4) : new THREE.SphereGeometry(r, 10, 8));
const limb = (r: number, long: number) => new THREE.CapsuleGeometry(r, long, 2, 7);

export function buildFigure(f: Figure): THREE.Group {
  const rim = new THREE.Color(f.rim).lerp(new THREE.Color(1, 1, 1), 0.25);
  const root = new Joint(f.name, rim, null);
  if (f.kind === 'cat') {
    root.add(ball(0.1), f.top, 0, 0.1, -0.04, [0.95, 1.05, 1.15]).add(ball(0.075), f.top, 0, 0.2, 0.02, [0.95, 1.25, 0.9]);
    for (const s of [-1, 1]) root.add(limb(0.02, 0.1), f.skin, s * 0.035, 0.075, 0.075);
    const head = new Joint(`${f.name}Head`, rim, root.node, 0, 0.3, 0.045);
    head.add(ball(0.062), f.skin, 0, 0.02, 0, [1.05, 0.9, 0.95]).add(ball(0.026), 0xf4e2c8, 0, 0.002, 0.05);
    for (const s of [-1, 1]) {
      head.add(new THREE.ConeGeometry(0.024, 0.05, 4), f.hair, s * 0.036, 0.082, 0);
      head.add(ball(0.0075), 0xd8ff8a, s * 0.024, 0.028, 0.055, [1, 1, 0.5], {}, 0.8);
    }
    const tail = new Joint(`${f.name}Tail`, rim, root.node, 0.06, 0.03, -0.12);
    tail.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.12, 0, 0], [0.19, 0.06, 0], [0.2, 0.17, 0]].map((v) => new THREE.Vector3(...v))), 12, 0.015, 6), f.hair, 0, 0, 0);
    for (const j of [head, tail]) j.done();
    return root.done();
  }
  // Made 1.72 m tall, feet at 0
  const s = f.height / 1.72;
  // (Behind the low windows of the Street nobody sees them)
  const legs = (f.place === 'street' ? [] : [-1, 1]).map((side) => {
    const j = new Joint(`${f.name}Leg${side < 0 ? 'R' : 'L'}`, rim, root.node, side * 0.09 * s, 0.9 * s, 0);
    return j.add(limb(0.075 * s, 0.68 * s), f.legs, 0, -0.42 * s, 0).add(new THREE.BoxGeometry(0.09 * s, 0.07 * s, 0.24 * s), 0x1a1614, 0, -0.865 * s, 0.05 * s);
  });
  const torso = new Joint(`${f.name}Torso`, rim, root.node, 0, 0.9 * s, 0);
  torso
    .add(ball(0.17 * s), f.legs, 0, 0.02 * s, 0, [1, 0.75, 0.75])
    .add(new THREE.CylinderGeometry(0.19 * s, 0.155 * s, 0.44 * s, 14), f.top, 0, 0.27 * s, 0, [1, 1, 0.62])
    .add(ball(0.19 * s), f.top, 0, 0.48 * s, 0, [1.05, 0.42, 0.62])
    .add(new THREE.CylinderGeometry(0.05 * s, 0.06 * s, 0.14 * s, 8), f.skin, 0, 0.58 * s, 0);
  const head = new Joint(`${f.name}Head`, rim, torso.node, 0, 0.6 * s, 0.005);
  head
    .add(ball(0.095 * s), f.skin, 0, 0.11 * s, 0.01 * s, [0.84, 1.18, 0.96])
    .add(ball(0.02 * s), f.skin, 0, 0.1 * s, 0.1 * s)
    .add(ball(0.102 * s), f.hair, 0, 0.145 * s, -0.022 * s, [0.92, 1.02, 0.98]);
  if (f.longHair) head.add(new THREE.CylinderGeometry(0.085 * s, 0.115 * s, 0.26 * s, 10), f.hair, 0, 0.02 * s, -0.045 * s, [1, 1, 0.6]);
  const arms = [-1, 1].flatMap((side) => {
    const c = side < 0 ? 'R' : 'L';
    const arm = new Joint(`${f.name}Arm${c}`, rim, torso.node, side * 0.215 * s, 0.49 * s, 0);
    arm.add(limb(0.045 * s, 0.22 * s), f.top, 0, -0.13 * s, 0);
    const fore = new Joint(`${f.name}Fore${c}`, rim, arm.node, 0, -0.28 * s, 0);
    fore.add(limb(0.036 * s, 0.18 * s), f.top, 0, -0.1 * s, 0).add(ball(0.045 * s), f.skin, 0, -0.26 * s, 0, [0.8, 1.15, 0.6]);
    if (side < 0 && f.item === 'cigarette') {
      fore.add(new THREE.CylinderGeometry(0.005, 0.005, 0.07, 5), 0xf0ead8, -0.01, -0.31 * s, 0.03, [1, 1, 1], { x: 1.1 }).add(ball(0.011), 0xff7a2a, -0.01, -0.325 * s, 0.065, [1, 1, 1], {}, 1);
    }
    if (side < 0 && f.item === 'phone') fore.add(new THREE.BoxGeometry(0.075, 0.15, 0.012), 0x14161a, 0.01, -0.3 * s, 0.03).add(new THREE.BoxGeometry(0.065, 0.13, 0.004), 0x9fdcff, 0.01, -0.3 * s, 0.022, [1, 1, 1], {}, 0.9);
    if (side < 0 && f.item === 'ladle') fore.add(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 5), 0xc8ccd0, 0, -0.3 * s, 0.1, [1, 1, 1], { x: 1.25 });
    return [arm, fore];
  });
  for (const j of [...legs, torso, head, ...arms]) j.done();
  return root.done();
}
