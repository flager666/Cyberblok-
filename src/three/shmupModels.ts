import * as THREE from 'three';
import type { EnemyKind } from '../game/cyberspaceEngine';
import { hasCustomGlbSlot, instantiateCustomGlb, type GlbTargetSlot } from './customGlbRegistry';
import { detachGun, detachGunParts, type GunCut, type GunParts } from './shmupGun';
import { gradeDrawnTexels, type EnemyLook } from './shmupLooks';

/** A shooter craft from a bundled GLB, laid flat for the top-down camera and centred on its origin. */
export interface ShmupGlbCraft {
  root: THREE.Group;
  materials: THREE.MeshStandardMaterial[];
  /** world-axis extent after orientation (x = span, z = length) */
  size: THREE.Vector3;
}

/**
 * Instances a shooter craft modelled nose along +Y (the Tripo export pose, top facing +Z) as a
 * craft lying on the XZ plane with its nose at -Z, i.e. flying up the screen like the player.
 * `rollY` first turns the model about its long axis, for files whose top faces another way.
 */
export function instantiateShmupGlb(slot: GlbTargetSlot, length: number, rollY = 0): ShmupGlbCraft | null {
  if (!hasCustomGlbSlot(slot)) return null;
  const inst = instantiateCustomGlb(slot, null, length);
  if (!inst) return null;
  inst.root.rotation.y = rollY;
  const orient = new THREE.Group();
  orient.rotation.x = -Math.PI / 2; // +Y (nose) -> -Z, +Z (top) -> +Y
  orient.add(inst.root);
  const root = new THREE.Group();
  root.name = `ShmupGlb_${slot}`;
  root.add(orient);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  orient.position.set(-center.x, -center.y, -center.z);

  const materials: THREE.MeshStandardMaterial[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.userData.sharedGlbGeometry = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        materials.push(m as THREE.MeshStandardMaterial);
      }
    }
  });
  return { root, materials, size: box.getSize(new THREE.Vector3()) };
}

export function setCraftEmissive(materials: THREE.MeshStandardMaterial[], hex: number, intensity: number) {
  for (const m of materials) {
    m.emissive.setHex(hex);
    m.emissiveIntensity = intensity;
  }
}

/**
 * Neutral deck plates in a narrow band of greys: the material colour (the stage's backdrop
 * theme) gives the tint, and the low contrast keeps the floor from competing with the action.
 */
export function createDeckPlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#b4b4b4';
  ctx.fillRect(0, 0, 512, 256);

  // plate seams
  ctx.strokeStyle = '#989898';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // shallow vent panels
  for (let y = 16; y < 256; y += 64) {
    ctx.fillStyle = '#a2a2a2';
    ctx.fillRect(80, y, 96, 30);
    ctx.fillRect(336, y, 96, 30);
    ctx.fillStyle = '#aaaaaa';
    for (let vx = 0; vx < 88; vx += 11) {
      ctx.fillRect(84 + vx, y + 4, 6, 22);
      ctx.fillRect(340 + vx, y + 4, 6, 22);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.needsUpdate = true;
  return tex;
}

export function createDeckNormalTexture(): THREE.CanvasTexture {
  const size = 256;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d', { willReadFrequently: true })!;

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  hCtx.strokeStyle = '#383838';
  hCtx.lineWidth = 2;
  for (let i = 0; i < size; i += 32) {
    hCtx.beginPath();
    hCtx.moveTo(0, i);
    hCtx.lineTo(size, i);
    hCtx.stroke();
    hCtx.beginPath();
    hCtx.moveTo(i, 0);
    hCtx.lineTo(i, size);
    hCtx.stroke();
  }

  hCtx.fillStyle = '#d0d0d0';
  for (let y = 4; y < size; y += 32) {
    for (let x = 4; x < size; x += 32) {
      hCtx.fillRect(x, y, 3, 3);
      hCtx.fillRect(x + 22, y + 22, 3, 3);
    }
  }
  for (let y = 8; y < size; y += 64) {
    hCtx.fillStyle = '#303030';
    hCtx.fillRect(44, y, 60, 16);
    hCtx.fillRect(152, y, 60, 16);
    hCtx.fillStyle = '#b8b8b8';
    for (let vx = 0; vx < 54; vx += 6) {
      hCtx.fillRect(47 + vx, y + 3, 3, 10);
      hCtx.fillRect(155 + vx, y + 3, 3, 10);
    }
  }

  const src = hCtx.getImageData(0, 0, size, size).data;
  const hAt = (x: number, y: number) => src[((y & (size - 1)) * size + (x & (size - 1))) * 4] / 255;

  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;
  const dstImg = nCtx.createImageData(size, size);
  const dst = dstImg.data;
  const strength = 2.8;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (hAt(x - 1, y) - hAt(x + 1, y)) * strength;
      const dy = (hAt(x, y - 1) - hAt(x, y + 1)) * strength;
      const dz = 1.0;
      const inv = 1 / Math.hypot(dx, dy, dz);
      const idx = (y * size + x) * 4;
      dst[idx] = Math.round((dx * inv * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  nCtx.putImageData(dstImg, 0, 0);

  const tex = new THREE.CanvasTexture(nCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.needsUpdate = true;
  return tex;
}

export interface PlayerShipVisual {
  group: THREE.Group;
  /** True when the hull is the bundled GLB fighter (its flaps are hidden stand-ins). */
  fromGlb: boolean;
  /** Hull glow: weapon colour, invulnerability blink and the white hit flash (`flash`). */
  setTint: (hex: number, flash: boolean) => void;
  /** Engine plumes pivoting on their nozzles: scale.z stretches them. */
  leftFlame: THREE.Object3D;
  rightFlame: THREE.Object3D;
  leftFlap: THREE.Mesh;
  rightFlap: THREE.Mesh;
  shieldRing: THREE.Group;
  shieldMat: THREE.MeshBasicMaterial;
}

export interface BossShipVisual {
  group: THREE.Group;
  hullMat: THREE.MeshStandardMaterial;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  coreHalo: THREE.Mesh;
  innerCoreRing: THREE.Mesh;
  outerCoreRing: THREE.Mesh;
  leftMandible: THREE.Group;
  rightMandible: THREE.Group;
  radarDish: THREE.Group;
  leftTurretGroup: THREE.Group;
  rightTurretGroup: THREE.Group;
  leftTurretMat: THREE.MeshStandardMaterial;
  rightTurretMat: THREE.MeshStandardMaterial;
  laserBeam: THREE.Mesh;
  laserMat: THREE.MeshBasicMaterial;
  thrusterFlames: THREE.Mesh[];
}

export interface EnemyVisualEntry {
  group: THREE.Group;
  kind: EnemyKind;
  fromGlb: boolean;
  /** Accent glow per frame: `flash` while hit, else the kind's idle accent colour. */
  setAccent: (hex: number, flash: boolean) => void;
  rotor?: THREE.Object3D;
  /** The gun that turns on a standing hull (`rotation.x` is its bearing); without it the whole craft aims. */
  gun?: THREE.Object3D;
  /** Engine plumes pivoting on their nozzles (scale.z stretches them); the viewport flickers them. */
  flames: THREE.Object3D[];
  /** Wreck look: `heat` 0..1 is an orange ember glow, `char` 0..1 blackens the hull. */
  setBurn: (heat: number, char: number) => void;
  /** Per-craft smoothing state for heading and bank, owned by the viewport. */
  motion: EnemyMotionState;
}

/** Velocity measured from frame-to-frame motion (px/s), plus the smoothed heading and bank. */
export interface EnemyMotionState {
  primed: boolean;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  yaw: number;
  roll: number;
}

function newEnemyMotion(): EnemyMotionState {
  return { primed: false, prevX: 0, prevY: 0, vx: 0, vy: 0, yaw: 0, roll: 0 };
}

/**
 * Engine plume rooted on its nozzle at (x, y, z): a coloured cone with a white core trailing back
 * along +Z. Scaling the returned pivot's z stretches or shortens the plume without it leaving the
 * nozzle.
 */
export function buildEnginePlume(
  x: number,
  y: number,
  z: number,
  radius = 0.115,
  len = 0.66,
  color = 0x38bdf8
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(radius, len, 8),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 })
  );
  flame.rotation.x = Math.PI / 2; // tip (+Y) → +Z, the wide base sits on the nozzle
  flame.position.z = len / 2;
  const inner = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.52, len * 0.64, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  inner.position.y = -len * 0.12;
  flame.add(inner);
  pivot.add(flame);
  return pivot;
}

/** The player's fighter: the bundled GLB (statek_gracza) when loaded, else the procedural one. */
export function buildPlayerShip3D(): PlayerShipVisual {
  const craft = instantiateShmupGlb('shmup_player', 1.9);
  if (craft) {
    const group = new THREE.Group();
    group.add(craft.root);
    const nozzleZ = craft.size.z / 2 - 0.06;
    const leftFlame = buildEnginePlume(-0.13, 0.02, nozzleZ, 0.1, 0.56);
    const rightFlame = buildEnginePlume(0.13, 0.02, nozzleZ, 0.1, 0.56);
    group.add(leftFlame, rightFlame);
    // The GLB has no movable ailerons; the bank roll on the whole group carries the motion.
    const leftFlap = new THREE.Mesh();
    const rightFlap = new THREE.Mesh();
    leftFlap.visible = rightFlap.visible = false;
    group.add(leftFlap, rightFlap);
    const { shieldRing, shieldMat } = buildShieldDome();
    group.add(shieldRing);
    group.scale.setScalar(1.22);
    return {
      group,
      fromGlb: true,
      setTint: (hex, flash) => setCraftEmissive(craft.materials, hex, flash ? 0.6 : 0.08),
      leftFlame,
      rightFlame,
      leftFlap,
      rightFlap,
      shieldRing,
      shieldMat,
    };
  }
  return buildProceduralPlayerShip3D();
}

function buildProceduralPlayerShip3D(): PlayerShipVisual {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.8,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.5,
    roughness: 0.28,
    metalness: 0.68,
  });
  const cockpitMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.45,
    roughness: 0.08,
    metalness: 0.92,
    transparent: true,
    opacity: 0.9,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.34,
    metalness: 0.9,
  });

  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 1.32), hullMat);
  fuselage.position.set(0, 0.16, 0.06);
  group.add(fuselage);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 4), hullMat);
  nose.rotation.x = -Math.PI / 2;
  nose.rotation.y = Math.PI / 4;
  nose.position.set(0, 0.16, -0.78);
  group.add(nose);

  const pilotHelmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 8, 8),
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.6,
    })
  );
  pilotHelmet.position.set(0, 0.3, -0.02);
  group.add(pilotHelmet);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.58), cockpitMat);
  canopy.position.set(0, 0.33, -0.04);
  group.add(canopy);

  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.08, 0.52), hullMat);
  mainWing.position.set(0, 0.14, 0.28);
  group.add(mainWing);

  const leftFlap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.14), trimMat);
  leftFlap.position.set(-0.56, 0.14, 0.56);
  group.add(leftFlap);

  const rightFlap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.14), trimMat);
  rightFlap.position.set(0.56, 0.14, 0.56);
  group.add(rightFlap);

  for (const side of [-1, 1]) {
    const canard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.22), trimMat);
    canard.position.set(side * 0.46, 0.16, -0.22);
    canard.rotation.y = side * 0.35;
    group.add(canard);

    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.42), darkMetal);
    intake.position.set(side * 0.32, 0.17, -0.04);
    group.add(intake);

    const wingTip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.66), trimMat);
    wingTip.position.set(side * 0.9, 0.16, 0.32);
    group.add(wingTip);

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.42), trimMat);
    tailFin.position.set(side * 0.34, 0.34, 0.54);
    tailFin.rotation.z = -side * 0.24;
    group.add(tailFin);

    const gunPod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.66, 8), darkMetal);
    gunPod.rotation.x = Math.PI / 2;
    gunPod.position.set(side * 0.48, 0.1, -0.16);
    group.add(gunPod);

    const engineNacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.145, 0.54, 10), darkMetal);
    engineNacelle.rotation.x = Math.PI / 2;
    engineNacelle.position.set(side * 0.25, 0.14, 0.64);
    group.add(engineNacelle);
  }

  const leftFlame = buildEnginePlume(-0.25, 0.14, 0.83, 0.115, 0.66);
  const rightFlame = buildEnginePlume(0.25, 0.14, 0.83, 0.115, 0.66);
  group.add(leftFlame, rightFlame);

  const { shieldRing, shieldMat } = buildShieldDome();
  group.add(shieldRing);
  group.scale.setScalar(1.22);

  return {
    group,
    fromGlb: false,
    setTint: (hex) => hullMat.emissive.setHex(hex),
    leftFlame,
    rightFlame,
    leftFlap,
    rightFlap,
    shieldRing,
    shieldMat,
  };
}

/** Glowing cyan hexagonal geodesic dome shield around the player's fighter. */
function buildShieldDome(): { shieldRing: THREE.Group; shieldMat: THREE.MeshBasicMaterial } {
  // Concept-Art Glowing Cyan Hexagonal Geodesic Dome Shield
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shieldRing = new THREE.Group();
  shieldRing.rotation.x = -Math.PI / 2;
  shieldRing.position.y = 0.08;

  const baseHex = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.3, 6), shieldMat);
  shieldRing.add(baseHex);

  const domeShell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.26, 1),
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  domeShell.scale.set(1.0, 1.0, 0.78);
  domeShell.position.z = 0.25;
  shieldRing.add(domeShell);

  const domeWire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.26, 1),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  domeWire.scale.set(1.02, 1.02, 0.8);
  domeWire.position.z = 0.25;
  shieldRing.add(domeWire);

  const codeBarMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.8,
  });
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const codeBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.04), codeBarMat);
    codeBar.position.set(
      Math.cos(angle) * 1.38,
      Math.sin(angle) * 1.38,
      0.35 + (i % 2) * 0.22
    );
    shieldRing.add(codeBar);
  }
  return { shieldRing, shieldMat };
}

/**
 * Enemies with a bundled GLB: purple_spaceship (interceptor), bombowiec (heavy), and the tank,
 * square turret, cruiser and stage guardian generated from drawings. Lengths keep the procedural craft's proportions to the engine's hit radii.
 */
interface EnemyGlbSpec {
  slot: GlbTargetSlot;
  length: number;
  rollY: number;
  /** a model of its own that takes over once it is loaded (nose along +Y) */
  own?: GlbTargetSlot;
  ownRollY?: number;
  /** generated from a drawing: its texture is graded for the shooter's light (an `own` model always is) */
  drawn?: boolean;
  /** where the traversing gun sits on the model (on `own` when there is one) */
  gun?: GunCut | GunParts;
  /** the `own` model needs no grading, and burns and flashes in this colour */
  ownLight?: number;
  /** hull colour multiplier and a standing glow that set a guardian apart from the craft it borrows */
  tint?: number;
  glow?: { color: number; intensity: number };
}

const ENEMY_GLB: Partial<Record<EnemyKind, EnemyGlbSpec>> = {
  scout: { slot: 'shmup_scout', length: 1.1, rollY: 0 },
  carrier: { slot: 'shmup_carrier', length: 1.7, rollY: 0 },
  // modelled with its top facing +X: roll it a quarter turn so the canopy faces the camera
  interceptor: { slot: 'shmup_interceptor', length: 1.55, rollY: -Math.PI / 2 },
  heavy: { slot: 'shmup_heavy', length: 2.0, rollY: 0 },
  turret: {
    slot: 'shmup_turret',
    length: 1.6,
    rollY: -Math.PI / 2,
    drawn: true,
    gun: { pivotY: 0.4, pivotZ: 0, reach: 0.23, minUp: 0.08, barrelHalfWidth: 0.08 },
  },
  // five separate parts, top facing +Z
  battery: {
    slot: 'shmup_battery',
    length: 1.9,
    rollY: 0,
    drawn: true,
    gun: { nodes: ['tripo_part_1', 'tripo_part_2', 'tripo_part_4'], pivotX: 0, pivotY: 0.42 },
  },
  cruiser: { slot: 'shmup_cruiser', length: 2.2, rollY: -Math.PI / 2, drawn: true },
  // The stage guardians borrow the bomber and the interceptor, enlarged, until they get their own
  guardian: {
    slot: 'shmup_heavy',
    own: 'shmup_guardian',
    ownRollY: -Math.PI / 2,
    gun: { pivotY: 0.42, pivotZ: 0, reach: 0.27, minUp: 0.03, barrelHalfWidth: 0.09 },
    length: 4.3,
    rollY: 0,
    tint: 0x9fc4d8,
    glow: { color: 0x0e7490, intensity: 0.34 },
  },
  hunter: {
    slot: 'shmup_interceptor',
    own: 'shmup_hunter',
    ownRollY: -Math.PI / 2,
    ownLight: 0x38bdf8,
    length: 3.0,
    rollY: -Math.PI / 2,
    tint: 0xffb09a,
    glow: { color: 0xb91c1c, intensity: 0.32 },
  },
};

/** the square turret that stands in for every other tank */
const BUNKER_GLB: EnemyGlbSpec = {
  slot: 'shmup_bunker',
  length: 1.5,
  rollY: -Math.PI / 2,
  drawn: true,
  gun: { pivotY: 0.425, pivotZ: 0, reach: 0.3, minUp: 0, barrelHalfWidth: 0.18 },
};

/** one graded copy per texture and light hue, shared by every enemy that wears it */
const graded = new WeakMap<THREE.Texture, Map<number | null, THREE.Texture>>();

/** `size` caps the copy: an enemy covers a hundred pixels or so, a guardian three times that. */
function gradeDrawnTextures(materials: THREE.MeshStandardMaterial[], hue: number | null, size: number) {
  for (const material of materials) {
    const map = material.map;
    const image = map?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
    if (!map || !image) continue;
    let byHue = graded.get(map);
    if (!byHue) graded.set(map, (byHue = new Map()));
    let copy = byHue.get(hue);
    if (!copy) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(size, image.width);
      canvas.height = Math.min(size, image.height);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) continue;
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      gradeDrawnTexels(pixels.data, hue);
      ctx.putImageData(pixels, 0, 0);
      copy = map.clone();
      copy.source = new THREE.Source(canvas);
      copy.needsUpdate = true;
      byHue.set(hue, copy);
    }
    material.map = copy;
  }
}

const WRECK_EMBER = 0xff5a1f;

/**
 * Nozzles of the GLB craft, measured off the models' tails: x and y as fractions of the
 * recentred craft's width and height. The interceptor has twin engines either side of its keel,
 * the bomber a pair on its upper rear deck. Colours follow each kind's accent.
 */
const ENEMY_NOZZLES: Partial<
  Record<EnemyKind, { color: number; radius: number; len: number; at: ReadonlyArray<[number, number]> }>
> = {
  scout: { color: 0xf97316, radius: 0.08, len: 0.5, at: [[0, 0]] },
  carrier: { color: 0xfde047, radius: 0.08, len: 0.45, at: [[-0.11, 0.15], [0.11, 0.15]] },
  interceptor: { color: 0xe879f9, radius: 0.085, len: 0.6, at: [[-0.087, 0], [0.087, 0]] },
  heavy: { color: 0xf97316, radius: 0.1, len: 0.66, at: [[-0.085, 0.3], [0.085, 0.3]] },
  cruiser: { color: 0x86efac, radius: 0.09, len: 0.6, at: [[-0.067, 0], [0.067, 0]] },
  guardian: { color: 0x22d3ee, radius: 0.21, len: 1.3, at: [[-0.085, 0.3], [0.085, 0.3]] },
  hunter: { color: 0xff5a3d, radius: 0.16, len: 1.25, at: [[-0.087, 0], [0.087, 0]] },
};

/** Darkens hull colours toward char and lights an ember glow; remembers the originals. */
function makeBurner(materials: THREE.MeshStandardMaterial[], emberScale = 0.9) {
  const base = materials.map((m) => m.color.clone());
  return (heat: number, char: number) => {
    const k = 1 - 0.6 * Math.max(0, Math.min(1, char));
    materials.forEach((m, i) => {
      m.color.copy(base[i]).multiplyScalar(k);
      m.emissive.setHex(WRECK_EMBER);
      m.emissiveIntensity = Math.max(0, heat) * emberScale;
    });
  };
}

const detach = (root: THREE.Object3D, gun: GunCut | GunParts) =>
  'nodes' in gun ? detachGunParts(root, gun) : detachGun(root, gun);

export function buildEnemyMesh3D(kind: EnemyKind, look?: EnemyLook): EnemyVisualEntry {
  // the square turret needs its own file; without it the tank takes its place
  const spec = look?.bunker && hasCustomGlbSlot(BUNKER_GLB.slot) ? BUNKER_GLB : ENEMY_GLB[kind];
  const own = spec?.own ? instantiateShmupGlb(spec.own, spec.length, spec.ownRollY) : null;
  const craft = own ?? (spec ? instantiateShmupGlb(spec.slot, spec.length, spec.rollY) : null);
  if (spec && craft) {
    // tint and standing glow disguise a borrowed hull; a craft of its own is shown as made
    const glow = (!own && spec.glow) || { color: 0x000000, intensity: 0 };
    if (!own && spec.tint !== undefined) for (const m of craft.materials) m.color.multiply(new THREE.Color(spec.tint));
    setCraftEmissive(craft.materials, glow.color, glow.intensity);
    if ((own && !spec.ownLight) || spec.drawn) gradeDrawnTextures(craft.materials, look?.lightHue ?? null, own ? 1024 : 512);
    const gun = spec.gun && (own || !spec.own) ? detach(craft.root, spec.gun) : null;
    const group = new THREE.Group();
    // Enemies fly down the screen (+Z) and turrets aim their +Z at the player.
    craft.root.rotation.y = Math.PI;
    group.add(craft.root);
    // Plumes live in the craft's own frame (tail at +Z), so they turn with it.
    const flames: THREE.Object3D[] = [];
    // a guardian's own gate fortress has no engines
    const nozzles = own && kind === 'guardian' ? undefined : ENEMY_NOZZLES[kind];
    if (nozzles) {
      const z = craft.size.z * 0.47;
      for (const [fx, fy] of nozzles.at) {
        const plume = buildEnginePlume(
          fx * craft.size.x,
          fy * craft.size.y,
          z,
          nozzles.radius,
          nozzles.len,
          (own && spec.ownLight) || nozzles.color
        );
        craft.root.add(plume);
        flames.push(plume);
      }
    }
    return {
      group,
      kind,
      fromGlb: true,
      gun: gun ?? undefined,
      // a guardian is under fire all the time: it brightens in its own colour, a white flash would hide the model
      setAccent: (hex, flash) => {
        if (!spec.glow) return setCraftEmissive(craft.materials, flash ? hex : 0x000000, flash ? 0.65 : 0);
        const lit = flash ? spec.glow.intensity * 2.4 : glow.intensity;
        setCraftEmissive(craft.materials, flash ? (own && spec.ownLight) || spec.glow.color : glow.color, lit);
      },
      flames,
      setBurn: makeBurner(craft.materials),
      motion: newEnemyMotion(),
    };
  }
  return buildProceduralEnemyMesh3D(kind);
}

function buildProceduralEnemyMesh3D(kind: EnemyKind): EnemyVisualEntry {
  const group = new THREE.Group();

  const colorMap: Record<EnemyKind, { body: number; accent: number }> = {
    scout: { body: 0x475569, accent: 0xf97316 },
    interceptor: { body: 0x312e81, accent: 0xe879f9 },
    turret: { body: 0x334155, accent: 0xef4444 },
    battery: { body: 0x3b3f2c, accent: 0xa855f7 },
    heavy: { body: 0x3f2e24, accent: 0xf59e0b },
    carrier: { body: 0x991b1b, accent: 0xfde047 },
    cruiser: { body: 0x1e293b, accent: 0xea580c },
    guardian: { body: 0x23414d, accent: 0x22d3ee },
    hunter: { body: 0x4a1d1d, accent: 0xff5a3d },
  };

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorMap[kind].body,
    roughness: 0.3,
    metalness: 0.82,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: colorMap[kind].accent,
    emissive: colorMap[kind].accent,
    emissiveIntensity: 1.55,
    roughness: 0.22,
    metalness: 0.78,
  });

  let rotor: THREE.Object3D | undefined;

  // The guardians' stand-ins are the bomber's and the interceptor's hulls, enlarged
  const shape =
    kind === 'guardian' ? 'heavy' : kind === 'hunter' ? 'interceptor' : kind === 'battery' ? 'turret' : kind;
  if (shape !== kind) group.scale.setScalar(kind === 'battery' ? 1.18 : 2.05);
  if (shape === 'scout') {
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.98, 5), bodyMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 0.12;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.38), bodyMat);
    wing.position.z = -0.1;
    const finL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.36), accentMat);
    finL.position.set(-0.56, 0.1, -0.12);
    const finR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.36), accentMat);
    finR.position.set(0.56, 0.1, -0.12);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), accentMat);
    core.position.y = 0.14;
    rotor = core;
    group.add(nose, wing, finL, finR, core);
  } else if (shape === 'interceptor') {
    const dart = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.35, 4), bodyMat);
    dart.rotation.x = Math.PI / 2;
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.07, 0.42), accentMat);
    wingL.position.set(-0.42, 0, -0.15);
    wingL.rotation.y = 0.42;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.07, 0.42), accentMat);
    wingR.position.set(0.42, 0, -0.15);
    wingR.rotation.y = -0.42;
    const spinner = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 8, 16), accentMat);
    spinner.rotation.x = Math.PI / 2;
    spinner.position.set(0, 0.14, -0.2);
    rotor = spinner;
    group.add(dart, wingL, wingR, spinner);
  } else if (shape === 'turret') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.72, 0.34, 8), bodyMat);
    const dome = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), accentMat);
    dome.position.y = 0.26;
    rotor = dome;
    const barrelL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.68, 8), bodyMat);
    barrelL.rotation.x = Math.PI / 2;
    barrelL.position.set(-0.14, 0.2, 0.44);
    const barrelR = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.68, 8), bodyMat);
    barrelR.rotation.x = Math.PI / 2;
    barrelR.position.set(0.14, 0.2, 0.44);
    group.add(base, dome, barrelL, barrelR);
  } else if (shape === 'carrier') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.38, 1.28), bodyMat);
    const finL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.92), accentMat);
    finL.position.set(-0.64, 0, 0);
    const finR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.92), accentMat);
    finR.position.set(0.64, 0, 0);
    const dishGroup = new THREE.Group();
    dishGroup.position.set(0, 0.34, 0);
    dishGroup.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), accentMat));
    const radarBar = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.14), accentMat);
    radarBar.position.y = 0.18;
    dishGroup.add(radarBar);
    rotor = dishGroup;
    group.add(hull, finL, finR, dishGroup);
  } else if (shape === 'heavy') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.36, 1.18), bodyMat);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.26, 0.56), accentMat);
    bridge.position.y = 0.26;
    const podL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.38, 8), bodyMat);
    podL.rotation.x = Math.PI / 2;
    podL.position.set(-0.84, 0, 0.15);
    const podR = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.38, 8), bodyMat);
    podR.rotation.x = Math.PI / 2;
    podR.position.set(0.84, 0, 0.15);
    const turbine = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), accentMat);
    turbine.position.set(0, 0.46, 0);
    rotor = turbine;
    group.add(hull, bridge, podL, podR, turbine);
  } else {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.46, 1.92), bodyMat);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.22, 0.96), bodyMat);
    wings.position.z = -0.15;
    const reactorGroup = new THREE.Group();
    reactorGroup.position.set(0, 0.36, 0.1);
    reactorGroup.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), accentMat));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.05, 8, 24), accentMat);
    ring.rotation.x = Math.PI / 2;
    reactorGroup.add(ring);
    rotor = reactorGroup;
    const prow = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.92, 4), bodyMat);
    prow.rotation.x = Math.PI / 2;
    prow.position.z = 1.36;
    group.add(hull, wings, reactorGroup, prow);
  }

  // Plumes where the stand-in hulls have engines (they fly nose +Z, so tails point -Z): the rig is
  // turned half a circle so each plume trails out of the back.
  const flames: THREE.Object3D[] = [];
  const nozzleSpots: Partial<Record<EnemyKind, { at: Array<[number, number, number]>; r: number; len: number }>> = {
    scout: { at: [[0, 0, 0.3]], r: 0.09, len: 0.42 },
    interceptor: { at: [[0, 0, 0.66]], r: 0.09, len: 0.44 },
    heavy: { at: [[-0.84, 0, 0.53], [0.84, 0, 0.53]], r: 0.13, len: 0.5 },
  };
  const spots = nozzleSpots[shape];
  if (spots) {
    const rig = new THREE.Group();
    rig.rotation.y = Math.PI;
    for (const [x, y, z] of spots.at) {
      const plume = buildEnginePlume(x, y, z, spots.r, spots.len, colorMap[kind].accent);
      rig.add(plume);
      flames.push(plume);
    }
    group.add(rig);
  }
  const burnBody = makeBurner([bodyMat]);
  const accentBase = accentMat.color.clone();
  let burning = false;

  return {
    group,
    kind,
    fromGlb: false,
    setAccent: (hex) => {
      if (!burning) accentMat.emissive.setHex(hex);
    },
    flames,
    setBurn: (heat, char) => {
      burning = true;
      burnBody(heat, char);
      accentMat.color.copy(accentBase).multiplyScalar(1 - 0.6 * char);
      accentMat.emissive.setHex(WRECK_EMBER);
      accentMat.emissiveIntensity = 1.55 * heat;
    },
    rotor,
    motion: newEnemyMotion(),
  };
}

/**
 * Builds WITEK-OMEGA in Three.js matching the Cyberspace Concept Art:
 * A Colossal Low-Poly Faceted Crimson-Orange Humanoid Cyber-Titan emerging from a glowing
 * diamond/square CPU core monolith with wireframe orange-red edges, jagged shoulder spikes,
 * angular faceted head with glowing eyes, exposed heart reactor, and outstretched clawed arms.
 */
export function buildWitekBossShip3D(): BossShipVisual {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x9a3412,
    emissiveIntensity: 0.78,
    roughness: 0.28,
    metalness: 0.65,
    flatShading: true,
  });
  const armorPlateMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0x450a0a,
    emissiveIntensity: 0.55,
    roughness: 0.32,
    metalness: 0.78,
    flatShading: true,
  });
  const rustTrimMat = new THREE.MeshStandardMaterial({
    color: 0xff5522,
    emissive: 0xf97316,
    emissiveIntensity: 1.85,
    roughness: 0.18,
    metalness: 0.72,
    flatShading: true,
  });
  const wireEdgeMat = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    wireframe: true,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // 1. Glowing Diamond/Square CPU Core Monolith Platform
  const cpuBase = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.42, 5.2), armorPlateMat);
  cpuBase.position.set(0, -0.1, -0.1);
  cpuBase.rotation.y = Math.PI / 4;
  group.add(cpuBase);

  const cpuFrame = new THREE.Mesh(new THREE.BoxGeometry(6.15, 0.46, 5.55), wireEdgeMat);
  cpuFrame.position.copy(cpuBase.position);
  cpuFrame.rotation.y = Math.PI / 4;
  group.add(cpuFrame);

  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const pinH = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 6.4), rustTrimMat);
    pinH.position.set(i * 0.75, 0.08, -0.1);
    group.add(pinH);
    const pinW = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 0.18), rustTrimMat);
    pinW.position.set(0, 0.08, -0.1 + i * 0.65);
    group.add(pinW);
  }

  // 2. Colossal Low-Poly Faceted Humanoid Upper Torso & Ribcage
  const lowerTorso = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.35, 1.35, 7), hullMat);
  lowerTorso.position.set(0, 0.65, -0.2);
  group.add(lowerTorso);

  const chestTorso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 0), hullMat);
  chestTorso.scale.set(1.38, 0.88, 0.92);
  chestTorso.position.set(0, 1.45, -0.25);
  group.add(chestTorso);

  const chestWire = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 0), wireEdgeMat);
  chestWire.scale.set(1.4, 0.9, 0.94);
  chestWire.position.copy(chestTorso.position);
  group.add(chestWire);

  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), hullMat);
    pauldron.scale.set(1.35, 0.85, 0.95);
    pauldron.position.set(side * 2.55, 1.65, -0.3);
    pauldron.rotation.z = -side * 0.32;
    group.add(pauldron);

    const pauldronWire = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), wireEdgeMat);
    pauldronWire.scale.set(1.38, 0.88, 0.98);
    pauldronWire.position.copy(pauldron.position);
    pauldronWire.rotation.copy(pauldron.rotation);
    group.add(pauldronWire);

    for (let s = 0; s < 3; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.45 + s * 0.25, 4), rustTrimMat);
      spike.position.set(side * (2.1 + s * 0.55), 2.15 + s * 0.12, -0.55 - s * 0.15);
      spike.rotation.z = -side * (0.38 + s * 0.16);
      spike.rotation.x = -0.25;
      group.add(spike);
    }
  }

  // 3. Faceted Low-Poly Humanoid Cyber-Head + Glowing Eyes & Crown Spikes
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.38, -0.05);
  group.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.IcosahedronGeometry(0.96, 1), hullMat);
  cranium.scale.set(0.92, 1.15, 0.98);
  headGroup.add(cranium);

  const craniumWire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.96, 1), wireEdgeMat);
  craniumWire.scale.set(0.94, 1.17, 1.0);
  headGroup.add(craniumWire);

  const jawPlate = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.85, 5), armorPlateMat);
  jawPlate.rotation.x = Math.PI;
  jawPlate.position.set(0, -0.45, 0.25);
  headGroup.add(jawPlate);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.18), eyeMat);
    eye.position.set(side * 0.34, 0.12, 0.82);
    eye.rotation.z = -side * 0.24;
    headGroup.add(eye);
  }

  const radarDish = new THREE.Group();
  radarDish.position.set(0, 2.55, -0.55);
  const crownHalo = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.06, 8, 16), rustTrimMat);
  crownHalo.rotation.x = Math.PI / 2;
  radarDish.add(crownHalo);
  radarDish.add(new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.1), rustTrimMat));
  group.add(radarDish);

  // 4. Articulated Inner Energy Claws / Mandibles
  const buildMandible = (side: -1 | 1) => {
    const mg = new THREE.Group();
    mg.position.set(side * 1.65, 1.05, 0.35);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 1.85, 6), hullMat);
    upperArm.rotation.x = Math.PI / 2;
    upperArm.position.set(0, 0, 0.85);
    mg.add(upperArm);

    const armWire = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.36, 1.86, 6), wireEdgeMat);
    armWire.rotation.x = Math.PI / 2;
    armWire.position.copy(upperArm.position);
    mg.add(armWire);

    const clawTip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.05, 4), rustTrimMat);
    clawTip.rotation.x = Math.PI / 2;
    clawTip.position.set(-side * 0.14, 0, 2.15);
    mg.add(clawTip);

    group.add(mg);
    return mg;
  };
  const leftMandible = buildMandible(-1);
  const rightMandible = buildMandible(1);

  // 5. Exposed Central Omega Chest Reactor Core + Multi-Axis Gyroscope Rings
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xf97316,
    emissiveIntensity: 2.8,
    roughness: 0.12,
    metalness: 0.92,
  });
  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), coreMat);
  coreMesh.position.set(0, 1.25, 0.88);
  group.add(coreMesh);

  const coreHalo = new THREE.Mesh(
    new THREE.TorusGeometry(1.25, 0.06, 10, 28),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88 })
  );
  coreHalo.rotation.x = Math.PI / 2;
  coreHalo.position.set(0, 1.25, 0.88);
  group.add(coreHalo);

  const innerCoreRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.0, 0.045, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.84 })
  );
  innerCoreRing.position.set(0, 1.25, 0.88);
  group.add(innerCoreRing);

  const outerCoreRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.48, 0.05, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xea580c, transparent: true, opacity: 0.74 })
  );
  outerCoreRing.position.set(0, 1.25, 0.88);
  group.add(outerCoreRing);

  // 6. Outstretched Faceted Cyber-Gauntlet Hands (Turrets at X = ±3.76)
  const buildTurretPod = (side: -1 | 1) => {
    const tg = new THREE.Group();
    const tMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xea580c,
      emissiveIntensity: 1.15,
      roughness: 0.26,
      metalness: 0.8,
      flatShading: true,
    });

    const armBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 1.65, 6), armorPlateMat);
    armBridge.rotation.z = side * 1.15;
    armBridge.position.set(-side * 0.85, 1.05, -0.45);
    tg.add(armBridge);

    const palm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 0), tMat);
    palm.position.y = 0.75;
    tg.add(palm);
    const palmWire = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6, 0), wireEdgeMat);
    palmWire.position.y = 0.75;
    tg.add(palmWire);

    for (let f = -1.5; f <= 1.5; f += 1) {
      const finger = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.18, 4), rustTrimMat);
      finger.rotation.x = Math.PI / 2 + 0.15;
      finger.rotation.z = -f * 0.18;
      finger.position.set(f * 0.24, 0.72 + Math.abs(f) * 0.06, 0.95);
      tg.add(finger);
    }

    const palmOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), rustTrimMat);
    palmOrb.position.set(0, 0.92, 0.55);
    tg.add(palmOrb);

    tg.position.set(side * 3.76, 0, 0.82);
    group.add(tg);
    return { tg, tMat };
  };

  const leftBuilt = buildTurretPod(-1);
  const rightBuilt = buildTurretPod(1);

  // 7. Rear Thrusters
  const thrusterFlames: THREE.Mesh[] = [];
  const thrusterMat = new THREE.MeshBasicMaterial({
    color: 0xff5522,
    transparent: true,
    opacity: 0.88,
  });
  for (const tx of [-2.3, -0.9, 0.9, 2.3]) {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.62, 6), armorPlateMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(tx, 0.58, -1.95);
    group.add(nozzle);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.55, 6), thrusterMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(tx, 0.58, -2.92);
    group.add(flame);
    thrusterFlames.push(flame);
  }

  // 8. Volumetric Mega Laser Beam
  const laserMat = new THREE.MeshBasicMaterial({
    color: 0xff5522,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const laserBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.68, 26, 14), laserMat);
  laserBeam.rotation.x = Math.PI / 2;
  laserBeam.position.set(0, 0.72, 14.5);
  laserBeam.visible = false;
  group.add(laserBeam);

  return {
    group,
    hullMat,
    coreMesh,
    coreMat,
    coreHalo,
    innerCoreRing,
    outerCoreRing,
    leftMandible,
    rightMandible,
    radarDish,
    leftTurretGroup: leftBuilt.tg,
    rightTurretGroup: rightBuilt.tg,
    leftTurretMat: leftBuilt.tMat,
    rightTurretMat: rightBuilt.tMat,
    laserBeam,
    laserMat,
    thrusterFlames,
  };
}

export interface BossMechVisual {
  group: THREE.Group;
  hullMat: THREE.MeshStandardMaterial;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  coreHalo: THREE.Mesh;
  eyeMat: THREE.MeshBasicMaterial;
  /** yaw pivot of the back-mounted heavy cannon (rotation.y aims it) */
  cannonPivot: THREE.Group;
  cannonGlowMat: THREE.MeshBasicMaterial;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  thrusterFlames: THREE.Mesh[];
}

/**
 * WITEK-OMEGA's phase 2/3 mech form, built in the same faceted crimson-orange language as the
 * battleship. It is laid out for the shooter's near top-down camera: −Z is „up” on screen (head),
 * +Z points at the player (feet and claws), +Y faces the camera (chest, core, cannon on top).
 * The heavy cannon sits on the right shoulder; its muzzle matches the engine's cannon origin.
 */
export function buildWitekMech3D(): BossMechVisual {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.8,
    roughness: 0.3,
    metalness: 0.68,
    flatShading: true,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0x450a0a,
    emissiveIntensity: 0.55,
    roughness: 0.34,
    metalness: 0.78,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xff5522,
    emissive: 0xf97316,
    emissiveIntensity: 1.85,
    roughness: 0.18,
    metalness: 0.72,
    flatShading: true,
  });
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    wireframe: true,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const withWire = (mesh: THREE.Mesh, grow = 1.04) => {
    const wire = new THREE.Mesh(mesh.geometry, wireMat);
    wire.scale.copy(mesh.scale).multiplyScalar(grow);
    wire.position.copy(mesh.position);
    wire.rotation.copy(mesh.rotation);
    return wire;
  };

  // Pelvis + torso (chest faces the camera)
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 0.9), armorMat);
  pelvis.position.set(0, 0.6, 0.85);
  group.add(pelvis);

  const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2, 0), hullMat);
  torso.scale.set(1.25, 0.8, 1.05);
  torso.position.set(0, 1.1, -0.35);
  group.add(torso, withWire(torso));

  // Head with a V visor
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), hullMat);
  head.scale.set(0.95, 0.9, 1.1);
  head.position.set(0, 1.5, -1.75);
  group.add(head, withWire(head));
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.12), eyeMat);
    eye.position.set(side * 0.2, 1.98, -1.68);
    eye.rotation.y = side * 0.35;
    group.add(eye);
  }
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 4), trimMat);
    horn.rotation.x = -Math.PI / 2;
    horn.rotation.z = side * 0.35;
    horn.position.set(side * 0.38, 1.6, -2.35);
    group.add(horn);
  }

  // Chest reactor core
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xe879f9,
    emissiveIntensity: 2.8,
    roughness: 0.12,
    metalness: 0.92,
  });
  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), coreMat);
  coreMesh.position.set(0, 2.0, -0.3);
  group.add(coreMesh);
  const coreHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.78, 0.05, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 })
  );
  coreHalo.rotation.x = Math.PI / 2;
  coreHalo.position.copy(coreMesh.position);
  group.add(coreHalo);

  // Shoulders, arms and claws (reaching toward the player)
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 1.65, 1.15, -0.85);
    const pauldron = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), hullMat);
    pauldron.scale.set(1.2, 0.9, 1.0);
    arm.add(pauldron, withWire(pauldron));
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 1.4, 6), armorMat);
    upper.rotation.x = Math.PI / 2;
    upper.position.set(side * 0.35, -0.1, 0.85);
    arm.add(upper);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 1.2, 6), hullMat);
    fore.rotation.x = Math.PI / 2;
    fore.position.set(side * 0.45, 0, 1.95);
    arm.add(fore, withWire(fore));
    for (let f = -1; f <= 1; f++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.75, 4), trimMat);
      claw.rotation.x = Math.PI / 2;
      claw.rotation.z = f * 0.3;
      claw.position.set(side * 0.45 + f * 0.2, 0, 2.85);
      arm.add(claw);
    }
    group.add(arm);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Legs with hover-jet feet
  const thrusterFlames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff5522, transparent: true, opacity: 0.85 });
  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.62, 0.45, 1.2);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 1.0), hullMat);
    thigh.position.set(side * 0.08, 0, 0.45);
    leg.add(thigh, withWire(thigh));
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.66, 0.95), armorMat);
    shin.position.set(side * 0.15, 0, 1.35);
    leg.add(shin);
    const foot = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.55, 4), trimMat);
    foot.rotation.x = Math.PI / 2;
    foot.position.set(side * 0.15, 0, 1.95);
    leg.add(foot);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.1, 6), flameMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(side * 0.15, -0.1, 2.75);
    leg.add(flame);
    thrusterFlames.push(flame);
    group.add(leg);
    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Back-mounted heavy cannon over the right shoulder. Engine muzzle offset: (+30 px, +26 px)
  // from the boss centre = (+0.88, +0.76) scene units with the shooter's 1/34 scale.
  const cannonPivot = new THREE.Group();
  cannonPivot.position.set(0.88, 2.55, -1.3);
  const breech = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.7, 1.1), armorMat);
  cannonPivot.add(breech, withWire(breech));
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 1.9, 8), hullMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0, 1.25);
  cannonPivot.add(barrel, withWire(barrel));
  for (const z of [0.7, 1.3, 1.9]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.1), trimMat);
    fin.position.set(0, 0, z);
    cannonPivot.add(fin);
  }
  const cannonGlowMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.2,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const muzzleGlow = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), cannonGlowMat);
  muzzleGlow.position.set(0, 0, 2.25);
  cannonPivot.add(muzzleGlow);
  group.add(cannonPivot);

  return {
    group,
    hullMat,
    coreMesh,
    coreMat,
    coreHalo,
    eyeMat,
    cannonPivot,
    cannonGlowMat,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    thrusterFlames,
  };
}
