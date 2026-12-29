import * as THREE from 'three';
import {
  BOSS_PHASE2_FRACTION,
  MECH_LAND_TIME,
  MECH_RETREAT_TIME,
  MECH_TUNING,
  type BossCannonLine,
  type WitekBossShip,
} from '../game/cyberspaceEngine';
import { hasCustomGlbSlot, instantiateCustomGlb } from './customGlbRegistry';
import { MechGait, Spring, type Footfall, type GaitConfig } from './mechGait';
import {
  applyMechPose,
  blendMechPose,
  createMechRig,
  neutralMechPose,
  resetMechRig,
  setBoneModelOffset,
  solveLegIK,
  type MechPose,
  type MechRig,
} from './mechRig';
import { createGlowTexture } from './shmupBullets';
import { instantiateShmupGlb, setCraftEmissive } from './shmupModels';
import {
  burstStart,
  buildSegmentPlans,
  lockTime,
  segmentState,
  smoothstep,
  swapTime,
  TRANSFORM_RING_HEIGHT,
  TRANSFORM_STAGES,
  transformAirLift,
  transformCompress,
  transformCore,
  transformCrack,
  transformWake,
  WITEK_SHIP_TURRETS,
  type RestPose,
  type SegmentPlan,
  type SegmentState,
} from './witekChoreography';
import { applySurfaceFx, ArcBolts, hash, JET_ORANGE, JetFlame, type SurfaceFx } from './witekFx';

/**
 * WITEK-OMEGA built from its two Tripo models: the battleship (13 loose segments, one of them the
 * cannon) and the rigged mech (11 skinned parts on a humanoid skeleton, cannon on the right
 * shoulder). Both face the player: the ship nose-down the screen, the mech upright on the screen
 * facing the camera, standing on the deck as on a floor (its feet at the bottom of the figure).
 *
 * The renderer calls `update` once a frame with the engine state. The ship flies on its engine
 * flames; the transformation cracks it open, bursts it round an energy core and builds the mech out
 * of the pieces; the mech walks — feet planted, legs solved by IK, the body bobbing over them — and
 * lights its jets only for the fast moves (dash, leap, retreat).
 */

const PLAY_Y = 0.35;
/** ship length along its nose (world units) before it is fitted to the engine's wing-cannon span */
const SHIP_LENGTH = 7.5;
/** about 210 px tall, so the mech stands as big on screen as the battleship it was built from */
const MECH_HEIGHT = 6.2;
/** standing up for the low cameras: not quite upright, and this far behind the lying mech's feet */
const STAND_ANGLE = 1.5;
const STAND_BACK = 1.2;
/** size of the mech against the 4.4-unit model the effects below were first tuned on */
const MK = MECH_HEIGHT / 4.4;
/** Right after the cannon (the last part) locks, the skinned mech takes over from the loose parts. */
const HANDOFF = 0.885;
/** how high (world units, towards the camera) the assembly hangs on the core's power */
const HANG_HEIGHT = 1.6;
/** how high the leap carries the mech towards the camera at its top */
const LEAP_LIFT = 3.4;
/** a step lifts the ankle this far (model units, at lift 1) up the body and towards the camera */
const STEP_UP = 0.11;
const STEP_FWD = 0.055;
/** knees point forward and a little outwards (model space), foot 0 = the right leg */
const KNEE_POLE: readonly [THREE.Vector3, THREE.Vector3] = [
  new THREE.Vector3(-0.25, 0, 1).normalize(),
  new THREE.Vector3(0.25, 0, 1).normalize(),
];
const LEG_SIDES = ['R', 'L'] as const;
const DEATH_BREAK = 0.75;
const DEATH_END = 1.9;

// Model-space reference points (the GLB's own coordinates), measured on the two files.
const SHIP_CANNON_BREECH = new THREE.Vector3(0.144, 0.33, 0.15);
const SHIP_NOZZLES: { seg: string; at: [number, number, number]; r: number; len: number }[] = [
  { seg: 'tripo_part_2', at: [0.14, 0.0, 0.05], r: 0.045, len: 0.17 },
  { seg: 'tripo_part_3', at: [-0.14, 0.0, 0.05], r: 0.045, len: 0.17 },
  { seg: 'tripo_part_4', at: [0.33, 0.19, -0.06], r: 0.022, len: 0.1 },
  { seg: 'tripo_part_9', at: [-0.33, 0.19, -0.06], r: 0.022, len: 0.1 },
];
const SHIP_CLAWS = ['tripo_part_6', 'tripo_part_10'];
const MECH_CANNON_PART = 'tripo_part_1';
const MECH_CANNON_BREECH = new THREE.Vector3(-0.1, 0.84, -0.15);
const MECH_CANNON_MUZZLE = new THREE.Vector3(-0.23, 0.93, 0.22);
/** how far (world units) the cannon mount is raised off the shoulder, towards the camera */
const MECH_CANNON_LIFT = 1.05 * MK;
const MECH_CORE = new THREE.Vector3(0.0, 0.7, 0.1);
/** soles of the feet (foot 0 = right foot, on the left of the screen) */
const MECH_SOLES: { bone: string; at: [number, number, number] }[] = [
  { bone: 'R_Foot', at: [-0.14, 0.02, -0.05] },
  { bone: 'L_Foot', at: [0.14, 0.02, -0.05] },
];
/** boosters on the outer edge of the shoulder plates, blowing outwards, down and back */
const MECH_BOOSTERS: { bone: string; at: [number, number, number]; dir: [number, number, number] }[] = [
  { bone: 'R_Clavicle', at: [-0.27, 0.72, -0.09], dir: [-1, -0.45, -0.35] },
  { bone: 'L_Clavicle', at: [0.27, 0.72, -0.09], dir: [1, -0.45, -0.35] },
];
/** the shins carry the feet: their jets hold the assembly up during the transformation */
const MECH_SHINS = ['tripo_part_4', 'tripo_part_5'];
/** bones the little death blasts and the fury embers come off */
const BODY_BONES = ['Spine02', 'Spine01', 'Waist', 'L_Upperarm', 'R_Upperarm', 'L_Thigh', 'R_Thigh', 'Head'];

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

export interface WitekGlbOptions {
  /** world units per engine px */
  unit: number;
  /** the engine's wing-cannon offset from the boss centre (px): the model is scaled to match it */
  turretOffsetX: number;
  /** the battleship sits this far (px) down the screen from the boss centre, keeping its tail on
   * screen; the transformation slides it back over the core before the pieces swap */
  shipShift: number;
}

interface Piece {
  name: string;
  pivot: THREE.Group;
  materials: THREE.MeshStandardMaterial[];
  fx: SurfaceFx[];
  rest: RestPose;
}

interface ProxyPiece extends Piece {
  /** bone carrying most of the part's skin, and the part relative to it in the bind pose */
  bone: THREE.Object3D | null;
  boneToPart: THREE.Matrix4;
  /** where the part was when the dying mech broke apart (group space) */
  breakPos: THREE.Vector3;
  breakQuat: THREE.Quaternion;
}

interface Wreck {
  t: number;
  vel: THREE.Vector3;
  axis: THREE.Vector3;
}

interface ShipParts {
  group: THREE.Group;
  body: THREE.Group;
  pieces: Map<string, Piece>;
  cannonAim: THREE.Group | null;
  jets: JetFlame[];
  materials: THREE.MeshStandardMaterial[];
  fx: SurfaceFx[];
}

interface MechParts {
  group: THREE.Group;
  body: THREE.Group;
  model: THREE.Object3D;
  rig: MechRig;
  /** world units per model unit */
  modelScale: number;
  /** the ankles at rest, group space (foot 0 = right foot) */
  ankleRest: [THREE.Vector3, THREE.Vector3];
  /** the chest core at rest, group space */
  coreRest: THREE.Vector3;
  proxyRoot: THREE.Group;
  proxies: Map<string, ProxyPiece>;
  cannonAim: THREE.Group | null;
  cannonRestDir: THREE.Vector3;
  cannonMuzzle: THREE.Vector3;
  cannonMat: THREE.MeshStandardMaterial | null;
  eyes: THREE.Sprite[];
  core: THREE.Sprite | null;
  footJets: JetFlame[];
  boosters: JetFlame[];
  proxyJets: JetFlame[];
  /** skinned body without the cannon, for hit flashes */
  materials: THREE.MeshStandardMaterial[];
  fx: SurfaceFx[];
  bodyBones: THREE.Object3D[];
}

/** One frame of engine state, already converted to world units where it matters. */
export interface WitekFrame {
  dt: number;
  elapsed: number;
  boss: WitekBossShip;
  x: number;
  z: number;
  playerX: number;
  playerZ: number;
  /** 0..1 through the transformation (only read while transforming) */
  transform: number;
  cannonLine: BossCannonLine | null;
  /** deck point the mech's cannon swings to (world) */
  cannonTarget: { x: number; z: number };
  leapHeight: number;
  /** march progress in footfalls (0 → steps), or -1 when not marching */
  marchSteps: number;
  /** seconds into the death throes, or null while alive */
  climax: number | null;
  coreHex: number;
  /** where the camera is (the arcs of energy turn to face it) */
  cameraPosition: THREE.Vector3;
  /**
   * 0..1: how far the mech stands up on its feet. It is posed lying in the play plane, facing the
   * camera above; seen from behind the ship it has to stand on the floor, facing the ship.
   */
  stand?: number;
  /** height of the floor it stands on */
  floorY?: number;
}

export type WitekFxKind =
  /** small bright sparks (a piece bursting off the hull, a part forming) */
  | 'spark'
  /** a part locking into the mech: sparks, a ring and a clunk */
  | 'clank'
  /** an ordinary footstep: a little dust */
  | 'step'
  /** a heavy landing after a jump on the jets: dust and a thud */
  | 'land'
  /** dust only (the engine's own stomps carry the sound and the shake) */
  | 'dust'
  /** steam venting from the hot cannon */
  | 'smoke'
  /** jets lighting up */
  | 'ignite'
  /** jets cutting out: a puff of smoke */
  | 'cutoff'
  /** the hull blowing apart round the core */
  | 'surge'
  /** a crackle of the arcs holding the pieces */
  | 'arc'
  /** the assembled mech powering up */
  | 'powerup'
  /** the finished mech hitting the deck */
  | 'stomp'
  /** a small blast on the dying mech */
  | 'burst'
  /** the dying mech flying apart */
  | 'blast'
  /** a glowing ember off the mech in its fury */
  | 'ember';

export interface WitekFx {
  kind: WitekFxKind;
  x: number;
  y: number;
  z: number;
}

export interface WitekShadow {
  x: number;
  z: number;
  w: number;
  h: number;
}

export interface WitekFrameResult {
  visible: boolean;
  shadow: WitekShadow;
  /** contact shadows under the feet (w 0 = none) */
  footShadows: [WitekShadow, WitekShadow];
  fx: WitekFx[];
  /** world position of the mech cannon's muzzle (null while it is not out) */
  muzzle: THREE.Vector3 | null;
}

function materialsOf(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function collectMaterials(root: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const out: THREE.MeshStandardMaterial[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of materialsOf(mesh)) {
      if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) out.push(m as THREE.MeshStandardMaterial);
    }
  });
  return out;
}

/**
 * Adds cracks and dissolve to every standard material under `root`, with noise cells about
 * 1/`cellsPerUnit` world units across whatever the mesh's own scale.
 */
function patchSurface(root: THREE.Object3D, cellsPerUnit: number, out: SurfaceFx[]) {
  root.updateWorldMatrix(true, true);
  const s = new THREE.Vector3();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const scale = mesh.getWorldScale(s).x;
    for (const m of materialsOf(mesh)) {
      if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        out.push(applySurfaceFx(m as THREE.MeshStandardMaterial, cellsPerUnit * scale));
      }
    }
  });
}

function markShared(root: THREE.Object3D) {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.userData.sharedGlbGeometry = true;
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });
}

function findByName(root: THREE.Object3D, name: string): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  root.traverse((o) => {
    if (!found && o.name === name) found = o;
  });
  return found;
}

/** `parent.attach(obj)` (keeping its world size) and remember the local scale that took. */
function attachKeepingSize(parent: THREE.Object3D, obj: THREE.Object3D) {
  parent.attach(obj);
  obj.userData.baseScale = obj.scale.clone();
}

/** Sets an attached object's size relative to the size it was attached with. */
function setRelScale(obj: THREE.Object3D, x: number, y = x, z = x) {
  const base = obj.userData.baseScale as THREE.Vector3 | undefined;
  if (base) obj.scale.set(base.x * x, base.y * y, base.z * z);
  else obj.scale.set(x, y, z);
}

function glowSprite(map: THREE.Texture, color: number, size: number): THREE.Sprite {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      color,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  sprite.scale.setScalar(size);
  sprite.renderOrder = 3;
  return sprite;
}

/** A jet parked at `at` (group space) blowing along `dir`, then hung on `parent`. */
function mountJet(parent: THREE.Object3D, jet: JetFlame, at: THREE.Vector3, dir: THREE.Vector3) {
  jet.root.position.copy(at);
  jet.root.quaternion.setFromUnitVectors(Z_AXIS, dir.clone().normalize());
  jet.root.updateMatrixWorld(true);
  parent.updateWorldMatrix(true, false);
  attachKeepingSize(parent, jet.root);
}

/** The bone that carries the most skin weight of a skinned part. */
function dominantBone(sm: THREE.SkinnedMesh): THREE.Object3D | null {
  const idx = sm.geometry.getAttribute('skinIndex');
  const wt = sm.geometry.getAttribute('skinWeight');
  if (!idx || !wt || !sm.skeleton) return null;
  const sums = new Map<number, number>();
  const add = (b: number, w: number) => {
    if (w > 0) sums.set(b, (sums.get(b) ?? 0) + w);
  };
  for (let i = 0; i < idx.count; i++) {
    add(idx.getX(i), wt.getX(i));
    add(idx.getY(i), wt.getY(i));
    add(idx.getZ(i), wt.getZ(i));
    add(idx.getW(i), wt.getW(i));
  }
  let best = -1;
  let bestW = -1;
  for (const [b, w] of sums) {
    if (w > bestW) {
      best = b;
      bestW = w;
    }
  }
  return best >= 0 ? (sm.skeleton.bones[best] ?? null) : null;
}

function buildShip(opts: WitekGlbOptions, glowTex: THREE.Texture): ShipParts | null {
  const craft = instantiateShmupGlb('witek_ship', SHIP_LENGTH);
  if (!craft) return null;
  const group = new THREE.Group();
  group.name = 'WitekShipGlb';
  const fit = new THREE.Group();
  const turn = new THREE.Group();
  turn.rotation.y = Math.PI; // nose (−Z) → +Z: facing the player down the screen
  turn.add(craft.root);
  fit.add(turn);
  group.add(fit);
  group.updateMatrixWorld(true);

  const meshes = new Map<string, THREE.Mesh>();
  craft.root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.name.startsWith('tripo_part_')) meshes.set(o.name, o as THREE.Mesh);
  });
  const centreOf = (m: THREE.Object3D) => new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());

  // Fit the model so its wing cannons sit exactly on the engine's turret offsets.
  const tl = meshes.get(WITEK_SHIP_TURRETS.left);
  const tr = meshes.get(WITEK_SHIP_TURRETS.right);
  if (tl && tr) {
    const span = Math.abs(centreOf(tl).x - centreOf(tr).x);
    if (span > 1e-3) fit.scale.setScalar((2 * opts.turretOffsetX * opts.unit) / span);
  }
  group.updateMatrixWorld(true);

  const modelSpace = findByName(craft.root, 'ParentNode') ?? meshes.get('tripo_part_0')?.parent ?? craft.root;
  const toGroup = (p: THREE.Vector3) => modelSpace.localToWorld(p.clone());
  const dirToGroup = (d: THREE.Vector3) => d.clone().transformDirection(modelSpace.matrixWorld);

  const body = new THREE.Group();
  group.add(body);
  const pieces = new Map<string, Piece>();
  for (const [name, mesh] of meshes) {
    const pivot = new THREE.Group();
    pivot.name = `seg_${name}`;
    pivot.position.copy(centreOf(mesh));
    body.add(pivot);
    pivot.updateMatrixWorld(true);
    pivot.attach(mesh);
    pieces.set(name, {
      name,
      pivot,
      materials: collectMaterials(mesh),
      fx: [],
      rest: { position: pivot.position.clone(), quaternion: pivot.quaternion.clone() },
    });
  }
  const hullLength = new THREE.Box3().setFromObject(body).getSize(new THREE.Vector3()).z;

  // The cannon swings about its breech: an aim pivot between the segment pivot and the mesh.
  let cannonAim: THREE.Group | null = null;
  const cannon = pieces.get('tripo_part_1');
  if (cannon) {
    const breech = toGroup(SHIP_CANNON_BREECH);
    cannonAim = new THREE.Group();
    cannonAim.position.copy(cannon.pivot.worldToLocal(breech.clone()));
    const mesh = cannon.pivot.children[0];
    cannon.pivot.add(cannonAim);
    cannonAim.updateMatrixWorld(true);
    cannonAim.attach(mesh);
  }

  // Engine flames on the two main engines and the small wing nozzles, streaming up the screen.
  const jets: JetFlame[] = [];
  const rearward = dirToGroup(new THREE.Vector3(0, -1, 0));
  const k = fit.scale.x * (SHIP_LENGTH / 0.8);
  SHIP_NOZZLES.forEach((n, i) => {
    const piece = pieces.get(n.seg);
    if (!piece) return;
    const jet = new JetFlame(n.r * k * 1.3, n.len * k * 2.6, JET_ORANGE, glowTex, 1.3 + i * 2.1);
    mountJet(piece.pivot, jet, toGroup(new THREE.Vector3(...n.at)), rearward);
    jets.push(jet);
  });

  // drop the emptied loader hierarchy
  group.remove(fit);
  markShared(body);
  // cracks and dissolve: about a dozen noise cells along the hull
  const fx: SurfaceFx[] = [];
  const cells = 12 / Math.max(1, hullLength);
  for (const p of pieces.values()) {
    patchSurface(p.pivot, cells, p.fx);
    fx.push(...p.fx);
  }
  return { group, body, pieces, cannonAim, jets, materials: collectMaterials(body), fx };
}

function buildMech(glowTex: THREE.Texture): MechParts | null {
  const inst = instantiateCustomGlb('witek_mech', null, MECH_HEIGHT);
  if (!inst) return null;

  const group = new THREE.Group();
  group.name = 'WitekMechGlb';
  const body = new THREE.Group();
  const orient = new THREE.Group();
  orient.rotation.x = -Math.PI / 2; // up → up the screen (−Z), front → the camera (+Y)
  orient.position.z = MECH_HEIGHT / 2;
  orient.add(inst.root);
  body.add(orient);
  group.add(body);
  group.updateMatrixWorld(true);

  const model = inst.model;
  const rig = createMechRig(model);
  const modelScale = model.getWorldScale(new THREE.Vector3()).x;
  const toGroup = (p: THREE.Vector3) => model.localToWorld(p.clone());
  const dirToGroup = (d: THREE.Vector3) => d.clone().transformDirection(model.matrixWorld);

  const skinned = new Map<string, THREE.SkinnedMesh>();
  model.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh && o.name.startsWith('tripo_part_')) {
      skinned.set(o.name, o as THREE.SkinnedMesh);
    }
  });

  const ankleRest = MECH_SOLES.map((s, i) => {
    const bone = rig.bones.get(s.bone)?.bone;
    if (bone) return bone.getWorldPosition(new THREE.Vector3());
    return new THREE.Vector3((i === 0 ? -0.14 : 0.14) * modelScale, -0.5, MECH_HEIGHT / 2 - 0.07 * modelScale);
  }) as [THREE.Vector3, THREE.Vector3];

  // Loose rigid copies of every part in the bind pose, for the transformation and the break-up.
  // (Materials are cloned here, before the surface patch below: a clone would not keep it.)
  const proxyRoot = new THREE.Group();
  proxyRoot.visible = false;
  group.add(proxyRoot);
  const proxies = new Map<string, ProxyPiece>();
  const inv = new THREE.Matrix4();
  for (const [name, sm] of skinned) {
    sm.updateMatrixWorld(true);
    sm.computeBoundingBox();
    const centre = sm.boundingBox!.getCenter(new THREE.Vector3()).applyMatrix4(sm.matrixWorld);
    const pivot = new THREE.Group();
    pivot.position.copy(centre);
    proxyRoot.add(pivot);
    pivot.updateMatrixWorld(true);
    const mat = (sm.material as THREE.MeshStandardMaterial).clone();
    const mesh = new THREE.Mesh(sm.geometry, mat);
    inv.copy(pivot.matrixWorld).invert().multiply(sm.matrixWorld);
    inv.decompose(mesh.position, mesh.quaternion, mesh.scale);
    pivot.add(mesh);
    const bone = dominantBone(sm);
    const boneToPart = new THREE.Matrix4();
    if (bone) {
      bone.updateWorldMatrix(true, false);
      boneToPart.copy(bone.matrixWorld).invert().multiply(pivot.matrixWorld);
    }
    proxies.set(name, {
      name,
      pivot,
      materials: [mat],
      fx: [],
      rest: { position: pivot.position.clone(), quaternion: pivot.quaternion.clone() },
      bone,
      boneToPart,
      breakPos: pivot.position.clone(),
      breakQuat: pivot.quaternion.clone(),
    });
  }

  // The shoulder cannon as a rigid piece on an aim pivot riding the upper spine, with its own
  // material so it can glow with the charge and the heat.
  let cannonAim: THREE.Group | null = null;
  let cannonMat: THREE.MeshStandardMaterial | null = null;
  const cannonRestDir = new THREE.Vector3(0, 0, 1);
  const cannonMuzzle = new THREE.Vector3();
  const spine = rig.bones.get('Spine02')?.bone;
  const cannonPart = skinned.get(MECH_CANNON_PART);
  if (spine && cannonPart) {
    const breech = toGroup(MECH_CANNON_BREECH);
    cannonAim = new THREE.Group();
    cannonAim.name = 'witekMechCannonAim';
    spine.add(cannonAim);
    cannonAim.position.copy(spine.worldToLocal(breech.clone()));
    cannonAim.updateMatrixWorld(true);
    cannonMat = (cannonPart.material as THREE.MeshStandardMaterial).clone();
    const mesh = new THREE.Mesh(cannonPart.geometry, cannonMat);
    inv.copy(cannonAim.matrixWorld).invert().multiply(cannonPart.matrixWorld);
    inv.decompose(mesh.position, mesh.quaternion, mesh.scale);
    cannonAim.add(mesh);
    cannonPart.visible = false;
    const dirWorld = toGroup(MECH_CANNON_MUZZLE).sub(breech).normalize();
    const spineQ = spine.getWorldQuaternion(new THREE.Quaternion()).invert();
    cannonRestDir.copy(dirWorld).applyQuaternion(spineQ).normalize();
    cannonMuzzle.copy(cannonAim.worldToLocal(toGroup(MECH_CANNON_MUZZLE)));
    // Seen from above, the mount sits in front of the shoulder: raise it towards the camera so the
    // barrel swings over the chest instead of through it when it turns on the player.
    const lifted = breech.clone().addScaledVector(dirToGroup(new THREE.Vector3(0, 0, 1)).normalize(), MECH_CANNON_LIFT);
    cannonAim.position.copy(spine.worldToLocal(lifted));
    cannonAim.userData.rest = cannonAim.position.clone();
  }

  // Glowing eyes (on the head) and chest core (on the upper spine).
  const eyes: THREE.Sprite[] = [];
  const head = rig.bones.get('Head')?.bone;
  const forward = dirToGroup(new THREE.Vector3(0, 0, 1)).normalize();
  for (const eyeName of ['L_Eye', 'R_Eye']) {
    const eyeBone = findByName(model, eyeName);
    if (!eyeBone || !head) continue;
    const at = eyeBone.getWorldPosition(new THREE.Vector3()).addScaledVector(forward, 0.05 * modelScale);
    const sprite = glowSprite(glowTex, 0xfef08a, 0.34 * MK);
    sprite.position.copy(at);
    sprite.updateMatrixWorld(true);
    attachKeepingSize(head, sprite);
    eyes.push(sprite);
  }
  const coreRest = toGroup(MECH_CORE);
  let core: THREE.Sprite | null = null;
  if (spine) {
    core = glowSprite(glowTex, 0xe879f9, 0.9 * MK);
    core.position.copy(coreRest);
    core.updateMatrixWorld(true);
    attachKeepingSize(spine, core);
  }

  // Jets: in the soles (down the figure) and on the shoulder plates; lit only for the fast moves.
  const down = dirToGroup(new THREE.Vector3(0, -1, 0));
  const footJets: JetFlame[] = [];
  MECH_SOLES.forEach((sole, i) => {
    const foot = rig.bones.get(sole.bone)?.bone;
    if (!foot) return;
    const jet = new JetFlame(0.32, 2.7, JET_ORANGE, glowTex, 0.7 + i * 3.1);
    mountJet(foot, jet, toGroup(new THREE.Vector3(...sole.at)), down);
    footJets.push(jet);
  });
  const boosters: JetFlame[] = [];
  MECH_BOOSTERS.forEach((bst, i) => {
    const bone = rig.bones.get(bst.bone)?.bone;
    if (!bone) return;
    const jet = new JetFlame(0.24, 1.9, JET_ORANGE, glowTex, 2.3 + i * 1.9);
    mountJet(bone, jet, toGroup(new THREE.Vector3(...bst.at)), dirToGroup(new THREE.Vector3(...bst.dir)));
    boosters.push(jet);
  });
  const proxyJets: JetFlame[] = [];
  MECH_SHINS.forEach((name, i) => {
    const p = proxies.get(name);
    if (!p) return;
    const sole = MECH_SOLES[p.rest.position.x < 0 ? 0 : 1];
    const jet = new JetFlame(0.32, 2.7, JET_ORANGE, glowTex, 5.1 + i * 2.3);
    mountJet(p.pivot, jet, toGroup(new THREE.Vector3(...sole.at)), down);
    proxyJets.push(jet);
  });

  const bodyBones = BODY_BONES.map((n) => rig.bones.get(n)?.bone).filter((b): b is THREE.Object3D => !!b);

  resetMechRig(rig);
  markShared(group);
  // cracks and dissolve: about a dozen noise cells up the mech
  const cells = 12 / MECH_HEIGHT;
  const fx: SurfaceFx[] = [];
  patchSurface(body, cells, fx);
  for (const p of proxies.values()) patchSurface(p.pivot, cells, p.fx);
  return {
    group,
    body,
    model,
    rig,
    modelScale,
    ankleRest,
    coreRest,
    proxyRoot,
    proxies,
    cannonAim,
    cannonRestDir,
    cannonMuzzle,
    cannonMat,
    eyes,
    core,
    footJets,
    boosters,
    proxyJets,
    materials: collectMaterials(body).filter((m) => m !== cannonMat),
    fx,
    bodyBones,
  };
}

const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpM = new THREE.Matrix4();
const tmpS = new THREE.Vector3();

/** Moves `cur` towards `target`: quickly up, slower down (jet throttles). */
function throttleTo(cur: number, target: number, dt: number): number {
  const rate = target > cur ? 20 : 8;
  return cur + (target - cur) * (1 - Math.exp(-rate * dt));
}

/** WITEK-OMEGA from its GLB models; null from `build` until both files have loaded. */
export class WitekBossGlb {
  readonly root = new THREE.Group();
  /** the standing pose, applied to the finished frame (everything is worked out lying down) */
  private readonly standM = new THREE.Matrix4();
  private standing = false;
  private readonly flatAim = new THREE.Quaternion();
  private readonly standAim = new THREE.Quaternion();
  private readonly ship: ShipParts;
  private readonly mech: MechParts;
  private readonly plans: (SegmentPlan & { shipName: string; mechName: string })[];
  private readonly glowTex: THREE.Texture;
  private readonly unit: number;
  private readonly shipShift: number;
  private readonly state: SegmentState = {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    shipScale: 1,
    mechScale: 0,
    shipDissolve: 0,
    mechDissolve: 1,
    flash: 0,
    tether: 0,
    locked: false,
  };
  // the transformation's energy core and the arcs tying the loose pieces to it
  private readonly arcs = new ArcBolts(11, 10, 0xe9c6ff);
  private readonly coreGroup = new THREE.Group();
  private readonly coreGlow: THREE.Sprite;
  private readonly coreHot: THREE.Sprite;
  private readonly coreRings: THREE.Mesh[] = [];
  private readonly coreLocal = new THREE.Vector3();
  private prevTransform = -1;
  private arcTimer = 0;
  private wrecks = new Map<string, Wreck>();
  private cannonYaw = 0;
  private broken = false;

  // --- the mech's body ---
  private readonly gait: MechGait;
  private readonly cfg: GaitConfig;
  private readonly cfgFury: GaitConfig;
  private gaitReady = false;
  private readonly footfalls: Footfall[] = [];
  /** vertical bob of the hips over the feet and their sideways shift (model units) */
  private readonly bob = new Spring(170, 15);
  private readonly sway = new Spring(55, 11);
  private hipDrop = 0;
  private airBlend = 0;
  private lean = 0;
  private pose: MechPose = neutralMechPose();
  private target: MechPose = neutralMechPose();
  private readonly scaledPose: MechPose = neutralMechPose();
  private prevDash: WitekBossShip['dashState'] = 'none';
  private prevManeuver: WitekBossShip['maneuver'] = 'none';
  private recoil = 0;
  private flinch = 0;
  private flinchSide = 1;
  private prevHitFlash = 0;
  private prevCannon: WitekBossShip['cannonState'] = 'idle';
  private heat = 0;
  private steam = 0;
  private steamTimer = 0;
  private emberTimer = 0;
  private burstTimer = 0;
  // jet throttles: feet, right booster (screen left), left booster (screen right)
  private jetFeet = 0;
  private jetR = 0;
  private jetL = 0;
  private prevFeetTarget = 0;
  private feetLit = false;
  private boosterLit = [false, false];
  private result: WitekFrameResult = {
    visible: false,
    shadow: { x: 0, z: 0, w: 0, h: 0 },
    footShadows: [
      { x: 0, z: 0, w: 0, h: 0 },
      { x: 0, z: 0, w: 0, h: 0 },
    ],
    fx: [],
    muzzle: null,
  };

  static build(opts: WitekGlbOptions): WitekBossGlb | null {
    if (!hasCustomGlbSlot('witek_ship') || !hasCustomGlbSlot('witek_mech')) return null;
    const glowTex = createGlowTexture();
    const ship = buildShip(opts, glowTex);
    const mech = ship ? buildMech(glowTex) : null;
    if (!ship || !mech) {
      glowTex.dispose();
      return null;
    }
    return new WitekBossGlb(ship, mech, glowTex, opts);
  }

  private constructor(ship: ShipParts, mech: MechParts, glowTex: THREE.Texture, opts: WitekGlbOptions) {
    this.unit = opts.unit;
    this.shipShift = opts.shipShift * opts.unit;
    this.ship = ship;
    this.mech = mech;
    this.glowTex = glowTex;
    this.root.name = 'WitekBossGlb';
    this.root.matrixAutoUpdate = false;
    this.root.add(ship.group, mech.group);
    ship.group.visible = false;
    mech.group.visible = false;
    const shipRest = new Map<string, RestPose>();
    for (const [n, p] of ship.pieces) shipRest.set(n, p.rest);
    const mechRest = new Map<string, RestPose>();
    for (const [n, p] of mech.proxies) mechRest.set(n, p.rest);
    this.plans = buildSegmentPlans(shipRest, mechRest);

    // footwork in world units, from where the ankles rest
    const stance = (Math.abs(mech.ankleRest[0].x) + Math.abs(mech.ankleRest[1].x)) / 2 || 0.9;
    this.cfg = { stance, trigger: stance * 0.5, stepTime: 0.3, lead: 0.14, stride: stance * 0.95 };
    this.cfgFury = { stance, trigger: stance * 0.45, stepTime: 0.24, lead: 0.12, stride: stance * 0.9 };
    this.gait = new MechGait(0, this.cfg);

    // energy core: a white-hot heart in a coloured glow, two rings turning round it
    this.coreGlow = glowSprite(glowTex, 0xe879f9, 3);
    this.coreHot = glowSprite(glowTex, 0xffffff, 1.2);
    this.coreGlow.renderOrder = 4;
    this.coreHot.renderOrder = 5;
    this.coreGroup.add(this.coreGlow, this.coreHot);
    const ringGeo = new THREE.TorusGeometry(1, 0.035, 6, 56);
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: i === 0 ? 0xf0abfc : 0xffe4fb,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        })
      );
      ring.renderOrder = 4;
      this.coreRings.push(ring);
      this.coreGroup.add(ring);
    }
    this.coreGroup.visible = false;
    this.arcs.mesh.visible = false;
    this.root.add(this.coreGroup, this.arcs.mesh);
  }

  get shipGroup(): THREE.Group {
    return this.ship.group;
  }

  get mechGroup(): THREE.Group {
    return this.mech.group;
  }

  update(f: WitekFrame): WitekFrameResult {
    this.layDown();
    const r = this.posed(f);
    const k = f.stand ?? 0;
    if (k > 1e-3 && this.mech.group.visible) this.standUp(f, r, k);
    return r;
  }

  private layDown() {
    if (!this.standing) return;
    this.standing = false;
    this.root.matrix.identity();
    this.root.updateMatrixWorld(true);
    this.mech.cannonAim?.quaternion.copy(this.flatAim);
  }

  /** Turns the finished, lying frame up about the soles of the feet, with its sparks and shadows. */
  private standUp(f: WitekFrame, r: WitekFrameResult, k: number) {
    const { mech } = this;
    const at = mech.group.position;
    const px = at.x;
    const py = at.y;
    const pz = at.z + MECH_HEIGHT / 2;
    const back = STAND_BACK * k;
    this.standM
      .makeTranslation(px, py + ((f.floorY ?? PLAY_Y) - PLAY_Y) * k, pz - back)
      .multiply(tmpM.makeRotationX(k * STAND_ANGLE))
      .multiply(tmpM.makeTranslation(-px, -py, -pz));
    if (!this.standing) this.standing = true;
    this.root.matrix.copy(this.standM);
    this.root.updateMatrixWorld(true);
    for (const p of r.fx) {
      tmpV.set(p.x, p.y, p.z).applyMatrix4(this.standM);
      p.x = tmpV.x;
      p.y = tmpV.y;
      p.z = tmpV.z;
    }
    r.shadow.z += (pz - back - r.shadow.z) * k;
    r.shadow.h *= 1 - 0.55 * k;
    for (const s of r.footShadows) s.z -= back;
    const aim = mech.cannonAim;
    if (!aim) return;
    // the barrel, swung down the screen for the view from above, now points out at its target
    this.flatAim.copy(aim.quaternion);
    if (r.muzzle) {
      aim.getWorldPosition(tmpV);
      tmpV2.set(f.cannonTarget.x - tmpV.x, 0, f.cannonTarget.z - tmpV.z);
      if (tmpV2.z < 0.5) tmpV2.z = 0.5;
      tmpV2.normalize();
      tmpV2.y = -0.22;
      tmpV2.normalize();
      aim.parent!.getWorldQuaternion(tmpQ).invert();
      tmpV2.applyQuaternion(tmpQ);
      tmpQ.setFromUnitVectors(mech.cannonRestDir, tmpV2);
      this.standAim.slerp(tmpQ, 1 - Math.exp(-(f.cannonLine ? 14 : 4) * f.dt));
      aim.quaternion.slerp(this.standAim, k);
      aim.updateMatrixWorld(true);
      r.muzzle.copy(mech.cannonMuzzle);
      aim.localToWorld(r.muzzle);
    }
  }

  /** Where a point of the lying mech (world, as the engine sees it) is once it stands. */
  standPoint(p: THREE.Vector3): THREE.Vector3 {
    return this.standing ? p.applyMatrix4(this.standM) : p;
  }

  private posed(f: WitekFrame): WitekFrameResult {
    const r = this.result;
    r.fx.length = 0;
    r.muzzle = null;
    r.visible = true;
    r.footShadows[0].w = 0;
    r.footShadows[1].w = 0;
    this.coreGroup.visible = false;
    this.arcs.mesh.visible = false;
    const b = f.boss;
    if (f.climax !== null) {
      this.updateDeath(f);
    } else if (b.form === 'ship') {
      this.prevTransform = -1;
      this.broken = false;
      this.gaitReady = false;
      this.updateShip(f);
    } else if (b.form === 'transforming') {
      this.broken = false;
      this.updateTransform(f);
    } else {
      this.prevTransform = -1;
      this.broken = false;
      this.updateMech(f, null);
    }
    return r;
  }

  hide() {
    this.ship.group.visible = false;
    this.mech.group.visible = false;
    this.coreGroup.visible = false;
    this.arcs.mesh.visible = false;
    this.result.visible = false;
  }

  dispose() {
    this.root.traverse((o) => {
      if ((o as THREE.Sprite).isSprite) (o as THREE.Sprite).material.dispose();
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        for (const m of materialsOf(mesh)) m.dispose();
        if (!mesh.userData.sharedGlbGeometry) mesh.geometry.dispose();
      }
    });
    this.glowTex.dispose();
  }

  private pushFx(kind: WitekFxKind, x: number, y: number, z: number) {
    this.result.fx.push({ kind, x, y, z });
  }

  private pushFxAt(kind: WitekFxKind, obj: THREE.Object3D) {
    obj.updateWorldMatrix(true, false);
    obj.getWorldPosition(tmpV);
    this.pushFx(kind, tmpV.x, tmpV.y, tmpV.z);
  }

  // --- Phase 1: the battleship ---

  private restoreShipPieces(skip?: Set<string>) {
    for (const [name, p] of this.ship.pieces) {
      if (skip?.has(name)) continue;
      p.pivot.position.copy(p.rest.position);
      p.pivot.quaternion.copy(p.rest.quaternion);
      p.pivot.scale.setScalar(1);
      p.pivot.visible = true;
    }
  }

  private updateShip(f: WitekFrame) {
    const { ship } = this;
    const b = f.boss;
    const e = f.elapsed;
    ship.group.visible = true;
    this.mech.group.visible = false;
    ship.group.position.set(f.x, PLAY_Y, f.z + this.shipShift);
    const roll = THREE.MathUtils.clamp(-b.vx * 0.0014, -0.3, 0.3);
    const pitch = 0.16 + THREE.MathUtils.clamp(b.vy * 0.0012, -0.15, 0.22);
    const k = 1 - Math.exp(-10 * f.dt);
    ship.body.rotation.z += (roll - ship.body.rotation.z) * k;
    ship.body.rotation.x += (pitch - ship.body.rotation.x) * k;

    const turrets = new Set<string>([WITEK_SHIP_TURRETS.left, WITEK_SHIP_TURRETS.right]);
    this.restoreShipPieces(turrets);

    // Wing cannons track the player; shot-off ones tumble away burning.
    this.updateTurret(f, WITEK_SHIP_TURRETS.left, b.leftTurret.destroyed, b.leftTurret.hitFlash > 0);
    this.updateTurret(f, WITEK_SHIP_TURRETS.right, b.rightTurret.destroyed, b.rightTurret.hitFlash > 0);

    // The back cannon only follows the player in this phase (it fires once the mech carries it).
    if (ship.cannonAim) {
      ship.cannonAim.getWorldPosition(tmpV);
      const yaw = THREE.MathUtils.clamp(Math.atan2(f.playerX - tmpV.x, f.playerZ - tmpV.z), -0.9, 0.9);
      this.cannonYaw += (yaw - this.cannonYaw) * (1 - Math.exp(-5 * f.dt));
      ship.cannonAim.rotation.set(0, this.cannonYaw, 0);
    }

    // Claws breathe open and shut.
    const open = 0.06 + Math.sin(e * 2.2) * 0.05;
    for (const name of SHIP_CLAWS) {
      const p = ship.pieces.get(name);
      if (!p) continue;
      p.pivot.rotation.y = p.rest.position.x < 0 ? -open : open;
    }

    // engines roar harder when the ship surges sideways
    const surge = Math.min(1, Math.abs(b.vx) / 160);
    for (const jet of ship.jets) {
      jet.throttle = 0.8 + 0.3 * surge + 0.05 * Math.sin(e * 9);
      jet.update(e);
    }

    // The hull cracks open, glowing, as the damage nears the change of form.
    const damage = THREE.MathUtils.clamp((b.maxHp - b.hp) / (b.maxHp * (1 - BOSS_PHASE2_FRACTION)), 0, 1);
    const crack = 0.5 * smoothstep(0.55, 1, damage);
    for (const fx of ship.fx) {
      fx.uDissolve.value = 0;
      fx.uCrack.value = crack;
      fx.uCrackColor.value.setHex(0xff5a1f);
      fx.uFxTime.value = e % 100;
    }

    const hitPulse = b.hitFlash > 0 ? Math.max(0, Math.sin(e * 44)) : 0;
    if (hitPulse > 0) setCraftEmissive(ship.materials, 0xffa860, 0.3 * hitPulse);
    else setCraftEmissive(ship.materials, f.coreHex, 0.03);
    this.result.shadow = { x: f.x, z: f.z + this.shipShift, w: 9.2, h: 7.0 };
  }

  private updateTurret(f: WitekFrame, name: string, destroyed: boolean, flash: boolean) {
    const p = this.ship.pieces.get(name);
    if (!p) return;
    if (!destroyed) {
      this.wrecks.delete(name);
      p.pivot.position.copy(p.rest.position);
      p.pivot.scale.setScalar(1);
      p.pivot.visible = true;
      p.pivot.getWorldPosition(tmpV);
      const yaw = THREE.MathUtils.clamp(Math.atan2(f.playerX - tmpV.x, f.playerZ - tmpV.z), -0.65, 0.65);
      p.pivot.quaternion.setFromAxisAngle(Y_AXIS, yaw);
      for (const m of p.materials) {
        m.emissive.setHex(flash ? 0xffffff : 0x000000);
        m.emissiveIntensity = flash ? 0.7 : 0;
      }
      return;
    }
    this.updateWreck(f.dt, p);
  }

  /** A shot-off piece: flung outward and down the screen, tumbling, burning away. */
  private updateWreck(dt: number, p: Piece) {
    let w = this.wrecks.get(p.name);
    if (!w) {
      const side = Math.sign(p.rest.position.x) || 1;
      w = {
        t: 0,
        vel: new THREE.Vector3(side * 2.6, 2.2, 1.6),
        axis: new THREE.Vector3(0.4, 0.3 * side, 1).normalize(),
      };
      this.wrecks.set(p.name, w);
    }
    w.t += dt;
    const t = w.t;
    p.pivot.position
      .copy(p.rest.position)
      .addScaledVector(w.vel, t)
      .add(tmpV.set(0, -4.5 * t * t, 0));
    p.pivot.quaternion.setFromAxisAngle(w.axis, t * 7).multiply(p.rest.quaternion);
    const burn = smoothstep(0.35, 1.3, t);
    p.pivot.scale.setScalar(1);
    p.pivot.visible = burn < 0.999;
    for (const fx of p.fx) {
      fx.uDissolve.value = burn;
      fx.uEdgeColor.value.setHex(0xff7a2a);
      fx.uCrack.value = Math.max(0, 0.9 - t);
      fx.uCrackColor.value.setHex(0xff5a1f);
    }
    for (const m of p.materials) {
      m.emissive.setHex(0xff5a1f);
      m.emissiveIntensity = Math.max(0, 1.2 - t);
    }
  }

  // --- Phase 1 → 2: the transformation ---

  private updateTransform(f: WitekFrame) {
    const { ship, mech } = this;
    const S = TRANSFORM_STAGES;
    const t = f.transform;
    const prev = this.prevTransform < 0 ? 0 : this.prevTransform;
    this.prevTransform = t;
    const crossed = (at: number) => prev < at && t >= at;
    const e = f.elapsed;
    const lift = transformAirLift(t) * HANG_HEIGHT;

    ship.group.visible = t < HANDOFF;
    ship.group.position.set(f.x, PLAY_Y + lift, f.z + this.shipShift * (1 - smoothstep(0.04, 0.3, t)));
    // level out so the pieces start from the hull as modelled
    const level = Math.exp(-8 * f.dt);
    ship.body.rotation.x *= level;
    ship.body.rotation.z *= level;
    if (ship.cannonAim) ship.cannonAim.rotation.set(0, 0, 0);
    // the engines choke as the hull overloads
    for (const jet of ship.jets) {
      jet.throttle = t < 0.1 ? (1 - t / 0.1) * (0.7 + 0.3 * Math.sin(e * 47)) : 0;
      jet.update(e);
    }

    mech.group.visible = true;
    mech.group.position.set(f.x, PLAY_Y + lift, f.z);
    mech.proxyRoot.visible = t < HANDOFF;
    mech.body.visible = t >= HANDOFF;

    // --- the energy core: up out of the hull to the middle of the circle, down into the chest ---
    const core = transformCore(t);
    const rise = smoothstep(0.03, S.burst, t);
    const sink = smoothstep(S.morph + 0.08, S.assemble, t);
    this.coreLocal.set(0, 0.4 + (TRANSFORM_RING_HEIGHT - 0.4) * rise, 0).lerp(mech.coreRest, sink);
    const coreW = tmpA.copy(this.coreLocal).add(mech.group.position);
    const coreVisible = core > 0.01 && t < HANDOFF + 0.02;
    this.coreGroup.visible = coreVisible;
    if (coreVisible) {
      this.coreGroup.position.copy(coreW);
      const flick = 0.92 + 0.08 * Math.sin(e * 63);
      const shrink = 1 - 0.65 * sink;
      this.coreGlow.material.color.setHex(f.coreHex === 0xf97316 ? 0xe879f9 : f.coreHex);
      this.coreGlow.scale.setScalar((2.2 + 3.4 * core) * shrink * flick);
      this.coreGlow.material.opacity = Math.min(1, core * 1.1);
      this.coreHot.scale.setScalar((0.8 + 1.6 * core) * shrink * flick);
      this.coreHot.material.opacity = Math.min(1, core * 1.3);
      this.coreRings.forEach((ring, i) => {
        const s = (1.1 + 0.9 * core + 0.25 * i) * shrink;
        ring.scale.setScalar(s);
        ring.rotation.set(1.1 + i * 0.7 + Math.sin(e * 0.7 + i) * 0.3, e * (1.6 + i * 0.9) * (i ? -1 : 1), 0.4 * i);
        (ring.material as THREE.MeshBasicMaterial).opacity = Math.min(1, core * 0.9) * (0.7 + 0.3 * Math.sin(e * 20 + i * 2));
      });
    }

    // --- the pieces ---
    const crack = transformCrack(t);
    const compress = transformCompress(t);
    let maxTether = 0;
    let tethered: THREE.Object3D | null = null;
    this.arcs.mesh.visible = true;
    for (let i = 0; i < this.plans.length; i++) {
      const plan = this.plans[i];
      const st = segmentState(plan, t, this.state);
      const sp = ship.pieces.get(plan.shipName)!;
      const mp = mech.proxies.get(plan.mechName)!;
      sp.pivot.position.copy(st.position);
      sp.pivot.quaternion.copy(st.quaternion);
      sp.pivot.scale.setScalar(Math.max(0.001, st.shipScale));
      sp.pivot.visible = st.shipDissolve < 0.999 && st.shipScale > 0.001;
      mp.pivot.position.copy(st.position);
      mp.pivot.quaternion.copy(st.quaternion);
      mp.pivot.scale.setScalar(Math.max(0.001, st.mechScale));
      mp.pivot.visible = st.mechDissolve < 0.999 && st.mechScale > 0.001;

      // the hull: cracks of light, white-hot as it squeezes, eaten away along glowing edges
      const start = burstStart(plan.index);
      const overload = t < start ? compress : 0;
      for (const fx of sp.fx) {
        fx.uCrack.value = crack * (1 - st.shipDissolve);
        fx.uCrackColor.value.setHex(0xffa8f0);
        fx.uDissolve.value = st.shipDissolve;
        fx.uEdgeColor.value.setHex(0xffe0fb);
        fx.uFxTime.value = e % 100;
      }
      for (const m of sp.materials) {
        m.emissive.setHex(0xffd6f6);
        m.emissiveIntensity = overload * (0.35 + 0.15 * Math.sin(e * 70 + i)) + 0.06 * crack * Math.max(0, Math.sin(t * 90 + i));
      }
      // the mech part: forming out of the core's light, veined with it while it is held, a white
      // flash when it locks home
      for (const fx of mp.fx) {
        fx.uDissolve.value = st.mechDissolve;
        fx.uEdgeColor.value.setHex(0xf0abfc);
        fx.uCrack.value = 0.5 * st.tether;
        fx.uCrackColor.value.setHex(0xf5d0fe);
        fx.uFxTime.value = e % 100;
      }
      for (const m of mp.materials) {
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = st.flash * 1.6;
      }

      // the arc holding the piece to the core
      const held = st.shipDissolve < 0.5 ? sp.pivot : mp.pivot;
      if (st.tether > 0.01) {
        held.updateWorldMatrix(true, false);
        held.getWorldPosition(tmpB);
        const seed = Math.floor(e * 15) + i * 13;
        const dist = tmpB.distanceTo(coreW);
        const k = st.tether * (0.55 + 0.45 * hash(seed * 0.71));
        this.arcs.setBolt(i, coreW, tmpB, k, 0.07 + 0.05 * st.tether, 0.12 + 0.09 * dist, seed, f.cameraPosition);
        if (st.tether > maxTether) {
          maxTether = st.tether;
          tethered = held;
        }
      } else {
        this.arcs.setBolt(i, coreW, coreW, 0, 0, 0, 0, f.cameraPosition);
      }

      if (crossed(start)) this.pushFxAt('spark', sp.pivot);
      if (crossed(swapTime(plan.index, plan.count))) this.pushFxAt('spark', mp.pivot);
      const lock = lockTime(plan.rank, plan.rankCount);
      if (crossed(lock)) {
        this.pushFxAt('clank', mp.pivot);
        if (MECH_SHINS.includes(plan.mechName)) this.pushFxAt('ignite', mp.pivot);
        if (plan.mechName === MECH_CANNON_PART) this.pushFx('powerup', coreW.x, coreW.y, coreW.z);
      }
    }
    for (let i = this.plans.length; i < this.arcs.count; i++) {
      this.arcs.setBolt(i, coreW, coreW, 0, 0, 0, 0, f.cameraPosition);
    }
    this.arcs.commit();
    if (!(t < HANDOFF)) this.arcs.mesh.visible = false;

    // the overload starts crackling; the hull blows apart round the core
    if (crossed(0.02)) this.pushFx('arc', coreW.x, coreW.y, coreW.z);
    if (crossed(S.compress)) this.pushFx('surge', coreW.x, coreW.y, coreW.z);
    this.arcTimer -= f.dt;
    if (maxTether > 0.3 && tethered && this.arcTimer <= 0) {
      this.arcTimer = 0.28 + hash(e) * 0.12;
      this.pushFxAt('arc', tethered);
    }

    // the shot-off wing cannons keep tumbling away
    for (const name of [WITEK_SHIP_TURRETS.left, WITEK_SHIP_TURRETS.right]) {
      const p = ship.pieces.get(name);
      if (p) this.updateWreck(f.dt, p);
    }

    // the shins' jets hold the assembly up until the drop
    const shinsLocked = this.plans.some((p) => MECH_SHINS.includes(p.mechName) && t >= lockTime(p.rank, p.rankCount));
    const feetTarget = shinsLocked && t < S.drop ? 0.9 : 0;
    if (t < HANDOFF) {
      this.jetFeet = throttleTo(this.jetFeet, feetTarget, f.dt);
      for (const jet of mech.proxyJets) {
        jet.throttle = this.jetFeet * (0.92 + 0.08 * Math.sin(e * 31));
        jet.update(e);
      }
    }
    if (crossed(S.drop)) {
      for (const p of mech.ankleRest) this.pushFx('cutoff', f.x + p.x, PLAY_Y, f.z + p.z);
    }
    if (crossed(S.land)) {
      this.pushFx('stomp', f.x, PLAY_Y, f.z + mech.ankleRest[0].z);
      this.bob.kick(-1.0);
    }

    if (t >= HANDOFF) {
      this.updateMech(f, { t, lift });
    } else {
      // keep the hidden mech in its bind pose so the hand-over is seamless
      resetMechRig(mech.rig);
      mech.body.position.set(0, 0, 0);
      mech.body.rotation.set(0, 0, 0);
      mech.body.scale.setScalar(1);
      if (mech.cannonAim) {
        mech.cannonAim.quaternion.identity();
        mech.cannonAim.position.copy(mech.cannonAim.userData.rest as THREE.Vector3);
      }
      this.pose = neutralMechPose();
      this.gaitReady = false;
      this.prevFeetTarget = feetTarget;
      this.feetLit = this.jetFeet > 0.08;
    }
    // the hull's shadow breaks up with it; the mech's grows back in as it assembles
    const apart = smoothstep(0.08, 0.3, t) * (1 - smoothstep(0.6, 0.92, t));
    const s = smoothstep(0.3, 0.8, t);
    const k = (1 - 0.75 * apart) * (1 - 0.25 * transformAirLift(t));
    this.result.shadow = {
      x: f.x,
      z: f.z + 0.4 * s,
      w: (9.2 - s * (9.2 - 3.6 * MK)) * k,
      h: (7.0 - s * (7.0 - 4.4 * MK)) * k,
    };
  }

  // --- Phases 2–3: the mech ---

  /**
   * The mech, in play (`tf` null) or straight after it is assembled (`tf` gives the transformation
   * time and how high the assembly hangs).
   */
  private updateMech(f: WitekFrame, tf: { t: number; lift: number } | null) {
    const { mech, gait } = this;
    const b = f.boss;
    const dt = f.dt;
    const e = f.elapsed;
    const fury = b.phase === 3;
    const tune = MECH_TUNING[fury ? 3 : 2];
    const cfg = fury ? this.cfgFury : this.cfg;
    const ms = mech.modelScale;
    const r = this.result;
    this.ship.group.visible = tf !== null && tf.t < HANDOFF;
    mech.group.visible = true;
    mech.body.visible = true;
    mech.proxyRoot.visible = false;

    const wake = tf ? transformWake(tf.t) : 1;
    // how far the freshly assembled mech has come out of its bind pose
    const life = tf ? smoothstep(HANDOFF, 0.93, tf.t) : 1;

    if (!this.gaitReady) {
      gait.reset(f.x, cfg);
      this.gaitReady = true;
      this.bob.reset();
      this.sway.reset();
      this.hipDrop = 0;
      this.lean = 0;
      this.airBlend = tf ? 1 : 0;
      this.recoil = 0;
      this.flinch = 0;
    }

    // --- impulses ---
    const cannonFired = this.prevCannon !== 'firing' && b.cannonState === 'firing';
    if (cannonFired) {
      this.recoil = 1;
      this.bob.kick(-0.35);
    }
    if (this.prevCannon === 'firing' && b.cannonState !== 'firing') {
      this.heat = 1;
      this.steam = 1.2;
    }
    this.prevCannon = b.cannonState;
    this.recoil = Math.max(0, this.recoil - dt * 2.4);
    if (b.hitFlash > 0 && this.prevHitFlash <= 0) {
      this.flinch = 1;
      this.flinchSide = -this.flinchSide;
    }
    this.prevHitFlash = b.hitFlash;
    this.flinch = Math.max(0, this.flinch - dt * 7);
    if (this.prevManeuver === 'leap_air' && b.maneuver === 'leap_land') this.bob.kick(-0.9);
    const dashEnded = this.prevDash === 'dash' && b.dashState !== 'dash';
    this.prevDash = b.dashState;
    this.prevManeuver = b.maneuver;

    // --- what the body does this frame ---
    const tg = this.target;
    Object.assign(tg, neutralMechPose());
    const breath = Math.sin(e * (fury ? 2.6 : 1.6));
    const vxW = b.vx * this.unit;
    const vzW = b.vy * this.unit;
    let lift = 0;
    let airborne = false;
    let hang = 0;
    let spread = 1;
    let trail = 0;
    let bodyLean = 0;
    let drop = 0;
    let shake = 0;
    let stanceScale = 1;
    let feetT = 0;
    let jetRT = 0;
    let jetLT = 0;
    let marching = false;

    tg.headYaw = THREE.MathUtils.clamp((f.playerX - f.x) / 9, -0.5, 0.5) * 0.7;
    tg.twist = THREE.MathUtils.clamp((f.playerX - f.x) / 16, -0.22, 0.22);
    tg.headPitch = 0.2;
    tg.armOut = 0.12;
    tg.elbow = fury ? 0.5 : 0.25;
    tg.armL = Math.sin(e * 1.3) * 0.05 + (fury ? 0.2 : 0.04);
    tg.armR = -Math.sin(e * 1.3) * 0.05 + (fury ? 0.2 : 0.04);
    tg.crouch = (fury ? 0.25 : 0.08) + breath * 0.04;

    if (tf) {
      // hanging on the jets, then dropping onto the deck
      const S = TRANSFORM_STAGES;
      lift = tf.lift;
      airborne = tf.t < S.land;
      hang = 0.3 * (1 - smoothstep(S.drop, S.land, tf.t));
      spread = 0.95;
      feetT = tf.t < S.drop ? 0.9 : 0;
      jetRT = jetLT = tf.t < S.drop ? 0.35 : 0;
      tg.armOut = 0.3;
      tg.headPitch = 0.35 * (1 - wake) + 0.2;
      tg.twist = 0;
      tg.headYaw = 0;
    } else if (b.dashState === 'windup') {
      // anticipation: sink, coil away from the dash, the trailing booster lights
      const k = THREE.MathUtils.clamp(1 - b.dashTimer / tune.dashWindup, 0, 1);
      const dir = Math.sign(b.dashToX - b.dashFromX) || 1;
      drop = 0.075 * (1 - (1 - k) * (1 - k));
      tg.crouch = 1;
      tg.armL = tg.armR = -0.6;
      tg.headPitch = 0.35;
      tg.lean = -dir * 0.2;
      tg.twist = -dir * 0.2;
      shake = 0.04 * k;
      feetT = 0.3 * k;
      if (dir > 0) jetRT = 0.8 * k;
      else jetLT = 0.8 * k;
      stanceScale = 1.25;
    } else if (b.dashState === 'dash') {
      // a jet-propelled hop across the arena: legs trailing, the whole body leaning into it
      const k = THREE.MathUtils.clamp(1 - Math.max(0, b.dashTimer) / tune.dashTime, 0, 1);
      const dir = Math.sign(b.dashToX - b.dashFromX) || 1;
      airborne = true;
      lift = Math.sin(Math.PI * k) * 0.9;
      hang = 0.3 + 0.3 * Math.sin(Math.PI * k);
      spread = 0.8;
      trail = -dir * 0.6 * Math.sin(Math.PI * Math.min(1, k * 1.3));
      bodyLean = dir * 0.5;
      tg.crouch = 0.4;
      tg.armL = tg.armR = -0.9;
      tg.armOut = 0.45;
      tg.twist = dir * 0.3;
      tg.headPitch = 0.25;
      feetT = 0.9;
      jetRT = dir > 0 ? 1.3 : 0.2;
      jetLT = dir > 0 ? 0.2 : 1.3;
    } else if (b.maneuver === 'leap_crouch') {
      const k = THREE.MathUtils.clamp(1 - Math.max(0, b.maneuverTimer) / tune.leapCrouch, 0, 1);
      drop = 0.11 * (1 - (1 - k) * (1 - k));
      tg.crouch = 1;
      tg.armL = tg.armR = -0.7;
      tg.armOut = 0.2;
      tg.headPitch = -0.15;
      shake = 0.035 * k;
      feetT = k > 0.55 ? 0.6 : 0;
      stanceScale = 1.2;
    } else if (b.maneuver === 'leap_air') {
      const k = THREE.MathUtils.clamp(1 - Math.max(0, b.maneuverTimer) / tune.leapAir, 0, 1);
      airborne = true;
      lift = f.leapHeight * LEAP_LIFT;
      hang = 0.85 * f.leapHeight;
      spread = 0.75;
      bodyLean = THREE.MathUtils.clamp(vxW * 0.03, -0.3, 0.3);
      if (k < 0.55) {
        // arms flung out on the way up
        tg.armOut = 0.85;
        tg.armL = tg.armR = 0.25;
        tg.elbow = 0.6;
        tg.headPitch = 0.1;
      } else {
        // coming down: one fist reaching for the deck
        tg.armOut = 0.35;
        tg.armL = 0.75;
        tg.armR = -0.25;
        tg.elbow = 0.2;
        tg.headPitch = 0.45;
      }
      feetT = k < 0.5 ? 1.2 : 0.7;
      jetRT = jetLT = 0.7 * (1 - k);
    } else if (b.maneuver === 'leap_land') {
      const k = THREE.MathUtils.clamp(Math.max(0, b.maneuverTimer) / MECH_LAND_TIME, 0, 1);
      drop = 0.09 * k;
      tg.crouch = k;
      tg.armOut = 0.2 + 0.45 * k;
      tg.armL = 0.7 * k;
      tg.headPitch = 0.2 + 0.3 * k;
      stanceScale = 1 + 0.3 * k;
    } else if (b.maneuver === 'retreat') {
      // back up the screen on the jets, legs dangling
      const k = THREE.MathUtils.clamp(1 - Math.max(0, b.maneuverTimer) / MECH_RETREAT_TIME, 0, 1);
      airborne = true;
      lift = Math.sin(Math.PI * k) * 1.0;
      hang = 0.45 * Math.sin(Math.PI * Math.min(1, k * 1.15));
      spread = 0.9;
      tg.headPitch = -0.05;
      tg.armL = tg.armR = 0.3;
      tg.armOut = 0.35;
      tg.recoil = 0.4;
      feetT = 1.1;
      jetRT = jetLT = 0.5;
    } else if (b.maneuver === 'advance') {
      // the march: high, heavy steps down the screen
      marching = f.marchSteps >= 0;
      drop = 0.02;
      tg.headPitch = 0.3;
      tg.crouch = 0.3;
      tg.elbow = 0.45;
    } else {
      // standing and walking; braced wide while the cannon is out
      const brace = b.cannonState !== 'idle';
      stanceScale = brace ? 1.3 : 1;
      drop = (fury ? 0.018 : 0.006) + (brace ? 0.02 : 0) + breath * 0.003;
      if (brace) {
        tg.headYaw = THREE.MathUtils.clamp((f.cannonTarget.x - f.x) / 9, -0.5, 0.5) * 0.6;
        tg.armR = 0.15;
        tg.armOut = 0.2;
      }
    }

    // --- the feet ---
    this.footfalls.length = 0;
    if (airborne) gait.air(f.x, cfg, hang, spread, trail);
    else if (marching) gait.march(f.x, f.marchSteps, cfg, this.footfalls, 1.6);
    else gait.walk(dt, f.x, vxW, vzW, cfg, this.footfalls, stanceScale);
    for (const ff of this.footfalls) {
      const fx = ff.x;
      const fz = f.z + mech.ankleRest[ff.foot].z;
      if (tf) continue; // the transformation lands with its own stomp
      if (marching) {
        this.pushFx('dust', fx, PLAY_Y, fz);
        this.bob.kick(-0.4);
      } else if (ff.heavy) {
        // the leap's landing is the engine's stomp; a dash or retreat lands with a thud of ours
        if (b.maneuver !== 'leap_land') this.pushFx('land', fx, PLAY_Y, fz);
        else this.pushFx('dust', fx, PLAY_Y, fz);
        this.bob.kick(-0.5);
      } else {
        this.pushFx('step', fx, PLAY_Y, fz);
        this.bob.kick(-0.16);
      }
    }
    if (dashEnded) this.bob.kick(-0.3);

    // --- arms swing against the steps, the body leans into the walk ---
    const swingR = gait.feet[0].swing;
    const swingL = gait.feet[1].swing;
    const swingK = marching ? 2 : airborne ? 0 : 1;
    tg.armL += (0.22 * swingR - 0.12 * swingL) * swingK;
    tg.armR += (0.22 * swingL - 0.12 * swingR) * swingK;
    if (!airborne) tg.lean += THREE.MathUtils.clamp(vxW * 0.035, -0.12, 0.12);
    if (fury) {
      tg.elbow = Math.max(tg.elbow, 0.5);
      tg.armL += 0.15;
      tg.armR += 0.15;
    }

    blendMechPose(this.pose, tg, 12, dt);
    this.pose.recoil = Math.max(this.pose.recoil, this.recoil);
    this.pose.flinch = this.flinch * this.flinchSide * 0.8;

    // --- springs: the hips bob over the feet and shift onto the standing one ---
    const stance = gait.stanceFoot;
    const swayTarget = airborne || stance === null ? 0 : (stance === 0 ? -1 : 1) * 0.022;
    const sway = this.sway.step(swayTarget, dt);
    const rise = airborne ? 0 : Math.sin(Math.PI * gait.stepPhase) * (marching ? 0.014 : 0.008);
    const bob = this.bob.step(rise, dt);
    this.hipDrop += (drop - this.hipDrop) * (1 - Math.exp(-12 * dt));
    const leanRate = Math.abs(bodyLean) > Math.abs(this.lean) ? 14 : 7;
    this.lean += (bodyLean - this.lean) * (1 - Math.exp(-leanRate * dt));
    this.airBlend += ((airborne ? 1 : 0) - this.airBlend) * (1 - Math.exp(-(airborne ? 16 : 10) * dt));

    // --- place the body ---
    mech.group.position.set(f.x, PLAY_Y + lift, f.z);
    mech.body.rotation.set(0, -this.lean * life, 0);
    mech.body.scale.setScalar(tf ? 1 : 1 + 0.15 * f.leapHeight);
    if (shake > 0) mech.body.position.set(Math.sin(e * 83) * shake, 0, Math.cos(e * 71) * shake);
    else mech.body.position.set(0, 0, 0);

    // --- skeleton: rest → upper body → hips → legs by IK ---
    const rig = mech.rig;
    resetMechRig(rig);
    if (life >= 1) {
      applyMechPose(rig, this.pose, false);
    } else {
      const sp = this.scaledPose;
      for (const key of Object.keys(sp) as (keyof MechPose)[]) sp[key] = this.pose[key] * life;
      applyMechPose(rig, sp, false);
    }
    const back = -0.012 * this.recoil;
    setBoneModelOffset(rig, 'Hip', tmpV.set(sway, bob - this.hipDrop, back).multiplyScalar(life));
    mech.group.updateMatrixWorld(true);
    if (life > 0.001) {
      for (const i of [0, 1] as const) {
        const foot = gait.feet[i];
        const rest = mech.ankleRest[i];
        const up = foot.lift * foot.height * STEP_UP * ms;
        const fwd = foot.lift * foot.height * STEP_FWD * ms;
        // planted on the deck (group space), or hanging off the leaning body in the air
        tmpV2.set(foot.x - f.x, rest.y + fwd, rest.z - up);
        mech.group.localToWorld(tmpA.copy(tmpV2));
        mech.body.localToWorld(tmpB.copy(tmpV2));
        tmpA.lerp(tmpB, this.airBlend);
        mech.model.worldToLocal(tmpA);
        const pitch = 0.45 * Math.min(1, foot.lift * foot.height);
        solveLegIK(rig, LEG_SIDES[i], tmpA, KNEE_POLE[i], pitch);
      }
      if (life < 1) {
        // ease out of the bind pose the parts were assembled in
        for (const side of LEG_SIDES) {
          for (const part of ['Thigh', 'Calf', 'Foot']) {
            const rb = rig.bones.get(`${side}_${part}`);
            if (!rb) continue;
            tmpQ.copy(rb.rest).slerp(rb.bone.quaternion, life);
            rb.bone.quaternion.copy(tmpQ);
          }
        }
      }
      mech.group.updateMatrixWorld(true);
    }

    // --- the shoulder cannon: swing the barrel at its target on the deck ---
    if (mech.cannonAim) {
      const aim = mech.cannonAim;
      const parent = aim.parent!;
      aim.getWorldPosition(tmpV);
      // swing in the deck plane towards the target, barrel tipped up at the camera so it reads as
      // a gun (flatter while the sight is out, so the barrel lines up with it on screen)
      tmpV2.set(f.cannonTarget.x - tmpV.x, 0, f.cannonTarget.z - tmpV.z);
      if (tmpV2.lengthSq() < 1e-6) tmpV2.set(0, 0, 1);
      tmpV2.normalize();
      tmpV2.y = Math.tan(f.cannonLine ? 0.04 : 0.45);
      tmpV2.normalize();
      parent.getWorldQuaternion(tmpQ).invert();
      tmpV2.applyQuaternion(tmpQ);
      tmpQ.setFromUnitVectors(mech.cannonRestDir, tmpV2);
      const rate = f.cannonLine ? 14 : 4;
      aim.quaternion.slerp(tmpQ, (1 - Math.exp(-rate * dt)) * life);
      if (b.cannonState === 'locked') {
        aim.quaternion.multiply(tmpQ.setFromAxisAngle(Y_AXIS, Math.sin(e * 90) * 0.015));
      }
      // kick back along the barrel when it fires
      aim.position.copy(aim.userData.rest as THREE.Vector3);
      if (this.recoil > 0) aim.position.addScaledVector(mech.cannonRestDir, -0.07 * this.recoil);
      aim.updateMatrixWorld(true);
      r.muzzle = aim.localToWorld(tmpV.copy(mech.cannonMuzzle)).clone();

      // steam venting off the hot barrel after a shot
      if (this.steam > 0) {
        this.steam -= dt;
        this.steamTimer -= dt;
        if (this.steamTimer <= 0) {
          this.steamTimer = 0.07;
          aim.getWorldPosition(tmpV);
          this.pushFx('smoke', tmpV.x + (hash(e * 3.1) - 0.5) * 0.6, tmpV.y, tmpV.z + (hash(e * 1.7) - 0.5) * 0.4);
        }
      }
    }
    if (mech.cannonMat) {
      const m = mech.cannonMat;
      const line = f.cannonLine;
      if (b.cannonState === 'tracking') {
        m.emissive.setHex(0xff2a1a);
        m.emissiveIntensity = 0.2 + 0.9 * (line?.progress ?? 0);
      } else if (b.cannonState === 'locked') {
        m.emissive.setHex(0xff3b2a);
        m.emissiveIntensity = 1.3 + 0.5 * Math.sin(e * 60);
      } else if (b.cannonState === 'firing') {
        m.emissive.setHex(0xfff2e8);
        m.emissiveIntensity = 2.4;
      } else if (this.heat > 0) {
        // cooling metal: a deep red-orange that dims, not a flat peach wash over the barrel
        m.emissive.setHex(0xff3a0a);
        m.emissiveIntensity = 0.95 * this.heat * this.heat;
      } else {
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
      }
    }
    this.heat = Math.max(0, this.heat - dt / 1.6);

    // --- eyes and core ---
    const eyeHex = fury ? 0xff4d4d : 0xfef08a;
    const flare =
      b.dashState === 'windup' || b.maneuver === 'leap_crouch' || b.cannonState === 'locked'
        ? 1.5 + Math.sin(e * 60) * 0.3
        : 1;
    for (const eye of mech.eyes) {
      eye.material.color.setHex(eyeHex);
      eye.material.opacity = wake;
      setRelScale(eye, flare * (0.6 + 0.4 * wake) * (1 + 0.6 * (1 - wake) * Math.sin(e * 40)));
    }
    if (mech.core) {
      mech.core.material.color.setHex(b.hitFlash > 0 ? 0xffffff : f.coreHex);
      mech.core.material.opacity = (0.55 + 0.25 * Math.sin(e * (fury ? 9 : 5))) * Math.max(0.3, wake);
    }

    // --- jets: only the fast moves light them ---
    this.jetFeet = throttleTo(this.jetFeet, feetT, dt);
    this.jetR = throttleTo(this.jetR, jetRT, dt);
    this.jetL = throttleTo(this.jetL, jetLT, dt);
    const flick = 0.92 + 0.08 * Math.sin(e * 37);
    for (const jet of mech.footJets) {
      jet.throttle = this.jetFeet * flick;
      jet.update(e);
    }
    mech.boosters.forEach((jet, i) => {
      jet.throttle = (i === 0 ? this.jetR : this.jetL) * flick;
      jet.update(e);
    });
    if (!this.feetLit && this.jetFeet > 0.08) {
      this.feetLit = true;
      for (const jet of mech.footJets) this.pushFxAt('ignite', jet.root);
    } else if (this.jetFeet < 0.03) {
      this.feetLit = false;
    }
    mech.boosters.forEach((jet, i) => {
      const th = i === 0 ? this.jetR : this.jetL;
      if (!this.boosterLit[i] && th > 0.08) {
        this.boosterLit[i] = true;
        this.pushFxAt('ignite', jet.root);
      } else if (th < 0.03) {
        this.boosterLit[i] = false;
      }
    });
    if (feetT === 0 && this.prevFeetTarget > 0.5 && !tf) {
      for (const jet of mech.footJets) this.pushFxAt('cutoff', jet.root);
    }
    this.prevFeetTarget = feetT;

    // --- plating: hit flashes, the fury's red cracks and embers ---
    const windupFlash = (b.dashState === 'windup' || b.maneuver === 'leap_crouch') && Math.sin(e * 60) > 0;
    // Under sustained fire hitFlash hardly ever reaches zero, so a hit reads as
    // a quick flicker instead of a permanent orange wash over the plating.
    const hitPulse = b.hitFlash > 0 ? Math.max(0, Math.sin(e * 44)) : 0;
    if (hitPulse > 0) setCraftEmissive(mech.materials, 0xffa860, 0.2 * hitPulse);
    else if (windupFlash) setCraftEmissive(mech.materials, 0xb45309, 0.22);
    else setCraftEmissive(mech.materials, 0x000000, 0);
    // the last of the assembly glow drains off the plating as the mech wakes (kept low: a uniform
    // emissive washes the whole model out to pastel)
    if (wake < 1) setCraftEmissive(mech.materials, 0xf0abfc, 0.16 * (1 - wake) * (1 - wake));
    const crack = (fury ? 0.32 + 0.12 * Math.sin(e * 5.5) : 0) + 0.1 * hitPulse;
    for (const fx of mech.fx) {
      fx.uDissolve.value = 0;
      fx.uCrack.value = crack;
      fx.uCrackColor.value.setHex(0xff3b1f);
      fx.uFxTime.value = e % 100;
    }
    if (fury && !tf) {
      this.emberTimer -= dt;
      if (this.emberTimer <= 0 && mech.bodyBones.length > 0) {
        this.emberTimer = 0.1 + hash(e * 7.3) * 0.08;
        const bone = mech.bodyBones[Math.floor(hash(e * 2.9) * mech.bodyBones.length) % mech.bodyBones.length];
        bone.getWorldPosition(tmpV);
        this.pushFx('ember', tmpV.x + (hash(e * 5.1) - 0.5) * 1.2, tmpV.y, tmpV.z + (hash(e * 4.3) - 0.5) * 1.2);
      }
    }

    // --- shadows: the body's, smaller and lighter up in the air, and one under each foot ---
    const h = THREE.MathUtils.clamp(lift / LEAP_LIFT, 0, 1);
    r.shadow = { x: f.x, z: f.z + 0.4 * MK, w: 3.6 * MK * (1 - 0.35 * h), h: 4.0 * MK * (1 - 0.35 * h) };
    if (this.airBlend < 0.5 && lift < 0.3) {
      for (const i of [0, 1] as const) {
        const foot = gait.feet[i];
        const k = (1 - 0.6 * Math.min(1, foot.lift * foot.height)) * (1 - this.airBlend);
        const s = r.footShadows[i];
        s.x = foot.x;
        s.z = f.z + mech.ankleRest[i].z + 0.25;
        s.w = 1.6 * k;
        s.h = 0.9 * k;
      }
    }
  }

  // --- Death: the mech sinks to its knees, cracks open, then flies apart burning ---

  private updateDeath(f: WitekFrame) {
    const { mech } = this;
    const c = f.climax ?? 0;
    const e = f.elapsed;
    this.ship.group.visible = false;
    if (c >= DEATH_END) {
      this.hide();
      return;
    }
    mech.group.visible = true;
    for (const jet of [...mech.footJets, ...mech.boosters, ...mech.proxyJets]) {
      jet.throttle = 0;
      jet.update(e);
    }
    if (mech.cannonMat) {
      mech.cannonMat.emissive.setHex(0xff3b1f);
      mech.cannonMat.emissiveIntensity = 0.4 + 0.4 * Math.max(0, Math.sin(c * 40));
    }
    const groundZ = f.z + mech.ankleRest[0].z;

    if (c < DEATH_BREAK) {
      mech.body.visible = true;
      mech.proxyRoot.visible = false;
      const k = smoothstep(0, DEATH_BREAK * 0.8, c);
      const slump = neutralMechPose();
      slump.crouch = k;
      slump.headPitch = 0.75 * k;
      slump.armL = slump.armR = -0.3 * k;
      slump.armOut = 0.15;
      slump.lean = Math.sin(c * 30) * 0.08 * k;
      slump.twist = Math.sin(c * 7) * 0.1 * k;
      resetMechRig(mech.rig);
      applyMechPose(mech.rig, slump, false);
      // the hips sink deep over the feet, which stay where they stood
      setBoneModelOffset(mech.rig, 'Hip', tmpV.set(Math.sin(c * 41) * 0.006, -0.17 * k, 0.02 * k));
      mech.group.position.set(f.x, PLAY_Y, f.z);
      mech.body.rotation.set(0, 0, 0);
      mech.body.scale.setScalar(1);
      mech.body.position.set(Math.sin(c * 97) * 0.08 * (0.3 + k), 0, Math.cos(c * 89) * 0.08 * (0.3 + k));
      mech.group.updateMatrixWorld(true);
      for (const i of [0, 1] as const) {
        const rest = mech.ankleRest[i];
        tmpV2.set(this.gait.feet[i].x - f.x, rest.y, rest.z);
        mech.group.localToWorld(tmpA.copy(tmpV2));
        mech.model.worldToLocal(tmpA);
        solveLegIK(mech.rig, LEG_SIDES[i], tmpA, KNEE_POLE[i], 0);
      }
      for (const fx of mech.fx) {
        fx.uDissolve.value = 0;
        fx.uCrack.value = 0.25 + 0.75 * k;
        fx.uCrackColor.value.setHex(0xff4a1f);
        fx.uFxTime.value = e % 100;
      }
      setCraftEmissive(mech.materials, 0xff3b1f, 0.15 + 0.35 * Math.max(0, Math.sin(c * 40)));
      for (const eye of mech.eyes) {
        eye.material.opacity = (1 - k) * (Math.sin(c * 50) > 0 ? 1 : 0.3);
      }
      if (mech.core) mech.core.material.opacity = (1 - k) * (0.5 + 0.5 * Math.sin(c * 33));
      this.burstTimer -= f.dt;
      if (this.burstTimer <= 0 && mech.bodyBones.length > 0) {
        this.burstTimer = 0.09;
        const bone = mech.bodyBones[Math.floor(hash(c * 13.7) * mech.bodyBones.length) % mech.bodyBones.length];
        bone.getWorldPosition(tmpV);
        this.pushFx('burst', tmpV.x + (hash(c * 3.3) - 0.5) * 0.8, tmpV.y, tmpV.z + (hash(c * 5.9) - 0.5) * 0.8);
      }
      this.result.shadow = { x: f.x, z: f.z + 0.4 * MK, w: 3.6 * MK, h: 4.0 * MK };
      this.footShadowsFromGait(groundZ, 1);
      return;
    }

    // break-up: the rigid copies take the kneeling pose (each following its main bone), then fly
    // apart and burn away
    if (!this.broken) {
      mech.group.updateMatrixWorld(true);
      const groupInv = tmpM.copy(mech.group.matrixWorld).invert();
      for (const p of mech.proxies.values()) {
        if (p.bone) {
          const m = new THREE.Matrix4().multiplyMatrices(groupInv, p.bone.matrixWorld).multiply(p.boneToPart);
          m.decompose(p.breakPos, p.breakQuat, tmpS);
        } else {
          p.breakPos.copy(p.rest.position);
          p.breakQuat.copy(p.rest.quaternion);
        }
        p.pivot.position.copy(p.breakPos);
        this.pushFxAt('burst', p.pivot);
      }
      mech.core?.getWorldPosition(tmpV);
      this.pushFx('blast', tmpV.x, tmpV.y, tmpV.z);
      this.broken = true;
    }
    mech.body.visible = false;
    mech.proxyRoot.visible = true;
    const t = c - DEATH_BREAK;
    let i = 0;
    for (const p of mech.proxies.values()) {
      const flat = tmpV.set(p.breakPos.x, 0, p.breakPos.z - MECH_HEIGHT * 0.1);
      const dir = flat.lengthSq() > 1e-4 ? flat.normalize() : flat.set(Math.cos(i), 0, Math.sin(i));
      const speed = 2.2 + ((i * 37) % 10) * 0.25;
      p.pivot.position
        .copy(p.breakPos)
        .addScaledVector(dir, speed * t)
        .add(tmpV2.set(0, 2.4 * t - 3.2 * t * t, 0));
      p.pivot.quaternion
        .setFromAxisAngle(tmpV2.set(Math.sin(i * 2.1), 0.6, Math.cos(i * 1.7)).normalize(), t * (3 + (i % 4)))
        .multiply(p.breakQuat);
      p.pivot.scale.setScalar(1);
      const burn = smoothstep(0.1 + (i % 3) * 0.06, 1.0 + (i % 4) * 0.04, t);
      p.pivot.visible = burn < 0.999;
      for (const fx of p.fx) {
        fx.uDissolve.value = burn;
        fx.uEdgeColor.value.setHex(0xff7a2a);
        fx.uCrack.value = Math.max(0, 1 - t * 1.4);
        fx.uCrackColor.value.setHex(0xff4a1f);
        fx.uFxTime.value = e % 100;
      }
      for (const m of p.materials) {
        m.emissive.setHex(0xff5a1f);
        m.emissiveIntensity = Math.max(0, 1.4 - t * 1.2);
      }
      i++;
    }
    const fade = Math.max(0, 1 - t);
    this.result.shadow = { x: f.x, z: f.z, w: 3.6 * MK * fade, h: 4.0 * MK * fade };
  }

  private footShadowsFromGait(groundZ: number, k: number) {
    for (const i of [0, 1] as const) {
      const s = this.result.footShadows[i];
      s.x = this.gait.feet[i].x;
      s.z = groundZ + 0.25;
      s.w = 1.6 * k;
      s.h = 0.9 * k;
    }
  }
}
