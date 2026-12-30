import * as THREE from 'three';

/**
 * Cuts the traversing gun off a one-piece vehicle model. The generated tank, square turret and
 * gate fortress are single meshes, but their turret, barrels and hull are separate shells inside
 * them, so whole shells are sorted into "gun" and "hull" and nothing is torn open.
 *
 * All values are in the file's own axes: x up (away from the ground), y forward, z sideways.
 */
export interface GunCut {
  /** the point the gun turns about */
  pivotY: number;
  pivotZ: number;
  /** a shell centred this close to the pivot and above `minUp` rides on the turret */
  reach: number;
  minUp: number;
  /** a shell ahead of the turret and within this distance of the centre line is a barrel */
  barrelHalfWidth: number;
}

type Attribute = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;

/** Sorts triangles into gun and hull index lists, keeping every connected shell whole. */
export function splitGunIndices(position: Attribute, index: ArrayLike<number>, cut: GunCut) {
  const parent = Array.from({ length: position.count }, (_, i) => i);
  const find = (i: number) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  // vertices doubled along texture seams still belong to one shell
  const seen = new Map<string, number>();
  for (let i = 0; i < position.count; i++) {
    const key = `${position.getX(i).toFixed(4)},${position.getY(i).toFixed(4)},${position.getZ(i).toFixed(4)}`;
    const first = seen.get(key);
    if (first === undefined) seen.set(key, i);
    else parent[find(i)] = find(first);
  }
  for (let i = 0; i < index.length; i += 3) {
    parent[find(index[i])] = find(index[i + 1]);
    parent[find(index[i + 1])] = find(index[i + 2]);
  }

  const shells = new Map<number, THREE.Box3>();
  const p = new THREE.Vector3();
  for (let i = 0; i < index.length; i++) {
    const id = find(index[i]);
    let box = shells.get(id);
    if (!box) shells.set(id, (box = new THREE.Box3()));
    box.expandByPoint(p.set(position.getX(index[i]), position.getY(index[i]), position.getZ(index[i])));
  }
  const onGun = new Set<number>();
  for (const [id, box] of shells) {
    const c = box.getCenter(p);
    const y = c.y - cut.pivotY;
    const z = c.z - cut.pivotZ;
    const rides = c.x > cut.minUp && Math.hypot(y, z) < cut.reach;
    const barrel =
      y > 0 &&
      box.max.x > cut.minUp &&
      box.max.z - cut.pivotZ < cut.barrelHalfWidth &&
      cut.pivotZ - box.min.z < cut.barrelHalfWidth;
    if (rides || barrel) onGun.add(id);
  }

  const gun: number[] = [];
  const hull: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    (onGun.has(find(index[i])) ? gun : hull).push(index[i], index[i + 1], index[i + 2]);
  }
  return { gun, hull };
}

/** the two halves per source geometry, shared by every enemy built from the same file */
const halves = new WeakMap<THREE.BufferGeometry, { gun: THREE.BufferGeometry; hull: THREE.BufferGeometry }>();

/** The same vertices drawn through another index list. */
function withIndex(source: THREE.BufferGeometry, index: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const name of Object.keys(source.attributes)) g.setAttribute(name, source.attributes[name]);
  g.setIndex(index);
  g.boundingBox = source.boundingBox?.clone() ?? null;
  // a turned barrel swings outside the shape it was measured in
  source.computeBoundingSphere();
  g.boundingSphere = source.boundingSphere!.clone();
  g.boundingSphere.radius *= 1.5;
  return g;
}

/**
 * Rebuilds the craft's mesh as a hull and a gun on a pivot. Returns the pivot (turn it with
 * `rotation.x`, positive to the same side as a positive yaw of the whole craft), or null when the
 * model does not come apart as expected; the craft is then left as it was.
 */
export function detachGun(root: THREE.Object3D, cut: GunCut): THREE.Object3D | null {
  let mesh: THREE.Mesh | null = null;
  root.traverse((o) => {
    if (!mesh && (o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh;
  });
  const body = mesh as THREE.Mesh | null;
  if (!body?.geometry.index) return null;
  let parts = halves.get(body.geometry);
  if (!parts) {
    const { gun, hull } = splitGunIndices(body.geometry.attributes.position, body.geometry.index.array, cut);
    if (!gun.length || !hull.length) return null;
    parts = { gun: withIndex(body.geometry, gun), hull: withIndex(body.geometry, hull) };
    halves.set(body.geometry, parts);
  }
  body.geometry = parts.hull;
  const pivot = new THREE.Group();
  pivot.name = 'gun';
  pivot.position.set(0, cut.pivotY, cut.pivotZ);
  const gunMesh = new THREE.Mesh(parts.gun, body.material);
  gunMesh.position.set(0, -cut.pivotY, -cut.pivotZ);
  gunMesh.userData = { ...body.userData };
  gunMesh.castShadow = body.castShadow;
  gunMesh.receiveShadow = body.receiveShadow;
  pivot.add(gunMesh);
  body.add(pivot);
  return pivot;
}

/** A model made of separate parts, with its top facing +Z: the gun is the named ones. */
export interface GunParts {
  nodes: readonly string[];
  /** the point the gun turns about, in the parts' common frame */
  pivotX: number;
  pivotY: number;
}

/** Like `detachGun`, for a model whose turret and barrels are nodes of their own. */
export function detachGunParts(root: THREE.Object3D, { nodes, pivotX, pivotY }: GunParts): THREE.Object3D | null {
  const parts = nodes.map((name) => root.getObjectByName(name));
  const frame = parts[0]?.parent;
  if (!frame || parts.some((p) => p?.parent !== frame)) return null;
  // the mount's x axis is the model's up (+Z), so this gun turns with rotation.x as well
  const mount = new THREE.Group();
  mount.position.set(pivotX, pivotY, 0);
  mount.rotation.y = -Math.PI / 2;
  const pivot = new THREE.Group();
  pivot.name = 'gun';
  mount.add(pivot);
  frame.add(mount);
  root.updateMatrixWorld(true);
  for (const part of parts) pivot.attach(part!);
  return pivot;
}

/** Eases a gun's bearing toward its target the short way round. */
export function traverseGun(from: number, to: number, dt: number, rate = 9): number {
  const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + gap * (1 - Math.exp(-dt * rate));
}
