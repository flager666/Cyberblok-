import * as THREE from 'three';
import type { BossCannonLine, WitekBossShip } from '../game/cyberspaceEngine';
import { getCustomGlbClip, hasCustomGlbSlot, instantiateCustomGlb } from './customGlbRegistry';
import {
  applyMechPose,
  blendMechPose,
  createMechRig,
  neutralMechPose,
  resetMechRig,
  type MechPose,
  type MechRig,
} from './mechRig';
import { createGlowTexture } from './shmupBullets';
import { buildEnginePlume, instantiateShmupGlb, setCraftEmissive } from './shmupModels';
import {
  burstStart,
  buildSegmentPlans,
  lockTime,
  segmentState,
  smoothstep,
  swapTime,
  transformWake,
  WITEK_SHIP_TURRETS,
  type RestPose,
  type SegmentPlan,
  type SegmentState,
} from './witekChoreography';

/**
 * WITEK-OMEGA built from its two Tripo models: the battleship (13 loose segments, one of them the
 * cannon) and the rigged mech (11 skinned parts on a humanoid skeleton, cannon on the right
 * shoulder). Both stand facing the player: the ship nose-down the screen, the mech upright on the
 * screen facing the camera, so the cannon sits on the left of the screen in both forms.
 *
 * The renderer calls `update` once a frame with the engine state; it poses the ship, runs the
 * transformation (pieces flying from one model into the other) and drives the mech's bones.
 */

const PLAY_Y = 0.35;
/** ship length along its nose (world units) before it is fitted to the engine's wing-cannon span */
const SHIP_LENGTH = 7.5;
/** about 210 px tall, so the mech stands as big on screen as the battleship it was built from */
const MECH_HEIGHT = 6.2;
/** size of the mech against the 4.4-unit model the effects below were first tuned on */
const MK = MECH_HEIGHT / 4.4;
/** From this point of the transformation the real skinned mech replaces the loose parts. */
const HANDOFF = 0.94;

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
const MECH_SOLES: { bone: string; at: [number, number, number] }[] = [
  { bone: 'R_Foot', at: [-0.14, 0.02, -0.05] },
  { bone: 'L_Foot', at: [0.14, 0.02, -0.05] },
];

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
  rest: RestPose;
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
  plumes: THREE.Object3D[];
  materials: THREE.MeshStandardMaterial[];
}

interface MechParts {
  group: THREE.Group;
  body: THREE.Group;
  model: THREE.Object3D;
  rig: MechRig;
  walk: ClipSampler | null;
  /** clip time when the right foot plants (the march's first footfall) */
  walkPlantR: number;
  proxyRoot: THREE.Group;
  proxies: Map<string, Piece>;
  cannonAim: THREE.Group | null;
  cannonRestDir: THREE.Vector3;
  cannonMuzzle: THREE.Vector3;
  eyes: THREE.Sprite[];
  core: THREE.Sprite | null;
  plumes: THREE.Object3D[];
  materials: THREE.MeshStandardMaterial[];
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
}

export interface WitekFrameResult {
  visible: boolean;
  shadow: { x: number; z: number; w: number; h: number };
  /** world points where a piece just locked into the mech (sparks + clunk) */
  clanks: THREE.Vector3[];
  /** world points where a piece just burst off the hull or changed (sparks) */
  bursts: THREE.Vector3[];
  /** world position of the mech cannon's muzzle (null while it is not out) */
  muzzle: THREE.Vector3 | null;
}

function collectMaterials(root: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const out: THREE.MeshStandardMaterial[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) out.push(m as THREE.MeshStandardMaterial);
    }
  });
  return out;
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

/** Plume pivot whose trailing direction (+Z) points along `dirWorld`, parked at `atWorld`. */
function plumeAt(atWorld: THREE.Vector3, dirWorld: THREE.Vector3, radius: number, len: number, color: number) {
  const plume = buildEnginePlume(0, 0, 0, radius, len, color);
  plume.position.copy(atWorld);
  plume.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dirWorld.clone().normalize());
  plume.updateMatrixWorld(true);
  return plume;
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
    })
  );
  sprite.scale.setScalar(size);
  sprite.renderOrder = 3;
  return sprite;
}

function buildShip(opts: WitekGlbOptions): ShipParts | null {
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
      rest: { position: pivot.position.clone(), quaternion: pivot.quaternion.clone() },
    });
  }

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

  // Engine plumes on the two main engines and the small wing nozzles, trailing up the screen.
  const plumes: THREE.Object3D[] = [];
  const rearward = dirToGroup(new THREE.Vector3(0, -1, 0));
  const k = fit.scale.x * (SHIP_LENGTH / 0.8);
  for (const n of SHIP_NOZZLES) {
    const piece = pieces.get(n.seg);
    if (!piece) continue;
    const plume = plumeAt(toGroup(new THREE.Vector3(...n.at)), rearward, n.r * k, n.len * k, 0xfb923c);
    attachKeepingSize(piece.pivot, plume);
    plumes.push(plume);
  }

  // drop the emptied loader hierarchy
  group.remove(fit);
  markShared(body);
  return { group, body, pieces, cannonAim, plumes, materials: collectMaterials(body) };
}

function buildMech(glowTex: THREE.Texture): MechParts | null {
  const inst = instantiateCustomGlb('witek_mech', null, MECH_HEIGHT);
  if (!inst) return null;
  // the walk clip is made in place while the model still stands upright
  const walkClip = getCustomGlbClip('witek_mech', 'walk', inst.model);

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
  const toGroup = (p: THREE.Vector3) => model.localToWorld(p.clone());
  const dirToGroup = (d: THREE.Vector3) => d.clone().transformDirection(model.matrixWorld);

  const skinned = new Map<string, THREE.SkinnedMesh>();
  model.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh && o.name.startsWith('tripo_part_')) {
      skinned.set(o.name, o as THREE.SkinnedMesh);
    }
  });

  // Loose rigid copies of every part in the bind pose, for the transformation and the break-up.
  const proxyRoot = new THREE.Group();
  proxyRoot.visible = false;
  group.add(proxyRoot);
  const proxies = new Map<string, Piece>();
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
    proxies.set(name, {
      name,
      pivot,
      materials: [mat],
      rest: { position: pivot.position.clone(), quaternion: pivot.quaternion.clone() },
    });
  }

  // The shoulder cannon as a rigid piece on an aim pivot riding the upper spine.
  let cannonAim: THREE.Group | null = null;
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
    const mesh = new THREE.Mesh(cannonPart.geometry, cannonPart.material);
    inv.copy(cannonAim.matrixWorld).invert().multiply(cannonPart.matrixWorld);
    inv.decompose(mesh.position, mesh.quaternion, mesh.scale);
    cannonAim.add(mesh);
    cannonPart.visible = false;
    const dirWorld = toGroup(MECH_CANNON_MUZZLE).sub(breech).normalize();
    const spineQ = spine.getWorldQuaternion(new THREE.Quaternion()).invert();
    cannonRestDir.copy(dirWorld).applyQuaternion(spineQ).normalize();
    cannonMuzzle.copy(cannonAim.worldToLocal(toGroup(MECH_CANNON_MUZZLE)));
    cannonAim.userData.muzzle = cannonMuzzle;
    // Seen from above, the mount sits in front of the shoulder: raise it towards the camera so the
    // barrel swings over the chest instead of through it when it turns on the player.
    const lifted = breech.clone().addScaledVector(dirToGroup(new THREE.Vector3(0, 0, 1)).normalize(), MECH_CANNON_LIFT);
    cannonAim.position.copy(spine.worldToLocal(lifted));
  }

  // Glowing eyes (on the head) and chest core (on the upper spine).
  const eyes: THREE.Sprite[] = [];
  const head = rig.bones.get('Head')?.bone;
  const forward = dirToGroup(new THREE.Vector3(0, 0, 1));
  const unit = MECH_HEIGHT / 0.98;
  for (const eyeName of ['L_Eye', 'R_Eye']) {
    const eyeBone = findByName(model, eyeName);
    if (!eyeBone || !head) continue;
    const at = eyeBone.getWorldPosition(new THREE.Vector3()).addScaledVector(forward, 0.05 * unit);
    const sprite = glowSprite(glowTex, 0xfef08a, 0.34 * MK);
    sprite.position.copy(at);
    sprite.updateMatrixWorld(true);
    attachKeepingSize(head, sprite);
    eyes.push(sprite);
  }
  let core: THREE.Sprite | null = null;
  if (spine) {
    core = glowSprite(glowTex, 0xe879f9, 0.9 * MK);
    core.position.copy(toGroup(MECH_CORE));
    core.updateMatrixWorld(true);
    attachKeepingSize(spine, core);
  }

  // Foot jets, trailing out of the soles (down the screen).
  const plumes: THREE.Object3D[] = [];
  const down = dirToGroup(new THREE.Vector3(0, -1, 0));
  for (const sole of MECH_SOLES) {
    const foot = rig.bones.get(sole.bone)?.bone;
    if (!foot) continue;
    const plume = plumeAt(toGroup(new THREE.Vector3(...sole.at)), down, 0.2 * MK, 1.0 * MK, 0xf97316);
    attachKeepingSize(foot, plume);
    plumes.push(plume);
  }

  // The walk clip, sampled by hand: its time follows the engine's footfalls.
  const walk = walkClip ? new ClipSampler(walkClip, model) : null;
  const walkPlantR = walk ? findFootPlant(walk, model, rig, 'R_Foot') : 0;
  walk?.apply(0, 0);
  resetMechRig(rig);

  markShared(group);
  return {
    group,
    body,
    model,
    rig,
    walk,
    walkPlantR,
    proxyRoot,
    proxies,
    cannonAim,
    cannonRestDir,
    cannonMuzzle,
    eyes,
    core,
    plumes,
    materials: collectMaterials(body),
  };
}

/**
 * A clip played by hand. three.js's mixer skips writing a pose it wrote the frame before, which
 * fights the per-frame reset of the rig; this writes every channel each time it is asked to,
 * blended from the rest pose by `weight`.
 */
class ClipSampler {
  readonly duration: number;
  private channels: {
    node: THREE.Object3D;
    quat: boolean;
    interp: THREE.Interpolant;
    restQ: THREE.Quaternion;
    restP: THREE.Vector3;
  }[] = [];
  private lastWeight = -1;

  constructor(clip: THREE.AnimationClip, root: THREE.Object3D) {
    this.duration = clip.duration;
    for (const track of clip.tracks) {
      const parsed = THREE.PropertyBinding.parseTrackName(track.name);
      const prop = parsed.propertyName;
      if (prop !== 'quaternion' && prop !== 'position') continue;
      const node = THREE.PropertyBinding.findNode(root, parsed.nodeName) as THREE.Object3D | null;
      if (!node) continue;
      this.channels.push({
        node,
        quat: prop === 'quaternion',
        // set up per interpolation mode by three.js at runtime, missing from its typings
        interp: (track as unknown as { createInterpolant(): THREE.Interpolant }).createInterpolant(),
        restQ: node.quaternion.clone(),
        restP: node.position.clone(),
      });
    }
  }

  /** Writes the clip at `time` (wrapped), mixed `weight` over the rest pose. */
  apply(time: number, weight: number) {
    if (weight <= 0 && this.lastWeight === 0) return;
    this.lastWeight = Math.max(0, weight);
    const d = this.duration;
    const t = d > 0 ? ((time % d) + d) % d : 0;
    for (const ch of this.channels) {
      if (weight <= 0) {
        if (ch.quat) ch.node.quaternion.copy(ch.restQ);
        else ch.node.position.copy(ch.restP);
        continue;
      }
      const v = ch.interp.evaluate(t);
      if (ch.quat) {
        tmpQ.set(v[0], v[1], v[2], v[3]);
        ch.node.quaternion.copy(ch.restQ).slerp(tmpQ, Math.min(1, weight));
      } else {
        ch.node.position.copy(ch.restP).lerp(tmpV.set(v[0], v[1], v[2]), Math.min(1, weight));
      }
    }
  }
}

/** Clip time at which the given foot is lowest (planted), sampled over one cycle. */
function findFootPlant(walk: ClipSampler, model: THREE.Object3D, rig: MechRig, footName: string): number {
  const foot = rig.bones.get(footName)?.bone;
  if (!foot) return 0;
  const p = new THREE.Vector3();
  let best = 0;
  let bestY = Infinity;
  for (let i = 0; i < 48; i++) {
    const t = (walk.duration * i) / 48;
    walk.apply(t, 1);
    model.updateMatrixWorld(true);
    model.worldToLocal(foot.getWorldPosition(p));
    if (p.y < bestY) {
      bestY = p.y;
      best = t;
    }
  }
  return best;
}

const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const yAxis = new THREE.Vector3(0, 1, 0);

/** WITEK-OMEGA from its GLB models; null from `build` until both files have loaded. */
export class WitekBossGlb {
  readonly root = new THREE.Group();
  private readonly ship: ShipParts;
  private readonly mech: MechParts;
  private readonly plans: (SegmentPlan & { shipName: string; mechName: string })[];
  private readonly glowTex: THREE.Texture;
  private readonly state: SegmentState = {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    shipScale: 1,
    mechScale: 0,
    flash: 0,
    locked: false,
  };
  private prevTransform = -1;
  private wrecks = new Map<string, Wreck>();
  private pose: MechPose = neutralMechPose();
  private target: MechPose = neutralMechPose();
  private prevDash: WitekBossShip['dashState'] = 'none';
  private walkWeight = 0;
  private walkTime = 0;
  private landKick = 0;
  private recoil = 0;
  private flinch = 0;
  private flinchSide = 1;
  private prevHitFlash = 0;
  private prevCannon: WitekBossShip['cannonState'] = 'idle';
  private cannonYaw = 0;
  private broken = false;
  private readonly shipShift: number;
  private result: WitekFrameResult = {
    visible: false,
    shadow: { x: 0, z: 0, w: 0, h: 0 },
    clanks: [],
    bursts: [],
    muzzle: null,
  };

  static build(opts: WitekGlbOptions): WitekBossGlb | null {
    if (!hasCustomGlbSlot('witek_ship') || !hasCustomGlbSlot('witek_mech')) return null;
    const glowTex = createGlowTexture();
    const ship = buildShip(opts);
    const mech = ship ? buildMech(glowTex) : null;
    if (!ship || !mech) {
      glowTex.dispose();
      return null;
    }
    return new WitekBossGlb(ship, mech, glowTex, opts.shipShift * opts.unit);
  }

  private constructor(ship: ShipParts, mech: MechParts, glowTex: THREE.Texture, shipShift: number) {
    this.shipShift = shipShift;
    this.ship = ship;
    this.mech = mech;
    this.glowTex = glowTex;
    this.root.name = 'WitekBossGlb';
    this.root.add(ship.group, mech.group);
    ship.group.visible = false;
    mech.group.visible = false;
    const shipRest = new Map<string, RestPose>();
    for (const [n, p] of ship.pieces) shipRest.set(n, p.rest);
    const mechRest = new Map<string, RestPose>();
    for (const [n, p] of mech.proxies) mechRest.set(n, p.rest);
    this.plans = buildSegmentPlans(shipRest, mechRest);
  }

  /** All the hull materials (for the renderer's hit flashes and debugging). */
  get shipGroup(): THREE.Group {
    return this.ship.group;
  }

  get mechGroup(): THREE.Group {
    return this.mech.group;
  }

  update(f: WitekFrame): WitekFrameResult {
    const r = this.result;
    r.clanks.length = 0;
    r.bursts.length = 0;
    r.muzzle = null;
    r.visible = true;
    const b = f.boss;
    if (f.climax !== null) {
      this.updateDeath(f);
    } else if (b.form === 'ship') {
      this.prevTransform = -1;
      this.broken = false;
      this.updateShip(f);
    } else if (b.form === 'transforming') {
      this.broken = false;
      this.updateTransform(f);
    } else {
      this.prevTransform = -1;
      this.broken = false;
      this.updateMech(f, 1);
    }
    return r;
  }

  hide() {
    this.ship.group.visible = false;
    this.mech.group.visible = false;
    this.result.visible = false;
  }

  dispose() {
    this.root.traverse((o) => {
      if ((o as THREE.Sprite).isSprite) (o as THREE.Sprite).material.dispose();
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) m.dispose();
        if (!mesh.userData.sharedGlbGeometry) mesh.geometry.dispose();
      }
    });
    this.glowTex.dispose();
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
    const open = 0.06 + Math.sin(f.elapsed * 2.2) * 0.05;
    for (const name of SHIP_CLAWS) {
      const p = ship.pieces.get(name);
      if (!p) continue;
      p.pivot.rotation.y = p.rest.position.x < 0 ? -open : open;
    }

    const flicker = 0.9 + Math.sin(f.elapsed * 32) * 0.2;
    for (const pl of ship.plumes) {
      pl.visible = true;
      setRelScale(pl, 1, 1, flicker);
    }

    if (b.hitFlash > 0) setCraftEmissive(ship.materials, 0x9a3412, 0.55);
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
      p.pivot.quaternion.setFromAxisAngle(yAxis, yaw);
      for (const m of p.materials) {
        m.emissive.setHex(flash ? 0xffffff : 0x000000);
        m.emissiveIntensity = flash ? 0.7 : 0;
      }
      return;
    }
    this.updateWreck(f.dt, p);
  }

  /** A shot-off piece: flung outward and down the screen, tumbling, charring, then gone. */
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
    const fade = 1 - smoothstep(0.9, 1.4, t);
    p.pivot.scale.setScalar(Math.max(0.001, fade));
    p.pivot.visible = fade > 0.01;
    for (const m of p.materials) {
      m.emissive.setHex(0xff5a1f);
      m.emissiveIntensity = Math.max(0, 1.2 - t);
    }
  }

  // --- Phase 1 → 2: the transformation ---

  private updateTransform(f: WitekFrame) {
    const { ship, mech } = this;
    const t = f.transform;
    const prev = this.prevTransform < 0 ? 0 : this.prevTransform;
    this.prevTransform = t;

    ship.group.visible = t < HANDOFF;
    ship.group.position.set(f.x, PLAY_Y, f.z + this.shipShift * (1 - smoothstep(0.04, 0.3, t)));
    // level out so the pieces start from the hull as modelled
    const level = Math.exp(-8 * f.dt);
    ship.body.rotation.x *= level;
    ship.body.rotation.z *= level;
    if (ship.cannonAim) ship.cannonAim.rotation.set(0, 0, 0);
    for (const pl of ship.plumes) pl.visible = t < 0.1;

    mech.group.visible = true;
    mech.group.position.set(f.x, PLAY_Y, f.z);
    mech.proxyRoot.visible = t < HANDOFF;
    mech.body.visible = t >= HANDOFF;

    for (const plan of this.plans) {
      const st = segmentState(plan, t, this.state);
      const sp = ship.pieces.get(plan.shipName)!;
      const mp = mech.proxies.get(plan.mechName)!;
      sp.pivot.position.copy(st.position);
      sp.pivot.quaternion.copy(st.quaternion);
      sp.pivot.scale.setScalar(Math.max(0.001, st.shipScale));
      sp.pivot.visible = st.shipScale > 0.001;
      mp.pivot.position.copy(st.position);
      mp.pivot.quaternion.copy(st.quaternion);
      mp.pivot.scale.setScalar(Math.max(0.001, st.mechScale));
      mp.pivot.visible = st.mechScale > 0.001;
      for (const m of sp.materials) {
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = st.flash * 1.5 + 0.08 * Math.max(0, Math.sin(t * 90 + plan.index));
      }
      for (const m of mp.materials) {
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = st.flash * 1.5;
      }
      const lock = lockTime(plan.rank, plan.rankCount);
      if (prev < lock && t >= lock) pushWorldPos(this.result.clanks, mp.pivot);
      const burst = burstStart(plan.index);
      if (prev < burst && t >= burst) pushWorldPos(this.result.bursts, sp.pivot);
      const swap = swapTime(plan.index, plan.count);
      if (prev < swap && t >= swap) pushWorldPos(this.result.bursts, mp.pivot);
    }
    // the shot-off wing cannons keep tumbling away
    for (const name of [WITEK_SHIP_TURRETS.left, WITEK_SHIP_TURRETS.right]) {
      const p = ship.pieces.get(name);
      if (p) this.updateWreck(f.dt, p);
    }

    if (t >= HANDOFF) {
      this.updateMech(f, transformWake(t));
    } else {
      // keep the hidden mech in its bind pose so the hand-over is seamless
      mech.walk?.apply(0, 0);
      resetMechRig(mech.rig);
      mech.body.position.set(0, 0, 0);
      mech.body.rotation.set(0, 0, 0);
      mech.body.scale.setScalar(1);
      if (mech.cannonAim) mech.cannonAim.quaternion.identity();
      this.pose = neutralMechPose();
    }
    // the hull's shadow breaks up with it; the mech's grows back in as it assembles
    const apart = smoothstep(0.08, 0.3, t) * (1 - smoothstep(0.6, 0.92, t));
    const s = smoothstep(0.3, 0.8, t);
    const k = 1 - 0.75 * apart;
    this.result.shadow = { x: f.x, z: f.z + 0.4 * s, w: (9.2 - s * (9.2 - 3.6 * MK)) * k, h: (7.0 - s * (7.0 - 4.8 * MK)) * k };
  }

  // --- Phases 2–3: the mech ---

  /** `wake` 0 → 1 powers the freshly assembled mech up (1 in normal play). */
  private updateMech(f: WitekFrame, wake: number) {
    const { mech } = this;
    const b = f.boss;
    const dt = f.dt;
    this.ship.group.visible = f.boss.form === 'transforming' && f.transform < HANDOFF;
    mech.group.visible = true;
    mech.body.visible = true;
    mech.proxyRoot.visible = false;
    const fury = b.phase === 3;

    // impulses
    if (this.prevDash === 'dash' && b.dashState !== 'dash') this.landKick = 1;
    if (b.maneuver === 'leap_land') this.landKick = Math.max(this.landKick, Math.min(1, b.maneuverTimer / 0.35 + 0.3));
    this.prevDash = b.dashState;
    this.landKick = Math.max(0, this.landKick - dt / 0.35);
    if (this.prevCannon !== 'firing' && b.cannonState === 'firing') this.recoil = 1;
    this.prevCannon = b.cannonState;
    this.recoil = Math.max(0, this.recoil - dt * 3.2);
    if (b.hitFlash > 0 && this.prevHitFlash <= 0) {
      this.flinch = 1;
      this.flinchSide = -this.flinchSide;
    }
    this.prevHitFlash = b.hitFlash;
    this.flinch = Math.max(0, this.flinch - dt * 7);

    // pose targets
    const tg = this.target;
    Object.assign(tg, neutralMechPose());
    const e = f.elapsed;
    const breath = Math.sin(e * (fury ? 2.6 : 1.6));
    const vx = b.vx;
    const speed = THREE.MathUtils.clamp(vx / 160, -1, 1);
    tg.crouch = (fury ? 0.2 : 0.08) + breath * 0.04;
    tg.armL = Math.sin(e * 1.3) * 0.08 + (fury ? 0.25 : 0.05);
    tg.armR = -Math.sin(e * 1.3) * 0.08 + (fury ? 0.25 : 0.05);
    tg.armOut = 0.12;
    tg.elbow = fury ? 0.5 : 0.25;
    tg.headYaw = THREE.MathUtils.clamp((f.playerX - f.x) / 9, -0.5, 0.5);
    tg.headPitch = 0.2;
    // strafing: lean into it, lead with one leg, trail the other, swing the arms against it
    tg.twist = speed * 0.3;
    tg.legSpread = Math.abs(speed) * 0.18;
    tg.kneeL = Math.max(0, -speed) * 0.6;
    tg.kneeR = Math.max(0, speed) * 0.6;
    tg.armL -= speed * 0.25;
    tg.armR += speed * 0.25;
    let screenLean = THREE.MathUtils.clamp(vx * 0.0009, -0.35, 0.35);
    let jet = 1 + Math.abs(speed) * 0.6;
    let shake = 0;
    let walkWeight = 0;

    if (b.dashState === 'windup') {
      tg.crouch = 0.9;
      tg.armL = tg.armR = -0.6;
      tg.headPitch = 0.35;
      shake = 0.05;
      jet = 1.6;
    } else if (b.dashState === 'dash') {
      const dir = Math.sign(b.dashToX - b.dashFromX) || 1;
      screenLean = dir * 0.55;
      tg.crouch = 0.4;
      tg.kneeL = tg.kneeR = 0.9;
      tg.armL = tg.armR = -0.9;
      tg.armOut = 0.45;
      tg.twist = dir * 0.35;
      jet = 2.6;
    } else if (b.maneuver === 'advance') {
      walkWeight = 1;
      tg.crouch = 0.05;
      tg.legSpread = 0;
      tg.kneeL = tg.kneeR = 0;
      tg.twist = 0;
      tg.headPitch = 0.3;
      screenLean = THREE.MathUtils.clamp(vx * 0.0012, -0.2, 0.2);
      jet = 0.6;
    } else if (b.maneuver === 'retreat') {
      tg.headPitch = -0.1;
      tg.kneeL = tg.kneeR = 0.7;
      tg.legL = tg.legR = -0.2;
      tg.armOut = 0.35;
      tg.armL = tg.armR = 0.3;
      jet = 2.6;
    } else if (b.maneuver === 'leap_crouch') {
      tg.crouch = 1;
      tg.armL = tg.armR = -0.7;
      tg.headPitch = 0.4;
      shake = 0.04;
      jet = 1.4;
    } else if (b.maneuver === 'leap_air') {
      tg.crouch = 0;
      tg.legL = tg.legR = 0.45;
      tg.kneeL = tg.kneeR = 1.2;
      tg.armOut = 0.7;
      tg.armL = tg.armR = 0.35;
      tg.headPitch = 0.45;
      jet = 2.8;
    }
    if (this.landKick > 0) {
      tg.crouch = Math.max(tg.crouch, this.landKick * 0.95);
      tg.armOut = Math.max(tg.armOut, this.landKick * 0.6);
    }
    if (b.cannonState === 'locked') shake = Math.max(shake, 0.025);

    blendMechPose(this.pose, tg, 12, dt);
    this.pose.recoil = this.recoil;
    this.pose.flinch = this.flinch * this.flinchSide * 0.8;

    // The freshly built mech starts from its bind pose and eases into life.
    const life = smoothstep(0.15, 1, wake);
    mech.group.position.set(f.x, PLAY_Y + f.leapHeight * 2.4 * MK * life, f.z);
    mech.body.rotation.set(0, -screenLean * life, 0);
    mech.body.scale.setScalar(1 + 0.28 * f.leapHeight * life);
    if (shake > 0) {
      mech.body.position.set(Math.sin(e * 83) * shake, 0, Math.cos(e * 71) * shake);
    } else {
      mech.body.position.set(0, 0, 0);
    }

    // skeleton: rest → walk clip (marching only) → procedural layers
    resetMechRig(mech.rig);
    if (mech.walk) {
      this.walkWeight += ((walkWeight > 0 && f.marchSteps >= 0 ? 1 : 0) - this.walkWeight) * (1 - Math.exp(-10 * dt));
      if (this.walkWeight < 0.01) this.walkWeight = 0;
      if (f.marchSteps >= 0) this.walkTime = f.marchSteps;
      // one step is half a cycle; the first footfall (right foot) lands at the end of step one
      const d = mech.walk.duration;
      mech.walk.apply(mech.walkPlantR + (this.walkTime - 1) * (d / 2), this.walkWeight * life);
    }
    if (life >= 1) {
      applyMechPose(mech.rig, this.pose);
    } else {
      const scaled = neutralMechPose();
      for (const key of Object.keys(scaled) as (keyof MechPose)[]) scaled[key] = this.pose[key] * life;
      applyMechPose(mech.rig, scaled);
    }

    // shoulder cannon: swing the barrel at its target on the deck
    if (mech.cannonAim) {
      const aim = mech.cannonAim;
      const parent = aim.parent!;
      mech.group.updateMatrixWorld(true);
      aim.getWorldPosition(tmpV);
      // swing in the deck plane towards the target, barrel tipped up at the camera so it reads as
      // a gun (flatter while the red line is out, so the barrel lines up with it on screen)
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
        aim.quaternion.multiply(tmpQ.setFromAxisAngle(yAxis, Math.sin(e * 90) * 0.015));
      }
      // kick back along the barrel when it fires
      aim.position.copy(aim.userData.rest ?? (aim.userData.rest = aim.position.clone()));
      if (this.recoil > 0) {
        aim.position.addScaledVector(mech.cannonRestDir, -0.06 * this.recoil);
      }
      aim.updateMatrixWorld(true);
      this.result.muzzle = aim.localToWorld(tmpV.copy(mech.cannonMuzzle)).clone();
    }

    // eyes, core, jets, hit flash
    const eyeHex = fury ? 0xff4d4d : 0xfef08a;
    const flare =
      b.dashState === 'windup' || b.maneuver === 'leap_crouch' || b.cannonState === 'locked'
        ? 1.5 + Math.sin(e * 60) * 0.3
        : 1;
    for (const eye of mech.eyes) {
      eye.material.color.setHex(eyeHex);
      eye.material.opacity = wake;
      setRelScale(eye, flare * (0.6 + 0.4 * wake) * (1 + 0.6 * (1 - life) * Math.sin(e * 40)));
    }
    if (mech.core) {
      mech.core.material.color.setHex(b.hitFlash > 0 ? 0xffffff : f.coreHex);
      mech.core.material.opacity = 0.55 + 0.25 * Math.sin(e * (fury ? 9 : 5)) * wake;
    }
    const flicker = (0.9 + Math.sin(e * 34) * 0.18) * jet * wake;
    for (const pl of mech.plumes) {
      pl.visible = wake > 0.05;
      setRelScale(pl, 1, 1, Math.max(0.05, flicker));
    }
    const windupFlash = (b.dashState === 'windup' || b.maneuver === 'leap_crouch') && Math.sin(e * 60) > 0;
    if (b.hitFlash > 0) setCraftEmissive(mech.materials, 0xb45309, 0.32);
    else if (windupFlash) setCraftEmissive(mech.materials, 0xb45309, 0.3);
    else if (fury) setCraftEmissive(mech.materials, 0x7f1d1d, 0.12 + 0.12 * Math.max(0, Math.sin(e * 6)));
    else setCraftEmissive(mech.materials, 0x000000, 0);
    if (wake < 1) setCraftEmissive(mech.materials, 0xffffff, (1 - wake) * 0.6);

    // a smaller, lighter shadow while the mech is up in the air
    const h = f.leapHeight;
    this.result.shadow = { x: f.x, z: f.z + 0.4 * MK, w: 3.6 * MK * (1 - 0.35 * h), h: 4.8 * MK * (1 - 0.35 * h) };
  }

  // --- Death: the mech buckles, then flies apart ---

  private updateDeath(f: WitekFrame) {
    const { mech } = this;
    const c = f.climax ?? 0;
    const BREAK = 0.75;
    this.ship.group.visible = false;
    if (c >= 1.9) {
      this.hide();
      return;
    }
    mech.group.visible = true;
    if (c < BREAK) {
      mech.body.visible = true;
      mech.proxyRoot.visible = false;
      const k = smoothstep(0, BREAK, c);
      const slump = neutralMechPose();
      slump.crouch = k;
      slump.headPitch = 0.7 * k;
      slump.armL = slump.armR = -0.3 * k;
      slump.armOut = 0.2;
      slump.lean = Math.sin(c * 30) * 0.08;
      mech.walk?.apply(0, 0);
      resetMechRig(mech.rig);
      applyMechPose(mech.rig, slump);
      mech.body.position.set(Math.sin(c * 97) * 0.08, -k * 0.6 * MK, Math.cos(c * 89) * 0.08);
      setCraftEmissive(mech.materials, 0xff3b1f, 0.2 + 0.5 * Math.max(0, Math.sin(c * 40)));
      this.result.shadow = { x: f.x, z: f.z + 0.4 * MK, w: 3.6 * MK, h: 4.8 * MK };
      return;
    }
    // break-up: the bind-pose copies take over behind the blast and scatter
    mech.body.visible = false;
    mech.proxyRoot.visible = true;
    const t = c - BREAK;
    let i = 0;
    for (const p of mech.proxies.values()) {
      if (!this.broken) pushWorldPos(this.result.bursts, p.pivot);
      const flat = tmpV.set(p.rest.position.x, 0, p.rest.position.z);
      const dir = flat.lengthSq() > 1e-4 ? flat.normalize() : flat.set(Math.cos(i), 0, Math.sin(i));
      const speed = 2.2 + ((i * 37) % 10) * 0.25;
      p.pivot.position
        .copy(p.rest.position)
        .addScaledVector(dir, speed * t)
        .add(tmpV2.set(0, 2.4 * t - 3.2 * t * t, 0));
      p.pivot.quaternion
        .setFromAxisAngle(tmpV2.set(Math.sin(i * 2.1), 0.6, Math.cos(i * 1.7)).normalize(), t * (3 + (i % 4)))
        .multiply(p.rest.quaternion);
      const fade = 1 - smoothstep(0.7, 1.15, t);
      p.pivot.scale.setScalar(Math.max(0.001, fade));
      p.pivot.visible = fade > 0.01;
      for (const m of p.materials) {
        m.emissive.setHex(0xff5a1f);
        m.emissiveIntensity = Math.max(0, 1.4 - t * 1.2);
      }
      i++;
    }
    this.broken = true;
    this.result.shadow = { x: f.x, z: f.z, w: 3.6 * MK * (1 - t), h: 4.8 * MK * (1 - t) };
  }
}

/** Pushes the world position of `obj` onto `list`. */
function pushWorldPos(list: THREE.Vector3[], obj: THREE.Object3D) {
  obj.updateWorldMatrix(true, false);
  list.push(obj.getWorldPosition(new THREE.Vector3()));
}
