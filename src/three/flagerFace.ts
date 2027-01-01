import * as THREE from 'three';
import type { ActNumber, StoryFlags } from '../game/types';

/** What Flager wears on the face: it comes and goes with the story, so it is no part of the model. */
export interface FlagerFace {
  /** In metres, round the joint of the head, looking along +z. */
  root: THREE.Group;
  visor: THREE.Mesh | null;
}

export const flagerVisorOff = (act: ActNumber, flags: StoryFlags) =>
  act === 5 || Boolean(flags.flagerVisorOff) || Boolean(flags.bossDefeated);

export function buildFlagerFace(act: ActNumber, flags: StoryFlags): FlagerFace {
  const off = flagerVisorOff(act, flags);
  const root = new THREE.Group();
  root.name = 'FlagerFace';
  // The switched-off visor is pushed up on the forehead
  const color = off ? 0x0f172a : flags.thermalCrisisActive ? 0xea580c : 0x38bdf8;
  const wide = off ? 1.09 : 1;
  const visor = band([0.075 * wide, 0.103 * wide], off ? 0.03 : 0.036, [-1.5, 1.5], new THREE.MeshStandardMaterial({
    color, emissive: off ? 0x000000 : color, emissiveIntensity: off ? 0 : 1.35, roughness: 0.15, metalness: 0.9,
  }));
  visor.position.set(0, off ? 0.108 : 0.05, off ? 0.01 : 0.014);
  if (off) visor.rotation.x = -0.25;
  const strap = band([0.075 * wide, 0.103 * wide], 0.014, [1.5, Math.PI * 2 - 1.5], new THREE.MeshStandardMaterial({ color: 0x1a2029, roughness: 0.6, metalness: 0.5 }));
  strap.position.copy(visor.position);
  strap.rotation.copy(visor.rotation);
  root.add(visor, strap);
  // Contacts of the neural link behind the right ear
  const stud = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.2 });
  for (let i = 0; i < 3; i++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 6), stud);
    dot.position.set(-0.071, 0.004 - i * 0.02, -0.03 - i * 0.004);
    root.add(dot);
  }
  if (flags.sharedLastCig || act === 5) {
    const cig = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.07, 8), new THREE.MeshStandardMaterial({ color: 0xb9b4a6, roughness: 0.8 }));
    cig.rotation.set(Math.PI / 2 - 0.12, 0, 0.25);
    cig.position.set(-0.024, -0.032, 0.125);
    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 8), new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xef4444, emissiveIntensity: 3.8 }));
    ember.position.copy(new THREE.Vector3(0, 0.035, 0).applyEuler(cig.rotation)).add(cig.position);
    root.add(cig, ember);
  }
  return { root, visor: off ? null : visor };
}

/** A band round the head, square at the temples: half-width and half-depth, height, from and to which angle (0 is the nose). */
function band([w, d]: readonly [number, number], h: number, [from, to]: readonly [number, number], mat: THREE.MeshStandardMaterial): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(1, 1, h, 32, 1, true, from, to - from);
  const at = geo.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const [x, z] = [at.getX(i), at.getZ(i)];
    const out = (Math.abs(x) ** 2.7 + Math.abs(z) ** 2.7) ** (-1 / 2.7);
    at.setXYZ(i, x * out * w, at.getY(i), z * out * d);
  }
  geo.computeVertexNormals();
  mat.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.noOutline = true;
  return mesh;
}

/** Hangs something on the head of a character, see `wearOn`. */
export const wearOnHead = (root: THREE.Object3D, worn: THREE.Object3D): boolean => wearOn(root, 'Head', worn);

/**
 * Hangs something on a bone of a character, `worn` being in metres round its joint and looking the
 * way the character does in the rest pose. `root` is what `instantiateCustomGlb` returns, not placed yet.
 */
export function wearOn(root: THREE.Object3D, bone: string, worn: THREE.Object3D): boolean {
  root.updateMatrixWorld(true);
  let holder: THREE.Bone | undefined;
  let skin: THREE.SkinnedMesh | undefined;
  root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) skin ??= o as THREE.SkinnedMesh;
    if ((o as THREE.Bone).isBone && o.name === bone) holder = o as THREE.Bone;
  });
  const bones = skin?.skeleton.bones;
  const i = holder && bones ? bones.indexOf(holder) : -1;
  // The bone nobody animates tells where the rest pose stands in the world
  const still = bones?.findIndex((b) => b.name === 'BoneRoot') ?? -1;
  if (!holder || i < 0 || still < 0) return false;
  const inverses = skin!.skeleton.boneInverses;
  const rest = bones![still].matrixWorld.clone().multiply(inverses[still]).multiply(inverses[i].clone().invert());
  const at = new THREE.Vector3().setFromMatrixPosition(rest).applyMatrix4(root.matrixWorld.clone().invert());
  const place = root.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(at));
  rest.invert().multiply(place).decompose(worn.position, worn.quaternion, worn.scale);
  worn.userData.wear = bone;
  holder.add(worn);
  return true;
}
