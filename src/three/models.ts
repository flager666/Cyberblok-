import * as THREE from 'three';
import type { ActNumber, MapInteractable, StoryFlags } from '../game/types';
import { applyToonAndOutlines } from './celStyle';
import {
  hasCustomGlbSlot,
  instantiateCustomGlb,
  type CustomGlbAnimator,
  type GlbTargetSlot,
} from './customGlbRegistry';
import { getPrintoutMaterial } from './kit/interiorDetail';
import { PlayerBody } from './playerBody';
import { buildVentGrate } from './floorVent';
import { buildFlagerFace, flagerVisorOff, wearOnHead } from './flagerFace';
import { buildFlagerDesk, buildStall, buildStoryProp, FLAGER_SEAT, placeModel, PROJECTOR_TOP } from './storyProps';
import type { TextureBank } from './textures';

export interface CharacterRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  torsoBaseY: number;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  hoodMesh: THREE.Mesh;
  cigEmber: THREE.Object3D;
  cigSmokePoints: THREE.Points;
  cigSmokePhases: Float32Array;
  isCustomGlb?: boolean;
  animator?: CustomGlbAnimator;
  /** Feet on the ground, head and shoulders ahead of the turn (skinned model only). */
  body?: PlayerBody;
}

export function createContactShadow(radius: number, shadowTex: THREE.Texture): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 22), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.018;
  return mesh;
}

/**
 * High-detail articulated 3D netrunner character rig for Fagatka in Three.js:
 * - Hip, Knee (shin), Shoulder, Elbow (forearm), Torso (torsoBaseY = 0.56) & Head pivots
 * - Concept art brown leather jacket over grey t-shirt, olive cargo pants with pocket wires,
 *   corrugated neural collar hose with cyan telemetry screen, messy dark hair, tired eyes,
 *   lit cigarette with rising smoke particles, and comic-book cel-shading + BackSide ink outline.
 */
export function buildFagatkaCharacter(
  tex: TextureBank,
  hasJacket: boolean,
  isBleedingNeck = false
): CharacterRig {
  // The game opens with Fagatka in underwear; the jacket pickup in Capsule 4A dresses her.
  const customPlayer =
    (!hasJacket && hasCustomGlbSlot('player_underwear')
      ? instantiateCustomGlb('player_underwear', tex)
      : null) ?? instantiateCustomGlb('player', tex);
  if (customPlayer) {
    const group = new THREE.Group();
    group.add(createContactShadow(Math.max(0.42, customPlayer.footprintRadius), tex.contactShadow));

    const bodyPivot = new THREE.Group();
    bodyPivot.add(customPlayer.root);
    group.add(bodyPivot);

    const dummySmokeGeo = new THREE.BufferGeometry();
    dummySmokeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
    dummySmokeGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(3), 3));
    const cigSmokePoints = new THREE.Points(
      dummySmokeGeo,
      new THREE.PointsMaterial({ visible: false })
    );
    const hoodMesh = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ visible: false })
    );

    return {
      group,
      bodyPivot,
      torsoGroup: new THREE.Group(),
      torsoBaseY: 0.56,
      headGroup: new THREE.Group(),
      leftLeg: new THREE.Group(),
      rightLeg: new THREE.Group(),
      leftShin: new THREE.Group(),
      rightShin: new THREE.Group(),
      leftArm: new THREE.Group(),
      rightArm: new THREE.Group(),
      leftForearm: new THREE.Group(),
      rightForearm: new THREE.Group(),
      hoodMesh,
      cigEmber: new THREE.Object3D(),
      cigSmokePoints,
      cigSmokePhases: new Float32Array(0),
      isCustomGlb: true,
      animator: customPlayer.animator,
      body: PlayerBody.create(bodyPivot, customPlayer.root) ?? undefined,
    };
  }

  const group = new THREE.Group();
  group.add(createContactShadow(0.48, tex.contactShadow));

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x33261d,
    roughness: 0.72,
    metalness: 0.22,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x48503a,
    roughness: 0.86,
    metalness: 0.06,
  });
  const hoodieMat = new THREE.MeshStandardMaterial({
    color: hasJacket ? 0x423022 : 0x64748b,
    roughness: hasJacket ? 0.56 : 0.78,
    metalness: hasJacket ? 0.22 : 0.08,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0x6e7681,
    roughness: 0.85,
    metalness: 0.05,
  });
  const armorPadMat = new THREE.MeshStandardMaterial({
    color: 0x242c35,
    roughness: 0.45,
    metalness: 0.68,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.5,
  });
  const amberLedMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xdcb69a,
    roughness: 0.58,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1a1512,
    roughness: 0.88,
    metalness: 0.05,
  });

  const buildLeg = (side: -1 | 1) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * 0.115, 0.56, 0);
    bodyPivot.add(hipPivot);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.072, 0.28, 10), pantsMat);
    thigh.position.set(0, -0.13, 0);
    hipPivot.add(thigh);

    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.06), armorPadMat);
    kneePad.position.set(0, -0.26, 0.065);
    hipPivot.add(kneePad);

    const shinPivot = new THREE.Group();
    shinPivot.position.set(0, -0.27, 0);
    hipPivot.add(shinPivot);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.064, 0.25, 10), pantsMat);
    shin.position.set(0, -0.12, 0);
    shinPivot.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.25), bootMat);
    boot.position.set(0, -0.23, 0.035);
    shinPivot.add(boot);

    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.035, 0.265), armorPadMat);
    bootSole.position.set(0, -0.275, 0.035);
    shinPivot.add(bootSole);

    const bootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.02, 0.04), trimMat);
    bootTrim.position.set(0, -0.19, 0.145);
    shinPivot.add(bootTrim);

    return { hipPivot, shinPivot };
  };

  const leftLegBuilt = buildLeg(-1);
  const rightLegBuilt = buildLeg(1);

  const torsoBaseY = 0.56;
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, torsoBaseY, 0);
  bodyPivot.add(torsoGroup);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.27), armorPadMat);
  belt.position.set(0, 0.04, 0);
  torsoGroup.add(belt);

  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.03), amberLedMat);
  beltBuckle.position.set(0, 0.04, 0.14);
  torsoGroup.add(beltBuckle);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 0.26), hoodieMat);
  torso.position.set(0, 0.31, 0);
  torsoGroup.add(torso);

  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.48, 0.272), shirtMat);
  innerShirt.position.set(0, 0.31, 0.005);
  torsoGroup.add(innerShirt);

  if (hasJacket) {
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.03), hoodieMat);
      lapel.position.set(side * 0.12, 0.32, 0.135);
      lapel.rotation.z = side * 0.08;
      torsoGroup.add(lapel);
    }
  }

  const hipDeck = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.05), armorPadMat);
  hipDeck.position.set(-0.14, 0.03, 0.145);
  torsoGroup.add(hipDeck);

  const hipDeckScreen = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.01), trimMat);
  hipDeckScreen.position.set(-0.14, 0.045, 0.172);
  torsoGroup.add(hipDeckScreen);

  [0xef4444, 0x38bdf8, 0xfacc15].forEach((wireHex, idx) => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.18, 0.06, 0.13),
      new THREE.Vector3(0.24 + idx * 0.015, -0.04 - idx * 0.02, 0.14),
      new THREE.Vector3(0.16, -0.1, 0.12)
    );
    const wire = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 8, 0.008, 6, false),
      new THREE.MeshBasicMaterial({ color: wireHex })
    );
    torsoGroup.add(wire);
  });

  const hoseCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0.02, 0.62, -0.13),
    new THREE.Vector3(0.19, 0.72, -0.12),
    new THREE.Vector3(0.18, 0.56, 0.08)
  );
  const hoseMesh = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 10, 0.042, 10, false), armorPadMat);
  torsoGroup.add(hoseMesh);

  const shoulderTelemetryBox = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.08), armorPadMat);
  shoulderTelemetryBox.position.set(0.18, 0.68, -0.04);
  shoulderTelemetryBox.rotation.z = -0.35;
  torsoGroup.add(shoulderTelemetryBox);

  const shoulderTelemetryScreen = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.045, 0.02), trimMat);
  shoulderTelemetryScreen.position.set(0.21, 0.71, -0.02);
  shoulderTelemetryScreen.rotation.z = -0.35;
  torsoGroup.add(shoulderTelemetryScreen);

  const hoodMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.28), hoodieMat);
  hoodMesh.position.set(0, 0.57, -0.02);
  torsoGroup.add(hoodMesh);

  const buildArm = (side: -1 | 1) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 0.295, 0.5, 0);
    torsoGroup.add(shoulderPivot);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.058, 0.24, 10), hoodieMat);
    upperArm.position.set(0, -0.11, 0);
    shoulderPivot.add(upperArm);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.22, 0);
    shoulderPivot.add(forearmPivot);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.05, 0.22, 10), hoodieMat);
    forearm.position.set(0, -0.1, 0);
    forearmPivot.add(forearm);

    if (side === -1) {
      const wristDeck = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.08), trimMat);
      wristDeck.position.set(-0.045, -0.11, 0.02);
      forearmPivot.add(wristDeck);
    }

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), skinMat);
    hand.position.set(0, -0.23, 0.01);
    forearmPivot.add(hand);

    return { shoulderPivot, forearmPivot };
  };

  const leftArmBuilt = buildArm(-1);
  const rightArmBuilt = buildArm(1);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.64, 0.01);
  torsoGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat);
  head.scale.set(0.92, 1.08, 0.95);
  head.position.set(0, 0.13, 0);
  headGroup.add(head);

  const eyeDarkMat = new THREE.MeshBasicMaterial({ color: 0x1e1b18 });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), eyeDarkMat);
    eye.position.set(side * 0.048, 0.14, 0.125);
    headGroup.add(eye);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.014, 0.02), hairMat);
    brow.position.set(side * 0.05, 0.168, 0.128);
    brow.rotation.z = -side * 0.08;
    headGroup.add(brow);
  }

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.156, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.position.set(0, 0.145, -0.01);
  headGroup.add(hairCap);

  const hairBangs = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.09), hairMat);
  hairBangs.position.set(0.01, 0.22, 0.1);
  hairBangs.rotation.z = -0.14;
  headGroup.add(hairBangs);

  const cigGroup = new THREE.Group();
  cigGroup.position.set(0.048, 0.058, 0.132);
  cigGroup.rotation.set(0.2, 0.26, 0);
  headGroup.add(cigGroup);

  const cigPaper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, 0.088, 8),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 })
  );
  cigPaper.rotation.x = Math.PI / 2;
  cigPaper.position.set(0, 0, 0.036);
  cigGroup.add(cigPaper);

  const cigEmber = new THREE.Mesh(
    new THREE.SphereGeometry(0.015, 8, 8),
    new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: 0xef4444,
      emissiveIntensity: 3.8,
      roughness: 0.2,
    })
  );
  cigEmber.position.set(0, 0, 0.082);
  cigGroup.add(cigEmber);

  // Lightweight rising & fading cigarette smoke particle system (animated in viewport loop)
  const smokeCount = 16;
  const smokePos = new Float32Array(smokeCount * 3);
  const smokeColors = new Float32Array(smokeCount * 3);
  const cigSmokePhases = new Float32Array(smokeCount);
  for (let s = 0; s < smokeCount; s++) {
    const t = s / smokeCount;
    cigSmokePhases[s] = t;
    smokePos[s * 3] = 0.05;
    smokePos[s * 3 + 1] = 1.28 + t * 0.42;
    smokePos[s * 3 + 2] = 0.22;
    const fade = Math.sin(t * Math.PI) * 0.65;
    smokeColors[s * 3] = 0.78 * fade;
    smokeColors[s * 3 + 1] = 0.84 * fade;
    smokeColors[s * 3 + 2] = 0.92 * fade;
  }
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  smokeGeo.setAttribute('color', new THREE.BufferAttribute(smokeColors, 3));
  const cigSmokePoints = new THREE.Points(
    smokeGeo,
    new THREE.PointsMaterial({
      map: tex.smokePuff,
      size: 0.135,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  cigSmokePoints.frustumCulled = false;
  group.add(cigSmokePoints);

  const neuralPort = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.042, 0.045, 12),
    armorPadMat
  );
  neuralPort.rotation.x = Math.PI / 2;
  neuralPort.position.set(0, 0.055, -0.135);
  headGroup.add(neuralPort);

  if (isBleedingNeck) {
    const bloodMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.75,
      roughness: 0.22,
    });
    const bloodStreak = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.14, 0.02), bloodMat);
    bloodStreak.position.set(0, -0.01, -0.142);
    headGroup.add(bloodStreak);

    const collarBlood = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.045, 0.03), bloodMat);
    collarBlood.position.set(0.01, 0.63, -0.155);
    torsoGroup.add(collarBlood);
  }

  // Apply 3-step cel-shading & subtle BackSide comic ink outline to Fagatka
  applyToonAndOutlines(group, tex.toonGradient, 'character');

  return {
    group,
    bodyPivot,
    torsoGroup,
    torsoBaseY,
    headGroup,
    leftLeg: leftLegBuilt.hipPivot,
    rightLeg: rightLegBuilt.hipPivot,
    leftShin: leftLegBuilt.shinPivot,
    rightShin: rightLegBuilt.shinPivot,
    leftArm: leftArmBuilt.shoulderPivot,
    rightArm: rightArmBuilt.shoulderPivot,
    leftForearm: leftArmBuilt.forearmPivot,
    rightForearm: rightArmBuilt.forearmPivot,
    hoodMesh,
    cigEmber,
    cigSmokePoints,
    cigSmokePhases,
  };
}

export interface BuiltProp {
  group: THREE.Group;
  hitProxy: THREE.Mesh;
  animatedParts?: {
    holoGroup?: THREE.Group;
    holoRings?: THREE.Object3D[];
    beaconMesh?: THREE.Mesh;
    rotors?: THREE.Object3D[];
    npcHead?: THREE.Object3D;
    npcTorso?: THREE.Object3D;
    /** Arms of a character without a skeleton (Rysiek), moved by his talking gestures. */
    npcArms?: { left: THREE.Object3D; right: THREE.Object3D };
    steamGroup?: THREE.Group;
    animator?: CustomGlbAnimator;
    /** Flager's swivel chair, him included. */
    seat?: THREE.Group;
  };
}

function createSpinningFan(radius: number, bladeColor = 0x38bdf8): THREE.Group {
  const fanGroup = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({
    color: bladeColor,
    emissive: bladeColor,
    emissiveIntensity: 0.9,
    roughness: 0.3,
    metalness: 0.8,
  });
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 1.8, radius * 0.36, 0.015),
      bladeMat
    );
    blade.rotation.z = (b * Math.PI) / 2;
    fanGroup.add(blade);
  }
  return fanGroup;
}

/**
 * Composite CRT monitor (swivel stand, case, tapered cathode-ray housing, glowing screen),
 * centred on the case at (x, y, z). Shared by Fagatka's terminal and Danek's wall of CRTs.
 */
export function addCrtMonitor(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  yaw: number,
  scale: number,
  mats: { darkSteel: THREE.Material; mattePlastic: THREE.Material; screen: THREE.Material },
  withStand = true
): THREE.Group {
  const mon = new THREE.Group();
  mon.position.set(x, y, z);
  mon.rotation.y = yaw;
  mon.scale.setScalar(scale);
  if (withStand) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.07, 12), mats.darkSteel);
    stand.position.set(0, -0.24, -0.03);
    mon.add(stand);
  }
  const monitorCase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.28), mats.mattePlastic);
  mon.add(monitorCase);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.18), mats.darkSteel);
  neck.position.set(0, -0.02, -0.19);
  mon.add(neck);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.35), mats.screen);
  screen.position.set(0, 0.01, 0.145);
  mon.add(screen);
  parent.add(mon);
  return mon;
}

/** Danek's quest is in a vision phase: the anomaly glows and the CRTs bleed red. */
function isDanekVision(flags: StoryFlags): boolean {
  return /_vision$/.test(flags.danekStage);
}

let districtMapTexture: THREE.CanvasTexture | null = null;
/** Hand-annotated district map for the Tablica Apokalipsy (canvas, cached). */
function getDistrictMapTexture(): THREE.CanvasTexture {
  if (districtMapTexture) return districtMapTexture;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d9d3bf';
  g.fillRect(0, 0, 512, 320);
  // river and blocks
  g.fillStyle = '#9fb4c4';
  g.beginPath();
  g.moveTo(0, 250);
  g.bezierCurveTo(140, 210, 300, 300, 512, 230);
  g.lineTo(512, 270);
  g.bezierCurveTo(300, 330, 140, 250, 0, 290);
  g.fill();
  g.fillStyle = '#b9b19a';
  for (let by = 18; by < 220; by += 46) {
    for (let bx = 14; bx < 500; bx += 62) {
      if ((bx * 7 + by * 3) % 5 === 0) continue;
      g.fillRect(bx, by, 48, 34);
    }
  }
  g.strokeStyle = '#6b6457';
  g.lineWidth = 2;
  for (let x = 8; x < 512; x += 62) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 6, 240);
    g.stroke();
  }
  g.font = 'bold 18px monospace';
  g.fillStyle = '#1f2937';
  g.fillText('CB4', 140, 120);
  g.fillText('SEKTOR B', 330, 60);
  g.fillText('ZAUŁEK', 200, 200);
  g.font = 'italic 14px monospace';
  g.fillStyle = '#991b1b';
  g.fillText('!!! 3 DNI !!!', 300, 160);
  g.fillText('nie klepie', 30, 300);
  g.strokeStyle = '#b91c1c';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(330, 150, 26, 0, Math.PI * 2);
  g.stroke();
  districtMapTexture = new THREE.CanvasTexture(c);
  districtMapTexture.colorSpace = THREE.SRGBColorSpace;
  return districtMapTexture;
}

/** Top of the mattress in Danek's den (`dressDanekDen`), where his seated pose rests. */
const DANEK_MATTRESS_TOP = 0.16;

/** A strongbox with a violet lock light in the open shaft, its vent grate pushed aside against it. */
function buildVentStash(tex: TextureBank, steel: THREE.Material, lidMetal: THREE.Material) {
  const stash = new THREE.Group();
  const grate =
    buildVentGrate(tex, 0.76, 0.06) ?? new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.045, 0.74), lidMetal);
  const lid = new THREE.Group();
  lid.add(grate);
  // one edge on the floor, the other on the strongbox
  lid.position.set(-0.24, 0.1, -0.16);
  lid.rotation.z = 0.28;
  stash.add(lid);

  const strongbox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.25, 0.36), steel);
  strongbox.position.set(0.1, 0.125, 0.12);
  stash.add(strongbox);

  const led = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.065, 0.045),
    new THREE.MeshStandardMaterial({ color: 0xa78bfa, emissive: 0x8b5cf6, emissiveIntensity: 3.0 })
  );
  led.position.set(0.1, 0.17, 0.31);
  stash.add(led);
  return { stash, led };
}

/** Height of the shelf the old router stands on, in the basement cabinet. */
const ROUTER_SHELF = 0.88;

export function buildPropModel(
  obj: MapInteractable,
  tex: TextureBank,
  act: ActNumber,
  flags: StoryFlags
): BuiltProp {
  const group = new THREE.Group();
  const w = obj.width ?? 1;
  const h = obj.height ?? 1;
  const animatedParts: NonNullable<BuiltProp['animatedParts']> = {
    rotors: [],
    holoRings: [],
  };

  const skipCustomNpcFled = obj.kind === 'npc' && flags.neighborState === 'fled';
  if (!skipCustomNpcFled && hasCustomGlbSlot(obj.kind)) {
    // Danek sits on his mattress: cross-legged with seated gestures, slumped in trance while a
    // vision runs (the board pulses at the same time).
    const seated = obj.kind === 'jasnowidz';
    const customProp = instantiateCustomGlb(
      obj.kind as GlbTargetSlot,
      tex,
      undefined,
      seated && isDanekVision(flags) ? { baseClip: 'sit_trance', ambientGestures: null } : {}
    );
    if (customProp) {
      const seatLift = seated ? DANEK_MATTRESS_TOP : 0;
      const shadow = createContactShadow(customProp.footprintRadius, tex.contactShadow);
      shadow.position.y += seatLift;
      group.add(shadow);
      customProp.root.position.y += seatLift;
      group.add(customProp.root);
      if (obj.kind === 'hologram' && hasCustomGlbSlot('holo_projector')) {
        // Kondzio stands on his projector; the lamp in its middle shows whether he was found out
        customProp.root.position.y += PROJECTOR_TOP;
        shadow.scale.setScalar(1.25);
        group.add(placeModel('holo_projector', tex, [0, 0, 0], [1, 0.35, 1]));
        const lamp = new THREE.Mesh(
          new THREE.CircleGeometry(0.2, 28),
          new THREE.MeshBasicMaterial({
            color: flags.kondzioExposed ? 0xf97316 : 0x38bdf8,
            transparent: true,
            opacity: 0.5,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        lamp.rotation.x = -Math.PI / 2;
        lamp.position.y = PROJECTOR_TOP + 0.006;
        group.add(lamp);
      }
      if (customProp.animator) {
        animatedParts.animator = customProp.animator;
      }

      const hitProxy = new THREE.Mesh(
        new THREE.BoxGeometry(
          Math.max(0.85, w),
          Math.max(1.5, customProp.height),
          Math.max(0.85, h)
        ),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitProxy.position.set(0, Math.max(0.75, customProp.height * 0.5), 0);
      hitProxy.userData = { interactableId: obj.id, celStyled: true };
      group.add(hitProxy);
      return { group, hitProxy, animatedParts };
    }
  }

  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x222933,
    normalMap: tex.metalNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.38,
    metalness: 0.82,
  });
  const brushedMetal = new THREE.MeshStandardMaterial({
    color: 0x525e6e,
    normalMap: tex.metalNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.28,
    metalness: 0.88,
  });
  const mattePlastic = new THREE.MeshStandardMaterial({
    color: 0x161c24,
    roughness: 0.74,
    metalness: 0.16,
  });

  const modelled = buildStoryProp(obj, group, animatedParts, act, flags, {
    tex,
    darkSteel,
    brushedMetal,
    shadow: (radius) => createContactShadow(radius, tex.contactShadow),
    fan: createSpinningFan,
    vision: () => isDanekVision(flags),
  });
  if (!modelled) switch (obj.kind) {
    case 'terminal': {
      group.add(createContactShadow(0.65, tex.contactShadow));
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.065, 0.7), darkSteel);
      top.position.set(0, 0.72, 0);
      group.add(top);

      // Front chamfered desk lip & rear modesty crossbar
      const deskLip = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.03, 0.03), brushedMetal);
      deskLip.position.set(0, 0.72, 0.355);
      group.add(deskLip);

      const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.045, 0.045), darkSteel);
      crossbar.position.set(0, 0.22, -0.25);
      group.add(crossbar);

      [
        [-0.44, -0.28],
        [0.44, -0.28],
        [-0.44, 0.28],
        [0.44, 0.28],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.72, 0.055), brushedMetal);
        leg.position.set(lx, 0.36, lz);
        group.add(leg);
      });

      const screenColor =
        act === 2 && flags.kondzioArrived
          ? 0xa78bfa
          : act === 3 && flags.witekPinged
            ? 0xc2410c // Witek's rusty frame from the stream replay bled into the terminal
          : flags.terminalOverclocked
            ? 0x10b981
            : 0x38bdf8;
      const screenMat = new THREE.MeshStandardMaterial({
        map: tex.crtScreen,
        color: 0xffffff,
        emissive: screenColor,
        emissiveMap: tex.crtScreen,
        emissiveIntensity: 1.75,
        roughness: 0.12,
        side: THREE.DoubleSide,
      });
      // Composite CRT monitor with tapered rear cathode-ray housing & swivel stand
      addCrtMonitor(group, -0.1, 1.02, -0.02, 0, 1, { darkSteel, mattePlastic, screen: screenMat });

      // Sticky note tucked on CRT monitor corner
      const sticky = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.08, 0.01),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.85 })
      );
      sticky.position.set(-0.34, 1.18, 0.126);
      sticky.rotation.z = 0.12;
      group.add(sticky);

      // Articulated warm desk lamp on left edge
      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.025, 10), darkSteel);
      lampBase.position.set(-0.42, 0.765, -0.18);
      group.add(lampBase);
      const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 8), brushedMetal);
      lampStem.position.set(-0.44, 0.94, -0.18);
      lampStem.rotation.z = -0.18;
      group.add(lampStem);
      const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.11, 10), darkSteel);
      lampShade.position.set(-0.36, 1.1, -0.14);
      lampShade.rotation.z = -0.42;
      group.add(lampShade);
      const lampBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 2.8 })
      );
      lampBulb.position.set(-0.34, 1.06, -0.13);
      group.add(lampBulb);

      const sideMon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.045), mattePlastic);
      sideMon.position.set(0.28, 0.98, 0.02);
      sideMon.rotation.y = -0.38;
      group.add(sideMon);
      const sideScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.29), screenMat);
      sideScreen.position.set(0, 0, 0.025);
      sideMon.add(sideScreen);

      const kb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.16), darkSteel);
      kb.position.set(-0.1, 0.765, 0.21);
      kb.rotation.x = 0.08;
      group.add(kb);

      const kbGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.39, 0.015, 0.12),
        new THREE.MeshBasicMaterial({ color: screenColor })
      );
      kbGlow.position.set(-0.1, 0.785, 0.21);
      group.add(kbGlow);

      const mousePad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.008, 0.15), mattePlastic);
      mousePad.position.set(0.2, 0.758, 0.21);
      group.add(mousePad);
      const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.025, 0.075), brushedMetal);
      mouse.position.set(0.2, 0.774, 0.21);
      group.add(mouse);

      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.54, 0.46), mattePlastic);
      tower.position.set(0.32, 0.27, -0.04);
      group.add(tower);

      // Drive bays & power LED on PC tower front
      for (const by of [0.46, 0.41]) {
        const bay = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.032, 0.02), darkSteel);
        bay.position.set(0.32, by, 0.195);
        group.add(bay);
      }

      const pcFan = createSpinningFan(0.075, screenColor);
      pcFan.position.set(0.32, 0.27, 0.198);
      group.add(pcFan);
      animatedParts.rotors!.push(pcFan);

      // Braided cable bundle linking tower to desk rear
      const pcWire = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0.32, 0.42, -0.27),
        new THREE.Vector3(0.18, 0.54, -0.34),
        new THREE.Vector3(-0.08, 0.86, -0.24)
      );
      group.add(new THREE.Mesh(new THREE.TubeGeometry(pcWire, 10, 0.018, 6, false), mattePlastic));

      // Mounted GTX 1080 Ti on external PCIe riser stand (Quest „Relikt 1080 Ti” — Opcja A)
      if (obj.id === 'capsule_terminal' && flags.gpuOutcome === 'mounted') {
        const gpuRiserGroup = new THREE.Group();
        gpuRiserGroup.position.set(0.41, 0.85, 0.18);
        gpuRiserGroup.rotation.y = -0.35;
        group.add(gpuRiserGroup);

        const riserBase = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.03, 0.12),
          darkSteel
        );
        riserBase.position.set(0, -0.09, 0);
        gpuRiserGroup.add(riserBase);

        const gpuShroud = new THREE.Mesh(
          new THREE.BoxGeometry(0.31, 0.13, 0.065),
          new THREE.MeshStandardMaterial({
            color: 0x1b2029,
            roughness: 0.38,
            metalness: 0.75,
          })
        );
        gpuRiserGroup.add(gpuShroud);

        const gpuBackplate = new THREE.Mesh(
          new THREE.BoxGeometry(0.31, 0.13, 0.012),
          brushedMetal
        );
        gpuBackplate.position.set(0, 0, -0.038);
        gpuRiserGroup.add(gpuBackplate);

        // Iconic glowing emerald Pascal top logo strip
        const pascalLed = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.018, 0.014),
          new THREE.MeshStandardMaterial({
            color: 0x22c55e,
            emissive: 0x16a34a,
            emissiveIntensity: 2.6,
            roughness: 0.2,
          })
        );
        pascalLed.position.set(0, 0.072, 0.015);
        gpuRiserGroup.add(pascalLed);

        // Triple spinning fans
        for (const fx of [-0.095, 0, 0.095]) {
          const gpuFan = createSpinningFan(0.038, 0x22c55e);
          gpuFan.position.set(fx, 0, 0.036);
          gpuRiserGroup.add(gpuFan);
          animatedParts.rotors!.push(gpuFan);
        }
      }

      const canMatRed = new THREE.MeshStandardMaterial({
        color: 0xb91c1c,
        roughness: 0.32,
        metalness: 0.78,
      });
      const canMatSilver = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.28,
        metalness: 0.85,
      });
      const canPositions: Array<[number, number, number, THREE.Material]> = [
        [-0.39, 0.8, 0.16, canMatRed],
        [-0.33, 0.8, 0.2, canMatSilver],
        [-0.36, 0.89, 0.18, canMatRed],
      ];
      for (const [cx, cy, cz, cMat] of canPositions) {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.09, 12), cMat);
        can.position.set(cx, cy, cz);
        group.add(can);
      }

      const dentedMessTin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.058, 0.055, 10),
        brushedMetal
      );
      dentedMessTin.position.set(0.34, 0.78, 0.21);
      dentedMessTin.rotation.set(0.08, 0.4, -0.11);
      group.add(dentedMessTin);
      break;
    }

    case 'camera': {
      group.add(createContactShadow(0.45, tex.contactShadow));
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 1.08, 8), darkSteel);
        leg.position.set(Math.cos(a) * 0.18, 0.5, Math.sin(a) * 0.18);
        leg.rotation.z = Math.cos(a) * 0.28;
        leg.rotation.x = -Math.sin(a) * 0.28;
        group.add(leg);
      }
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.34), mattePlastic);
      body.position.set(0, 1.12, 0);
      group.add(body);

      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.2, 16), brushedMetal);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 1.12, 0.23);
      group.add(lens);

      const ringLight = new THREE.Mesh(
        new THREE.TorusGeometry(0.19, 0.024, 12, 24),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0x7dd3fc,
          emissiveIntensity: 2.5,
          roughness: 0.15,
        })
      );
      ringLight.position.set(0, 1.16, 0.21);
      group.add(ringLight);

      const recLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.038, 10, 10),
        new THREE.MeshStandardMaterial({
          color: 0xff2222,
          emissive: 0xef4444,
          emissiveIntensity: 3.2,
        })
      );
      recLed.position.set(0.12, 1.26, 0.12);
      group.add(recLed);
      animatedParts.beaconMesh = recLed;
      break;
    }

    case 'bed': {
      group.add(createContactShadow(0.92, tex.contactShadow));
      const frameW = w * 0.94;
      const frameD = h * 0.86;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(frameW, 0.16, frameD), darkSteel);
      frame.position.set(0, 0.28, 0);
      group.add(frame);

      // 4 tubular corner legs & under-bed plastic storage box
      for (const sx of [-frameW / 2 + 0.07, frameW / 2 - 0.07]) {
        for (const sz of [-frameD / 2 + 0.07, frameD / 2 - 0.07]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.28, 8), brushedMetal);
          post.position.set(sx, 0.14, sz);
          group.add(post);
        }
      }
      const underCrate = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.16, frameD * 0.72),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 })
      );
      underCrate.position.set(0.22, 0.09, 0.05);
      group.add(underCrate);

      const underGlow = new THREE.Mesh(
        new THREE.BoxGeometry(frameW - 0.22, 0.025, 0.04),
        new THREE.MeshBasicMaterial({ color: 0x0284c7 })
      );
      underGlow.position.set(0, 0.2, frameD / 2 + 0.01);
      group.add(underGlow);

      const mattress = new THREE.Mesh(
        new THREE.BoxGeometry(frameW - 0.1, 0.18, frameD - 0.1),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92 })
      );
      mattress.position.set(0, 0.44, 0);
      group.add(mattress);

      const blanket = new THREE.Mesh(
        new THREE.BoxGeometry(frameW * 0.62, 0.085, frameD - 0.06),
        new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.94 })
      );
      blanket.position.set(frameW * 0.16, 0.54, 0);
      group.add(blanket);

      // Rumpled blanket top fold
      const blanketFold = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.06, frameD - 0.08),
        new THREE.MeshStandardMaterial({ color: 0x2c4f7c, roughness: 0.92 })
      );
      blanketFold.position.set(-frameW * 0.12, 0.56, 0.02);
      blanketFold.rotation.y = 0.08;
      group.add(blanketFold);

      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.12, frameD * 0.65),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 })
      );
      pillow.position.set(-frameW * 0.3, 0.57, 0);
      pillow.rotation.z = -0.09;
      group.add(pillow);

      // Framed steel headboard with side reading lamp bar
      const headboard = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.98, frameD + 0.02), brushedMetal);
      headboard.position.set(-frameW / 2 + 0.045, 0.49, 0);
      group.add(headboard);

      const footboard = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.52, frameD + 0.02), darkSteel);
      footboard.position.set(frameW / 2 - 0.035, 0.26, 0);
      group.add(footboard);

      const readLight = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.05, 0.32),
        new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 2.0 })
      );
      readLight.position.set(-frameW / 2 + 0.11, 0.86, 0);
      group.add(readLight);
      break;
    }

    case 'ddr4': {
      group.add(createContactShadow(0.46, tex.contactShadow));
      const cardboard = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.92 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.46), cardboard);
      box.position.set(0, 0.18, 0);
      group.add(box);

      const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.44), cardboard);
      flapL.position.set(-0.34, 0.39, 0);
      flapL.rotation.z = 0.55;
      group.add(flapL);

      const flapR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.44), cardboard);
      flapR.position.set(0.34, 0.39, 0);
      flapR.rotation.z = -0.55;
      group.add(flapR);

      const pcbMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.3, metalness: 0.5 });
      const chipMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.45,
        roughness: 0.18,
        metalness: 0.95,
      });
      for (let i = 0; i < 3; i++) {
        const stick = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.024), pcbMat);
        stick.position.set(-0.04 + i * 0.04, 0.41, -0.1 + i * 0.1);
        stick.rotation.z = 0.15 - i * 0.12;
        const pins = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.026, 0.028), goldMat);
        pins.position.set(0, -0.055, 0);
        stick.add(pins);
        for (let c = -1; c <= 1; c++) {
          const ic = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.03), chipMat);
          ic.position.set(c * 0.09, 0.01, 0);
          stick.add(ic);
        }
        group.add(stick);
      }
      break;
    }

    case 'bigos': {
      group.add(createContactShadow(0.36, tex.contactShadow));
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.24, 0.52), darkSteel);
      crate.position.set(0, 0.12, 0);
      group.add(crate);

      const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.155, 0.16, 18), brushedMetal);
      tin.position.set(0, 0.32, 0);
      group.add(tin);

      const stew = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.025, 16),
        new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.35 })
      );
      stew.position.set(0, 0.39, 0);
      group.add(stew);

      const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.24, 0.015), brushedMetal);
      spoon.position.set(0.08, 0.44, 0);
      spoon.rotation.z = -0.45;
      group.add(spoon);

      const steamGroup = new THREE.Group();
      const steamMat = new THREE.MeshBasicMaterial({
        color: 0xfdba74,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });
      for (let s = 0; s < 2; s++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07 + s * 0.03, 0.01, 8, 16), steamMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 0.48 + s * 0.11, 0);
        steamGroup.add(ring);
      }
      group.add(steamGroup);
      animatedParts.steamGroup = steamGroup;
      break;
    }

    case 'jacket': {
      group.add(createContactShadow(0.5, tex.contactShadow));
      const workbench = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.46, 0.54), darkSteel);
      workbench.position.set(0, 0.23, 0);
      group.add(workbench);

      const foldedJacket = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.14, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })
      );
      foldedJacket.position.set(-0.08, 0.53, 0);
      group.add(foldedJacket);

      const collarGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.025, 0.03),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      collarGlow.position.set(-0.08, 0.6, 0.16);
      group.add(collarGlow);

      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.032, 0.22, 10),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 })
      );
      handle.rotation.z = Math.PI / 2;
      handle.position.set(0.16, 0.5, 0.15);
      group.add(handle);

      const hotTip = new THREE.Mesh(
        new THREE.ConeGeometry(0.02, 0.13, 10),
        new THREE.MeshStandardMaterial({
          color: 0xfb923c,
          emissive: 0xf97316,
          emissiveIntensity: 2.5,
          roughness: 0.2,
          metalness: 0.9,
        })
      );
      hotTip.rotation.z = -Math.PI / 2;
      hotTip.position.set(0.32, 0.5, 0.15);
      group.add(hotTip);
      animatedParts.beaconMesh = hotTip;
      break;
    }

    case 'door': {
      const threshold = new THREE.Mesh(
        new THREE.BoxGeometry(0.98, 0.04, 0.94),
        new THREE.MeshStandardMaterial({
          map: tex.hazardStripe,
          color: 0xffffff,
          roughness: 0.6,
          metalness: 0.35,
        })
      );
      threshold.position.set(0, 0.02, 0);
      group.add(threshold);

      // Heavy industrial bulkhead jambs, bolted flange plates & top lintel box
      for (const sx of [-0.46, 0.46]) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.56, 0.3), darkSteel);
        jamb.position.set(sx, 0.78, 0);
        group.add(jamb);

        const flange = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.34), brushedMetal);
        flange.position.set(sx, 0.08, 0);
        group.add(flange);
      }

      const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 0.32), darkSteel);
      headerBeam.position.set(0, 1.58, 0);
      group.add(headerBeam);

      // Side biometric/RFID keycard terminal
      const reader = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.08), brushedMetal);
      reader.position.set(0.49, 1.05, 0.17);
      group.add(reader);

      const accentColor = obj.accent ? new THREE.Color(obj.accent) : new THREE.Color(0x38bdf8);
      const lightStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.075, 0.14),
        new THREE.MeshStandardMaterial({
          color: accentColor,
          emissive: accentColor,
          emissiveIntensity: 2.6,
          roughness: 0.2,
        })
      );
      lightStrip.position.set(0, 1.47, 0.09);
      group.add(lightStrip);

      const readerLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.018, 8, 8),
        new THREE.MeshStandardMaterial({
          color: accentColor,
          emissive: accentColor,
          emissiveIntensity: 2.8,
        })
      );
      readerLed.position.set(0.49, 1.09, 0.215);
      group.add(readerLed);

      animatedParts.beaconMesh = lightStrip;
      break;
    }

    case 'npc': {
      group.add(createContactShadow(0.48, tex.contactShadow));

      if (flags.neighborState === 'fled') {
        const note = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.015, 0.3),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 })
        );
        note.position.set(0.06, 0.025, 0.05);
        note.rotation.y = 0.35;
        group.add(note);

        // Stubbed-out cigarette butt left behind on the corridor floor
        const butt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.011, 0.011, 0.055, 8),
          new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 })
        );
        butt.rotation.z = Math.PI / 2;
        butt.rotation.y = 0.6;
        butt.position.set(-0.18, 0.015, 0.16);
        group.add(butt);
        break;
      }

      const neighborPivot = new THREE.Group();
      // Angle slightly toward the 3/4 isometric camera so jacket, red eye visor & cigarette read clearly
      neighborPivot.rotation.y = -0.35;
      group.add(neighborPivot);

      const blackLeatherMat = new THREE.MeshStandardMaterial({
        color: 0x12151c,
        roughness: 0.24,
        metalness: 0.38,
      });
      const leatherTrimMat = new THREE.MeshStandardMaterial({
        color: 0x1b202b,
        roughness: 0.3,
        metalness: 0.34,
      });
      const pantsMat = new THREE.MeshStandardMaterial({
        color: 0x1f2430,
        roughness: 0.86,
        metalness: 0.06,
      });
      const bootMat = new THREE.MeshStandardMaterial({
        color: 0x0d1016,
        roughness: 0.36,
        metalness: 0.42,
      });
      const shirtMat = new THREE.MeshStandardMaterial({
        color: 0x2c3440,
        roughness: 0.88,
        metalness: 0.05,
      });
      const skinMat = new THREE.MeshStandardMaterial({
        color: 0xdcb69a,
        roughness: 0.58,
        metalness: 0.02,
      });
      const hairMat = new THREE.MeshStandardMaterial({
        color: 0x151314,
        roughness: 0.84,
        metalness: 0.05,
      });
      const visorHex =
        flags.redPixelOutcome === 'patched_dns'
          ? 0x22c55e
          : flags.redPixelOutcome === 'soldered_clean'
            ? 0xf59e0b
            : flags.redPixelOutcome === 'hijacked_ads'
              ? 0xc084fc
              : flags.redPixelOutcome === 'taped_over'
                ? 0x334155
                : 0xff222b;
      const visorEmissiveHex =
        flags.redPixelOutcome === 'patched_dns'
          ? 0x16a34a
          : flags.redPixelOutcome === 'soldered_clean'
            ? 0xd97706
            : flags.redPixelOutcome === 'hijacked_ads'
              ? 0xa855f7
              : flags.redPixelOutcome === 'taped_over'
                ? 0x1e293b
                : 0xef4444;
      const redVisorMat = new THREE.MeshStandardMaterial({
        color: visorHex,
        emissive: visorEmissiveHex,
        emissiveIntensity: flags.redPixelOutcome === 'taped_over' ? 0.25 : 3.4,
        roughness: 0.12,
        metalness: 0.32,
      });

      // Standing human legs & biker boots grounded flush at y = 0
      for (const side of [-1, 1] as const) {
        const legX = side * 0.11;
        const legZ = side === 1 ? 0.04 : -0.02;

        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.26), darkSteel);
        sole.position.set(legX, 0.016, legZ + 0.03);
        neighborPivot.add(sole);

        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.115, 0.24), bootMat);
        boot.position.set(legX, 0.082, legZ + 0.025);
        neighborPivot.add(boot);

        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.27, 10), pantsMat);
        shin.position.set(legX, 0.25, legZ);
        neighborPivot.add(shin);

        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.07, 0.28, 10), pantsMat);
        thigh.position.set(legX, 0.5, legZ * 0.5);
        neighborPivot.add(thigh);
      }

      // Upper body in black leather biker jacket (animated idle breathing via npcTorso)
      const npcTorsoGroup = new THREE.Group();
      npcTorsoGroup.position.set(0, 0.62, 0);
      npcTorsoGroup.userData.baseY = 0.62;
      neighborPivot.add(npcTorsoGroup);
      animatedParts.npcTorso = npcTorsoGroup;

      // Belt & silver buckle
      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.075, 0.26), darkSteel);
      belt.position.set(0, 0.03, 0);
      npcTorsoGroup.add(belt);

      const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.03), brushedMetal);
      beltBuckle.position.set(0, 0.03, 0.135);
      npcTorsoGroup.add(beltBuckle);

      // Black leather jacket torso & dark inner tee
      const jacketBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.26), blackLeatherMat);
      jacketBody.position.set(0, 0.3, 0);
      npcTorsoGroup.add(jacketBody);

      const innerTee = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.48, 0.272), shirtMat);
      innerTee.position.set(0, 0.3, 0.004);
      npcTorsoGroup.add(innerTee);

      // Wide biker jacket lapels, upturned collar, shoulder epaulettes & chrome zipper
      for (const side of [-1, 1] as const) {
        const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.36, 0.036), leatherTrimMat);
        lapel.position.set(side * 0.125, 0.36, 0.136);
        lapel.rotation.z = side * 0.16;
        npcTorsoGroup.add(lapel);

        const epaulette = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.028, 0.1), brushedMetal);
        epaulette.position.set(side * 0.19, 0.568, 0);
        npcTorsoGroup.add(epaulette);
      }

      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.13, 0.26), blackLeatherMat);
      collar.position.set(0, 0.565, -0.025);
      npcTorsoGroup.add(collar);

      const mainZipper = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.43, 0.02), brushedMetal);
      mainZipper.position.set(0.075, 0.27, 0.14);
      mainZipper.rotation.z = -0.09;
      npcTorsoGroup.add(mainZipper);

      const pocketZip = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.018, 0.02), brushedMetal);
      pocketZip.position.set(-0.14, 0.36, 0.142);
      npcTorsoGroup.add(pocketZip);

      // Left arm (clean shoulder -> elbow -> forearm -> hand hierarchy, relaxed at side)
      const leftArmPivot = new THREE.Group();
      leftArmPivot.position.set(-0.275, 0.5, 0);
      leftArmPivot.rotation.set(-0.1, 0, -0.09);
      npcTorsoGroup.add(leftArmPivot);

      const leftShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 10), blackLeatherMat);
      leftArmPivot.add(leftShoulder);

      const leftUpperArm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.064, 0.056, 0.25, 10),
        blackLeatherMat
      );
      leftUpperArm.position.set(0, -0.125, 0);
      leftArmPivot.add(leftUpperArm);

      const leftElbow = new THREE.Group();
      leftElbow.position.set(0, -0.24, 0);
      leftElbow.rotation.set(-0.28, 0, 0.06);
      leftArmPivot.add(leftElbow);

      const leftForearm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.048, 0.23, 10),
        blackLeatherMat
      );
      leftForearm.position.set(0, -0.11, 0);
      leftElbow.add(leftForearm);

      const leftCuffZip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.06, 0.02), brushedMetal);
      leftCuffZip.position.set(-0.048, -0.19, 0.01);
      leftElbow.add(leftCuffZip);

      const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), skinMat);
      leftHand.position.set(0, -0.245, 0.01);
      leftElbow.add(leftHand);

      // Right arm (clean shoulder -> elbow -> bent forearm casually resting near jacket front)
      const rightArmPivot = new THREE.Group();
      rightArmPivot.position.set(0.275, 0.5, 0);
      rightArmPivot.rotation.set(-0.24, 0, 0.1);
      npcTorsoGroup.add(rightArmPivot);

      const rightShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 10), blackLeatherMat);
      rightArmPivot.add(rightShoulder);

      const rightUpperArm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.064, 0.056, 0.25, 10),
        blackLeatherMat
      );
      rightUpperArm.position.set(0, -0.125, 0);
      rightArmPivot.add(rightUpperArm);

      const rightElbow = new THREE.Group();
      rightElbow.position.set(0, -0.24, 0);
      rightElbow.rotation.set(-1.15, 0, -0.22);
      rightArmPivot.add(rightElbow);

      const rightForearm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.048, 0.23, 10),
        blackLeatherMat
      );
      rightForearm.position.set(0, -0.11, 0);
      rightElbow.add(rightForearm);

      const rightCuffZip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.06, 0.02), brushedMetal);
      rightCuffZip.position.set(0.048, -0.19, 0.01);
      rightElbow.add(rightCuffZip);

      const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), skinMat);
      rightHand.position.set(0, -0.245, 0.01);
      rightElbow.add(rightHand);

      // Human neck bridging collar to head
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.14, 10), skinMat);
      neck.position.set(0, 0.62, 0.01);
      npcTorsoGroup.add(neck);

      // Human head with slicked-back dark hair, uncovered left eye, vivid RED eye visor & lit cigarette
      const npcHeadGroup = new THREE.Group();
      npcHeadGroup.position.set(0, 1.36, 0.015);
      neighborPivot.add(npcHeadGroup);
      animatedParts.npcHead = npcHeadGroup;

      const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.148, 16, 14), skinMat);
      headMesh.scale.set(0.92, 1.1, 0.96);
      npcHeadGroup.add(headMesh);

      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.046, 0.038), skinMat);
      nose.position.set(0, -0.008, 0.144);
      npcHeadGroup.add(nose);

      for (const side of [-1, 1] as const) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), skinMat);
        ear.scale.set(0.55, 1.25, 0.85);
        ear.position.set(side * 0.132, -0.005, -0.005);
        npcHeadGroup.add(ear);
      }

      // Slicked-back dark cyberpunk hair (kept cleanly behind forehead so red eye visor is 100% visible)
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.154, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hairMat
      );
      hairCap.position.set(0, 0.034, -0.028);
      hairCap.rotation.x = -0.18;
      npcHeadGroup.add(hairCap);

      const hairCrest = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.055, 0.11), hairMat);
      hairCrest.position.set(0, 0.132, 0.018);
      hairCrest.rotation.x = -0.14;
      npcHeadGroup.add(hairCrest);

      for (const side of [-1, 1] as const) {
        const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.075, 0.045), hairMat);
        sideburn.position.set(side * 0.126, 0.012, 0.012);
        npcHeadGroup.add(sideburn);
      }

      // Natural uncovered left eye (+X) + stern brow
      const leftEye = new THREE.Mesh(
        new THREE.SphereGeometry(0.018, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x1b1918 })
      );
      leftEye.position.set(0.054, 0.02, 0.128);
      npcHeadGroup.add(leftEye);

      const leftBrow = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.014, 0.02), hairMat);
      leftBrow.position.set(0.054, 0.052, 0.132);
      leftBrow.rotation.z = -0.08;
      npcHeadGroup.add(leftBrow);

      // Vivid glowing RED cybernetic eye visor over his right eye (-X, angled slightly upward for isometric read)
      const visorGroup = new THREE.Group();
      visorGroup.position.set(-0.046, 0.028, 0.128);
      visorGroup.rotation.set(-0.18, -0.12, 0);
      npcHeadGroup.add(visorGroup);

      const visorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.072, 0.054), darkSteel);
      visorGroup.add(visorHousing);

      const visorStrap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.15), darkSteel);
      visorStrap.position.set(-0.075, 0, -0.068);
      visorGroup.add(visorStrap);

      const visorLens = new THREE.Mesh(
        new THREE.BoxGeometry(0.116, 0.056, 0.036),
        redVisorMat
      );
      visorLens.position.set(0, 0.002, 0.022);
      visorGroup.add(visorLens);

      // Self-lit crimson front glass & bright horizontal scanner slit so it pops unmistakably in dim corridor
      const visorFrontFace = new THREE.Mesh(
        new THREE.BoxGeometry(0.108, 0.046, 0.01),
        new THREE.MeshBasicMaterial({ color: 0xff2222 })
      );
      visorFrontFace.position.set(0, 0.004, 0.041);
      visorGroup.add(visorFrontFace);

      const visorScanline = new THREE.Mesh(
        new THREE.BoxGeometry(0.098, 0.014, 0.008),
        new THREE.MeshBasicMaterial({ color: 0xffb3b3 })
      );
      visorScanline.position.set(0, 0.004, 0.046);
      visorGroup.add(visorScanline);

      // Lit cigarette clenched in corner of mouth (+X) with bright pulsing orange-red ember & rising smoke
      const cigGroup = new THREE.Group();
      cigGroup.position.set(0.048, -0.052, 0.132);
      cigGroup.rotation.set(0.12, 0.34, -0.04);
      npcHeadGroup.add(cigGroup);

      const cigFilter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.013, 0.013, 0.034, 8),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.82 })
      );
      cigFilter.rotation.x = Math.PI / 2;
      cigFilter.position.set(0, 0, 0.017);
      cigGroup.add(cigFilter);

      const cigPaper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.013, 0.013, 0.095, 8),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78 })
      );
      cigPaper.rotation.x = Math.PI / 2;
      cigPaper.position.set(0, 0, 0.078);
      cigGroup.add(cigPaper);

      const cigEmber = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 10, 10),
        new THREE.MeshStandardMaterial({
          color: 0xff4500,
          emissive: 0xff2a00,
          emissiveIntensity: 4.2,
          roughness: 0.18,
        })
      );
      cigEmber.position.set(0, 0, 0.128);
      cigGroup.add(cigEmber);
      animatedParts.beaconMesh = cigEmber;

      const smokeGroup = new THREE.Group();
      smokeGroup.position.set(0, 0.025, 0.13);
      for (let s = 0; s < 4; s++) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(0.024 + s * 0.015, 8, 8),
          new THREE.MeshBasicMaterial({
            color: 0xe2e8f0,
            transparent: true,
            opacity: Math.max(0.16, 0.42 - s * 0.07),
            depthWrite: false,
          })
        );
        puff.position.set(s * 0.018, 0.04 + s * 0.075, s * 0.012);
        smokeGroup.add(puff);
      }
      cigGroup.add(smokeGroup);
      animatedParts.steamGroup = smokeGroup;

      // Subtle state visual feedback for awakened / reprogrammed quest outcomes
      if (flags.neighborState === 'awakened') {
        const droppedPhones = new THREE.Mesh(
          new THREE.TorusGeometry(0.13, 0.022, 8, 16),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.55 })
        );
        droppedPhones.rotation.x = Math.PI / 2;
        droppedPhones.position.set(0.38, 0.03, 0.14);
        group.add(droppedPhones);
      } else if (flags.neighborState === 'reprogrammed') {
        const commsLed = new THREE.Mesh(
          new THREE.BoxGeometry(0.032, 0.048, 0.042),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x38bdf8,
            emissiveIntensity: 2.6,
            roughness: 0.2,
          })
        );
        commsLed.position.set(0.145, 0.0, 0.0);
        npcHeadGroup.add(commsLed);
      }
      break;
    }

    case 'vending': {
      group.add(createContactShadow(0.62, tex.contactShadow));
      const vState = flags.vendingState;
      const chassisColor =
        vState === 'hacked_free' ? 0x0f2a22 : vState === 'smashed' ? 0x291a12 : 0x2c1618;
      const vendGroup = new THREE.Group();
      if (vState === 'smashed') {
        vendGroup.rotation.z = 0.06;
      }
      group.add(vendGroup);

      // Stepped heavy leveling feet & reinforced base plinth
      for (const [fx, fz] of [
        [-0.38, -0.28],
        [0.38, -0.28],
        [-0.38, 0.28],
        [0.38, 0.28],
      ]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 8), darkSteel);
        foot.position.set(fx, 0.04, fz);
        vendGroup.add(foot);
      }

      const chassis = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 1.76, 0.7),
        new THREE.MeshStandardMaterial({
          color: chassisColor,
          normalMap: tex.metalNormal,
          normalScale: new THREE.Vector2(0.4, 0.4),
          roughness: 0.46,
          metalness: 0.68,
        })
      );
      chassis.position.set(0, 0.94, 0);
      vendGroup.add(chassis);

      // Side steel louver vents & top overhang lip
      for (const side of [-1, 1] as const) {
        for (let lv = 0; lv < 4; lv++) {
          const louver = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.36), darkSteel);
          louver.position.set(side * 0.465, 0.42 + lv * 0.1, -0.05);
          vendGroup.add(louver);
        }
      }
      const topHood = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.1, 0.78), darkSteel);
      topHood.position.set(0, 1.84, 0.03);
      vendGroup.add(topHood);

      const glowHex =
        vState === 'hacked_free'
          ? 0x10b981
          : vState === 'smashed'
            ? 0xf59e0b
            : vState === 'alarmed'
              ? 0xef4444
              : 0xff3b30;

      // Illuminated textured vending face recessed behind outer metal bezel
      const frontFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.8, 1.56),
        new THREE.MeshStandardMaterial({
          map: tex.vendingFront,
          color: vState === 'hacked_free' ? 0xa7f3d0 : 0xffffff,
          emissive: glowHex,
          emissiveMap: tex.vendingFront,
          emissiveIntensity: vState === 'alarmed' ? 1.95 : 1.28,
          roughness: 0.14,
          side: THREE.DoubleSide,
        })
      );
      frontFace.position.set(0, 0.95, 0.355);
      vendGroup.add(frontFace);

      // 3D protruding glass frame bezel & recessed push-flap pickup chute
      const glassBezelL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.62, 0.06), brushedMetal);
      glassBezelL.position.set(-0.42, 0.95, 0.36);
      vendGroup.add(glassBezelL);
      const glassBezelR = glassBezelL.clone();
      glassBezelR.position.set(0.42, 0.95, 0.36);
      vendGroup.add(glassBezelR);

      const chuteTray = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.12), darkSteel);
      chuteTray.position.set(0, 0.3, 0.36);
      vendGroup.add(chuteTray);
      const chuteFlap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.14, 0.03), brushedMetal);
      chuteFlap.position.set(0, 0.31, 0.42);
      chuteFlap.rotation.x = 0.15;
      vendGroup.add(chuteFlap);

      // Rooftop illuminated marquee header
      const marquee = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.13, 0.16),
        new THREE.MeshStandardMaterial({
          color: glowHex,
          emissive: glowHex,
          emissiveIntensity: vState !== 'intact' ? 3.0 : 1.8,
          roughness: 0.2,
        })
      );
      marquee.position.set(0, 1.94, 0.24);
      vendGroup.add(marquee);
      if (vState !== 'intact') {
        animatedParts.beaconMesh = marquee;
      }
      break;
    }

    case 'router': {
      group.add(createContactShadow(0.58, tex.contactShadow));
      // An open cabinet: the old router stands on its shelf, patch panels are bolted in below it
      const board = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material = darkSteel) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        mesh.position.set(x, y, z);
        group.add(mesh);
      };
      board(0.88, 1.58, 0.04, 0, 0.79, -0.27);
      for (const side of [-1, 1]) board(0.04, 1.58, 0.54, side * 0.42, 0.79, 0.02);
      for (const y of [0.05, 1.56]) board(0.8, y < 1 ? 0.1 : 0.04, 0.54, 0, y, 0.02);
      board(0.8, 0.03, 0.46, 0, ROUTER_SHELF, 0.0, brushedMetal);
      const patchMat = new THREE.MeshStandardMaterial({ color: 0x3a424d, roughness: 0.6, metalness: 0.45 });
      const jackMat = new THREE.MeshStandardMaterial({ color: 0x07090c, roughness: 0.9 });
      for (const y of [0.3, 0.5]) {
        board(0.8, 0.12, 0.05, 0, y, 0.12, patchMat);
        for (let j = 0; j < 8; j++) board(0.055, 0.05, 0.012, -0.315 + j * 0.09, y, 0.148, jackMat);
      }

      const oldRouter = instantiateCustomGlb('old_router', tex);
      if (oldRouter) {
        oldRouter.root.position.set(0, ROUTER_SHELF + 0.015, -0.02);
        group.add(oldRouter.root);
      } else {
        board(0.61, 0.2, 0.42, 0, ROUTER_SHELF + 0.115, -0.02, patchMat);
      }

      const routerFan = createSpinningFan(0.12, flags.routerFixed ? 0x10b981 : 0xf97316);
      routerFan.rotation.y = Math.PI / 2;
      routerFan.position.set(0.45, 1.25, 0);
      group.add(routerFan);
      animatedParts.rotors!.push(routerFan);

      const cableColors = [0x38bdf8, 0xf59e0b, 0x10b981, 0xef4444, 0xa78bfa, 0xf97316, 0x22d3ee];
      cableColors.forEach((col, idx) => {
        // From a socket of the router (the last of the eight stays empty), out over the shelf's edge and into a patch panel below
        const from = -0.202 + idx * 0.0515;
        const to = -0.315 + ((idx * 3) % 8) * 0.09;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(from, ROUTER_SHELF + 0.11, 0.17),
          new THREE.Vector3(from, ROUTER_SHELF + 0.1, 0.25),
          new THREE.Vector3((from + to) / 2, 0.62 - (idx % 3) * 0.07, 0.34 + (idx % 2) * 0.05),
          new THREE.Vector3(to, 0.27 + (idx % 2) * 0.2 - 0.04, 0.24),
          new THREE.Vector3(to, 0.3 + (idx % 2) * 0.2, 0.15),
        ]);
        const cable = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 24, 0.014, 6, false),
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 0.48,
            roughness: 0.3,
          })
        );
        group.add(cable);
      });

      const droneGroup = new THREE.Group();
      droneGroup.position.set(-0.56, 0.09, 0.26);
      droneGroup.rotation.set(0.32, 0.48, -0.42);
      droneGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.24), darkSteel));
      for (let armIdx = 0; armIdx < 4; armIdx++) {
        const angle = (armIdx * Math.PI) / 2 + Math.PI / 4;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.035), brushedMetal);
        arm.position.set(Math.cos(angle) * 0.12, 0.01, Math.sin(angle) * 0.12);
        arm.rotation.y = -angle;
        droneGroup.add(arm);
      }
      const droneLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 8, 8),
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xea580c,
          emissiveIntensity: 2.6,
        })
      );
      droneLed.position.set(0, 0.06, 0);
      droneGroup.add(droneLed);
      group.add(droneGroup);

      const beaconColor = flags.routerFixed ? 0x10b981 : 0xef4444;
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 14, 14),
        new THREE.MeshStandardMaterial({
          color: beaconColor,
          emissive: beaconColor,
          emissiveIntensity: 3.0,
        })
      );
      beacon.position.set(0, 1.65, 0);
      group.add(beacon);
      animatedParts.beaconMesh = beacon;
      break;
    }

    case 'hologram': {
      const holoMainHex = flags.kondzioExposed ? 0xf97316 : 0x38bdf8;
      const holoBeamHex = flags.kondzioExposed ? 0xea580c : 0x0284c7;

      const emitterGlow = new THREE.Mesh(
        new THREE.CircleGeometry(0.46, 28),
        new THREE.MeshBasicMaterial({
          color: holoMainHex,
          transparent: true,
          opacity: 0.36,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      emitterGlow.rotation.x = -Math.PI / 2;
      emitterGlow.position.set(0, 0.02, 0);
      group.add(emitterGlow);

      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 1.95, 24, 1, true),
        new THREE.MeshBasicMaterial({
          color: holoBeamHex,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      cone.rotation.x = Math.PI;
      cone.position.set(0, 1.0, 0);
      group.add(cone);

      const holoGroup = new THREE.Group();
      const carbonSuitMat = new THREE.MeshStandardMaterial({
        color: 0x0c2742,
        emissive: holoBeamHex,
        emissiveIntensity: 0.95,
        roughness: 0.35,
        metalness: 0.45,
        transparent: true,
        opacity: 0.86,
        wireframe: flags.kondzioExposed,
      });
      const rimShellMat = new THREE.MeshBasicMaterial({
        color: holoMainHex,
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const geoPatternMat = new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: holoMainHex,
        emissiveIntensity: 2.8,
        transparent: true,
        opacity: 0.95,
      });

      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.072, 0.06, 0.68, 12),
          carbonSuitMat
        );
        leg.position.set(side * 0.11, 0.42, 0);
        holoGroup.add(leg);

        const legRim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.084, 0.07, 0.69, 12),
          rimShellMat
        );
        legRim.position.set(side * 0.11, 0.42, 0);
        holoGroup.add(legRim);
      }

      const holoTorso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.64, 0.22), carbonSuitMat);
      holoTorso.position.set(0, 1.06, 0);
      holoGroup.add(holoTorso);

      const torsoRim = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.66, 0.25), rimShellMat);
      torsoRim.position.set(0, 1.06, 0);
      holoGroup.add(torsoRim);

      for (const side of [-1, 1]) {
        const lapelLine = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.54, 0.022), geoPatternMat);
        lapelLine.position.set(side * 0.1, 1.06, 0.118);
        lapelLine.rotation.z = side * 0.14;
        holoGroup.add(lapelLine);

        const chevron = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.022), geoPatternMat);
        chevron.position.set(side * 0.13, 0.96, 0.118);
        chevron.rotation.z = -side * 0.35;
        holoGroup.add(chevron);
      }

      for (const side of [-1, 1]) {
        const hArm = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.052, 0.54, 10),
          carbonSuitMat
        );
        hArm.position.set(side * 0.28, 1.04, side === -1 ? 0.08 : 0.02);
        hArm.rotation.z = -side * 0.14;
        if (side === -1) hArm.rotation.x = -0.35;
        const sleevePattern = new THREE.Mesh(
          new THREE.BoxGeometry(0.02, 0.44, 0.02),
          geoPatternMat
        );
        sleevePattern.position.set(side * 0.055, 0, 0.03);
        hArm.add(sleevePattern);
        holoGroup.add(hArm);
      }

      const holoHead = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), carbonSuitMat);
      holoHead.scale.set(0.92, 1.1, 0.95);
      holoHead.position.set(0, 1.54, 0);
      holoGroup.add(holoHead);

      const holoHair = new THREE.Mesh(
        new THREE.SphereGeometry(0.144, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
        geoPatternMat
      );
      holoHair.position.set(0, 1.56, -0.015);
      holoGroup.add(holoHair);

      for (let p = 0; p < 14; p++) {
        const angle = (p / 14) * Math.PI * 2;
        const radius = 0.34 + (p % 3) * 0.08;
        const pix = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.024), geoPatternMat);
        pix.position.set(Math.cos(angle) * radius, 0.35 + p * 0.09, Math.sin(angle) * radius);
        holoGroup.add(pix);
      }

      const ring1 = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.012, 10, 28),
        new THREE.MeshBasicMaterial({
          color: holoMainHex,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        })
      );
      ring1.rotation.x = Math.PI / 2;
      ring1.position.set(0, 0.04, 0);
      holoGroup.add(ring1);
      animatedParts.holoRings!.push(ring1);
      group.add(holoGroup);
      animatedParts.holoGroup = holoGroup;
      break;
    }

    case 'console': {
      group.add(createContactShadow(0.95, tex.contactShadow));
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.74, 0.72), darkSteel);
      base.position.set(0, 0.37, 0);
      group.add(base);

      // Angled tactical keyboard deck & rear steel monitor gantry truss
      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.08, 0.36), brushedMetal);
      deck.position.set(0, 0.76, 0.24);
      deck.rotation.x = 0.22;
      group.add(deck);

      const isOff = act === 5 && flags.sharedLastCig;
      const deckLeds = new THREE.Mesh(
        new THREE.BoxGeometry(1.06, 0.02, 0.16),
        new THREE.MeshBasicMaterial({ color: isOff ? 0x1e293b : act === 5 ? 0xdc2626 : 0x38bdf8 })
      );
      deckLeds.position.set(0, 0.805, 0.24);
      deckLeds.rotation.x = 0.22;
      group.add(deckLeds);

      for (const px of [-0.52, 0.52]) {
        const gantryPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.06), brushedMetal);
        gantryPost.position.set(px, 1.06, -0.2);
        group.add(gantryPost);
      }
      const gantryBar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.055, 0.055), brushedMetal);
      gantryBar.position.set(0, 1.12, -0.2);
      group.add(gantryBar);

      const screenPalette = [0x3b82f6, 0x6366f1, 0x38bdf8, 0x818cf8, 0xfacc15];
      for (let row = 0; row < 2; row++) {
        [-0.44, 0, 0.44].forEach((mx, colIdx) => {
          const isSide2025Log = row === 0 && colIdx !== 1;
          const monColor = isOff
            ? 0x111827
            : isSide2025Log
              ? 0xfacc15
              : act === 5
                ? 0xdc2626
                : flags.thermalCrisisActive && !flags.serverCooled && colIdx === 1
                  ? 0xea580c
                  : screenPalette[(row * 3 + colIdx) % screenPalette.length];
          const mon = new THREE.Mesh(
            new THREE.BoxGeometry(0.38, 0.28, 0.05),
            new THREE.MeshStandardMaterial({
              map: tex.crtScreen,
              color: isSide2025Log ? 0xfef08a : 0xdbeafe,
              emissive: monColor,
              emissiveMap: tex.crtScreen,
              emissiveIntensity: isOff ? 0.06 : 2.1,
              roughness: 0.16,
            })
          );
          mon.position.set(mx, 0.98 + row * 0.31, -0.12 + Math.abs(colIdx - 1) * 0.09);
          mon.rotation.y = (1 - colIdx) * 0.28;
          mon.rotation.x = row === 1 ? 0.12 : 0;
          group.add(mon);
        });
      }
      break;
    }

    case 'flager_desk': {
      group.add(createContactShadow(1.35, tex.contactShadow));
      const seat = buildFlagerDesk(group, tex, act, flags);
      if (seat && hasCustomGlbSlot('flager')) {
        // Nothing left on the screens after the last cigarette: he leans back
        const done = act === 5 && flags.sharedLastCig;
        const flager = instantiateCustomGlb('flager', tex, undefined, done ? { baseClip: 'sit_rest' } : {})!;
        const face = buildFlagerFace(act, flags);
        wearOnHead(flager.root, face.root);
        seat.add(flager.root);
        animatedParts.seat = seat;
        if (flager.animator) animatedParts.animator = flager.animator;
        if (face.visor) animatedParts.beaconMesh = face.visor;
        break;
      }
      if (!seat) {
        const deskMat = new THREE.MeshStandardMaterial({
          color: 0x262c36,
          roughness: 0.65,
          metalness: 0.35,
        });
        const mainDeskTop = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.78), deskMat);
        mainDeskTop.position.set(0, 0.74, 0.05);
        group.add(mainDeskTop);

        const leftWingTop = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.92), deskMat);
        leftWingTop.position.set(-0.62, 0.74, 0.45);
        group.add(leftWingTop);

        for (const [tx, tz] of [
          [-0.72, 0.78],
          [-0.28, 0.62],
          [0.64, 0.12],
        ]) {
          const pcTower = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.44), darkSteel);
          pcTower.position.set(tx, 0.24, tz);
          group.add(pcTower);
        }

        const isOff = act === 5 && flags.sharedLastCig;
        const arcCols = [-0.62, -0.21, 0.21, 0.62];
        for (let tier = 0; tier < 3; tier++) {
          arcCols.forEach((mx, cIdx) => {
            if (tier === 2 && (cIdx === 0 || cIdx === 3)) return;
            const is2025Log = tier === 0 && cIdx === 0;
            const screenHex = isOff
              ? 0x111827
              : is2025Log
                ? 0xfacc15
                : act === 5
                  ? 0xdc2626
                  : cIdx === 3
                    ? 0x818cf8
                    : 0x3b82f6;
            const monFrame = new THREE.Mesh(
              new THREE.BoxGeometry(0.38, 0.26, 0.045),
              new THREE.MeshStandardMaterial({
                map: tex.crtScreen,
                color: is2025Log ? 0xfef08a : 0xdbeafe,
                emissive: screenHex,
                emissiveMap: tex.crtScreen,
                emissiveIntensity: isOff ? 0.06 : 2.35,
                roughness: 0.15,
              })
            );
            const curveZ = -0.18 + Math.pow(Math.abs(mx) * 1.15, 2) * 0.55;
            monFrame.position.set(mx, 0.92 + tier * 0.28, curveZ);
            monFrame.rotation.y = -mx * 0.62;
            monFrame.rotation.x = tier * 0.08;
            group.add(monFrame);
          });
        }

        const oscBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.26), brushedMetal);
        oscBox.position.set(0.66, 0.88, 0.18);
        oscBox.rotation.y = -0.35;
        group.add(oscBox);

        const oscScreen = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.13, 0.02),
          new THREE.MeshStandardMaterial({
            color: 0x4ade80,
            emissive: 0x22c55e,
            emissiveIntensity: isOff ? 0.15 : 2.6,
          })
        );
        oscScreen.position.set(-0.04, 0.02, 0.135);
        oscBox.add(oscScreen);

        const kb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.16), darkSteel);
        kb.position.set(-0.05, 0.785, 0.22);
        group.add(kb);

        const floorCableMat = new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.75 });
        for (let c = 0; c < 5; c++) {
          const curve = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(-0.7 + c * 0.32, 0.72, -0.22),
            new THREE.Vector3(-0.85 + c * 0.35, 0.03, 0.35 + (c % 2) * 0.25),
            new THREE.Vector3(-0.95 + c * 0.42, 0.025, 1.05)
          );
          group.add(
            new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.026, 7, false), floorCableMat)
          );
        }

        const buildSwivelChair = (cx: number, cz: number, rotY: number, leatherHex: number) => {
          const cg = new THREE.Group();
          cg.position.set(cx, 0, cz);
          cg.rotation.y = rotY;
          const chairMat = new THREE.MeshStandardMaterial({ color: leatherHex, roughness: 0.62 });
          const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.38, 8), darkSteel);
          ped.position.y = 0.2;
          cg.add(ped);
          const baseCross = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 5), darkSteel);
          baseCross.position.y = 0.04;
          cg.add(baseCross);
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.42), chairMat);
          seat.position.y = 0.42;
          cg.add(seat);
          const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.48, 0.07), chairMat);
          backrest.position.set(0, 0.68, -0.18);
          backrest.rotation.x = -0.1;
          cg.add(backrest);
          group.add(cg);
        };

        buildSwivelChair(-0.06, 0.56, Math.PI, 0x2b2623);
        buildSwivelChair(0.58, 0.78, -0.45, 0x3d2b1f);
      }

      const flagerRig = new THREE.Group();
      flagerRig.position.set(seat ? FLAGER_SEAT.x : -0.06, 0.02, seat ? FLAGER_SEAT.z : 0.52);
      flagerRig.rotation.y = Math.PI;
      const coatMat = new THREE.MeshStandardMaterial({
        color: 0x181e26,
        roughness: 0.68,
        metalness: 0.28,
      });
      const vestMat = new THREE.MeshStandardMaterial({
        color: 0x11151b,
        roughness: 0.52,
        metalness: 0.45,
      });

      const fTorsoGroup = new THREE.Group();
      fTorsoGroup.position.set(0, 0.78, 0);
      fTorsoGroup.userData.baseY = 0.78;
      fTorsoGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.27), coatMat));

      for (const pxOff of [-0.12, 0, 0.12]) {
        const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.14, 0.05), vestMat);
        pouch.position.set(pxOff, -0.04, 0.155);
        fTorsoGroup.add(pouch);
      }

      for (const side of [-1, 1]) {
        const fArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.46, 10), coatMat);
        fArm.position.set(side * 0.27, 0.02, 0.16);
        fArm.rotation.x = -0.95;
        fTorsoGroup.add(fArm);
      }
      flagerRig.add(fTorsoGroup);
      animatedParts.npcTorso = fTorsoGroup;

      const fHeadGroup = new THREE.Group();
      fHeadGroup.position.set(0, 1.18, 0);
      fHeadGroup.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 12, 10),
          new THREE.MeshStandardMaterial({ color: 0xd0a78b, roughness: 0.62 })
        )
      );

      const tacticalHood = new THREE.Mesh(
        new THREE.SphereGeometry(0.165, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.72),
        coatMat
      );
      tacticalHood.position.set(0, 0.02, -0.02);
      fHeadGroup.add(tacticalHood);

      const visorOff = flagerVisorOff(act, flags);
      const visorColor = visorOff
        ? 0x0f172a
        : flags.thermalCrisisActive
          ? 0xea580c
          : 0x38bdf8;
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.085, 0.06),
        new THREE.MeshStandardMaterial({
          color: visorColor,
          emissive: visorOff ? 0x000000 : visorColor,
          emissiveIntensity: visorOff ? 0 : 3.1,
          roughness: 0.15,
          metalness: 0.9,
        })
      );
      visor.position.set(0.04, 0.02, 0.135);
      fHeadGroup.add(visor);

      const neckStudMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 2.4,
      });
      for (let s = 0; s < 3; s++) {
        const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8), neckStudMat);
        stud.rotation.x = Math.PI / 2;
        stud.position.set(0, -0.02 - s * 0.04, -0.145);
        fHeadGroup.add(stud);
      }

      if (flags.sharedLastCig || act === 5) {
        const flagerCig = new THREE.Mesh(
          new THREE.CylinderGeometry(0.011, 0.011, 0.08, 8),
          new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 })
        );
        flagerCig.rotation.x = Math.PI / 2;
        flagerCig.position.set(-0.04, -0.05, 0.165);
        fHeadGroup.add(flagerCig);

        const flagerEmber = new THREE.Mesh(
          new THREE.SphereGeometry(0.015, 8, 8),
          new THREE.MeshStandardMaterial({
            color: 0xff3b30,
            emissive: 0xef4444,
            emissiveIntensity: 3.8,
          })
        );
        flagerEmber.position.set(-0.04, -0.05, 0.21);
        fHeadGroup.add(flagerEmber);
      }

      flagerRig.add(fHeadGroup);
      group.add(flagerRig);
      animatedParts.npcHead = fHeadGroup;
      if (!visorOff) {
        animatedParts.beaconMesh = visor;
      }
      break;
    }

    case 'apocalypse_board': {
      // Tablica Apokalipsy: plywood board on the north wall (group centre = middle of 2 tiles)
      const vision = isDanekVision(flags);
      const wood = new THREE.MeshStandardMaterial({ color: 0x4a3423, roughness: 0.8 });
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.86, 1.2, 0.04), wood);
      board.position.set(0, 1.45, -0.46);
      group.add(board);
      const mapPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.7, 1.06),
        new THREE.MeshStandardMaterial({ map: getDistrictMapTexture(), roughness: 0.9 })
      );
      mapPlane.position.set(0, 1.45, -0.437);
      group.add(mapPlane);
      const paper = getPrintoutMaterial();
      for (const [px, py, rz] of [
        [-0.98, 1.85, 0.12],
        [0.99, 1.2, -0.1],
        [-0.9, 0.98, -0.06],
      ] as Array<[number, number, number]>) {
        const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.34), paper);
        sheet.position.set(px, py, -0.432);
        sheet.rotation.z = rz;
        group.add(sheet);
      }
      // pins, and red twisted pair strung between them
      const pins: Array<[number, number]> = [
        [-0.62, 1.7],
        [-0.3, 1.25],
        [0.05, 1.62],
        [0.38, 1.4],
        [0.66, 1.78],
        [0.2, 1.08],
        [-0.55, 1.05],
      ];
      const pinMats = [0xef4444, 0xfacc15, 0x22d3ee, 0xa855f7].map(
        (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 })
      );
      pins.forEach(([px, py], i) => {
        const pin = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), pinMats[i % pinMats.length]);
        pin.position.set(px, py, -0.41);
        group.add(pin);
      });
      const stringMat = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.5 });
      const links: Array<[number, number]> = [[0, 1], [1, 3], [3, 2], [2, 0], [3, 4], [1, 5], [5, 3], [6, 1], [6, 5]];
      for (const [a, b] of links) {
        const [ax, ay] = pins[a];
        const [bx, by] = pins[b];
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(ax, ay, -0.41),
          new THREE.Vector3((ax + bx) / 2, (ay + by) / 2 - 0.05, -0.4),
          new THREE.Vector3(bx, by, -0.41)
        );
        group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.0045, 4, false), stringMat));
      }
      // the anomaly: a dull red sticker normally, a throbbing beacon during a vision
      const anomaly = new THREE.Mesh(
        new THREE.CircleGeometry(0.055, 20),
        new THREE.MeshStandardMaterial({
          color: 0xff3b30,
          emissive: 0xef4444,
          emissiveIntensity: vision ? 2.4 : 0.35,
        })
      );
      anomaly.position.set(0.38, 1.4, -0.405);
      group.add(anomaly);
      if (vision) {
        animatedParts.beaconMesh = anomaly;
        const glow = new THREE.PointLight(0xff2a2a, 1.6, 3.2, 2);
        glow.position.set(0.38, 1.45, -0.1);
        group.add(glow);
      }
      break;
    }

    case 'crt_stack': {
      // Ściana kineskopów: steel rack in the NE corner, six CRTs facing Danek's mattress
      group.add(createContactShadow(0.6, tex.contactShadow));
      const vision = isDanekVision(flags);
      const rackMat = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.55, metalness: 0.7 });
      for (const sx of [-0.42, 0.42]) {
        for (const sz of [-0.42, -0.02]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.75, 0.035), rackMat);
          post.position.set(sx, 0.875, sz);
          group.add(post);
        }
      }
      for (const y of [0.05, 0.6, 1.15]) {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.03, 0.46), rackMat);
        shelf.position.set(0, y, -0.22);
        group.add(shelf);
      }
      const palette = vision ? [0xef4444, 0xdc2626, 0xf87171] : [0x22d3ee, 0xa855f7, 0x22c55e, 0x38bdf8];
      const slots: Array<[number, number]> = [
        [-0.22, 0.27],
        [0.22, 0.27],
        [-0.22, 0.82],
        [0.22, 0.82],
        [-0.2, 1.37],
        [0.21, 1.37],
      ];
      slots.forEach(([mx, my], i) => {
        const color = palette[i % palette.length];
        const screenMat = new THREE.MeshStandardMaterial({
          map: tex.crtScreen,
          // The screen texture is cyan, so in a vision the red has to come from a flat emissive.
          color: vision ? color : 0xffffff,
          emissive: color,
          emissiveMap: vision ? null : tex.crtScreen,
          emissiveIntensity: i === 4 ? 0.15 : vision ? 0.55 : 1.5,
          roughness: 0.12,
          side: THREE.DoubleSide,
        });
        addCrtMonitor(group, mx, my, -0.2, -0.32 + (i % 2) * 0.12, 0.72, { darkSteel, mattePlastic, screen: screenMat }, false);
      });
      const crtGlow = new THREE.PointLight(vision ? 0xff3030 : 0x4cc9f0, vision ? 1.5 : 1.1, 3.6, 2);
      crtGlow.position.set(-0.3, 0.9, 0.35);
      group.add(crtGlow);
      const bundle = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.3, 1.5, -0.45),
        new THREE.Vector3(0.38, 0.9, -0.47),
        new THREE.Vector3(0.3, 0.05, -0.4),
      ]);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(bundle, 10, 0.035, 6, false), mattePlastic));
      break;
    }

    case 'danek_jar': {
      // Danek's laboratory: a stool, a pickle jar with a USB immersion heater, a syringe
      group.add(createContactShadow(0.35, tex.contactShadow));
      const stoolMat = new THREE.MeshStandardMaterial({ color: 0x5a3b26, roughness: 0.75 });
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 16), stoolMat);
      seat.position.y = 0.46;
      group.add(seat);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.46, 6), stoolMat);
        leg.position.set(Math.cos(a) * 0.13, 0.23, Math.sin(a) * 0.13);
        leg.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12);
        group.add(leg);
      }
      const stage = flags.danekStage;
      const liquidHex = isDanekVision(flags) ? 0xe11d48 : /_gather$/.test(stage) ? 0x5b4a2a : 0x7c3aed;
      const liquid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.11, 16),
        new THREE.MeshStandardMaterial({
          color: liquidHex,
          emissive: liquidHex,
          emissiveIntensity: isDanekVision(flags) ? 1.6 : 0.45,
          roughness: 0.2,
        })
      );
      liquid.position.set(0, 0.54, 0);
      group.add(liquid);
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, 0.18, 18, 1, true),
        new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.32, roughness: 0.05, side: THREE.DoubleSide })
      );
      glass.position.set(0, 0.57, 0);
      glass.userData.keepStandardPBR = true;
      group.add(glass);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.02, 16), brushedMetal);
      lid.position.set(0, 0.67, 0);
      group.add(lid);
      const copper = new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.35, metalness: 0.85 });
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 6, 18), copper);
      coil.position.set(0.01, 0.53, 0);
      coil.rotation.x = Math.PI / 2;
      group.add(coil);
      const usbLead = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.02, 0.68, 0),
        new THREE.Vector3(0.12, 0.75, 0.05),
        new THREE.Vector3(0.24, 0.4, 0.1),
        new THREE.Vector3(0.34, 0.02, 0.2),
      ]);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(usbLead, 14, 0.008, 5, false), mattePlastic));
      const syringe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8),
        new THREE.MeshStandardMaterial({ color: 0xe5e7eb, transparent: true, opacity: 0.7 })
      );
      syringe.position.set(-0.12, 0.49, 0.06);
      syringe.rotation.set(Math.PI / 2, 0, 0.6);
      group.add(syringe);
      break;
    }

    case 'anomaly_cache': {
      // A cache Danek "saw": a small vent stash plus his red eye glyph
      const { stash } = buildVentStash(tex, darkSteel, brushedMetal);
      stash.scale.setScalar(0.62);
      stash.position.z = -0.12;
      group.add(stash);
      const glyph = new THREE.Mesh(
        new THREE.RingGeometry(0.07, 0.1, 24),
        new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xef4444, emissiveIntensity: 2.0, side: THREE.DoubleSide })
      );
      glyph.rotation.x = -Math.PI / 2;
      glyph.position.set(0, 0.012, 0.32);
      group.add(glyph);
      const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), glyph.material);
      pupil.rotation.x = -Math.PI / 2;
      pupil.position.set(0, 0.013, 0.32);
      group.add(pupil);
      animatedParts.beaconMesh = glyph;
      break;
    }

    case 'vent_stash': {
      const { stash, led } = buildVentStash(tex, darkSteel, brushedMetal);
      group.add(stash);
      animatedParts.beaconMesh = led;
      break;
    }

    case 'crypto_miner': {
      group.add(createContactShadow(0.68, tex.contactShadow));
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.64, 0.56), darkSteel);
      frame.position.set(0, 0.32, 0);
      group.add(frame);

      const ledHex =
        flags.minerState === 'hijacked'
          ? 0x38bdf8
          : flags.minerState === 'cut'
            ? 0x1e293b
            : 0xf59e0b;
      const ledIntensity = flags.minerState === 'cut' ? 0 : 2.8;

      for (let g = 0; g < 4; g++) {
        const gx = -0.28 + g * 0.19;
        const gpu = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.4, 0.44), brushedMetal);
        gpu.position.set(gx, 0.78, 0);
        group.add(gpu);

        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(0.085, 0.055, 0.38),
          new THREE.MeshStandardMaterial({
            color: ledHex,
            emissive: ledHex,
            emissiveIntensity: ledIntensity,
          })
        );
        strip.position.set(gx, 0.99, 0);
        group.add(strip);

        if (flags.minerState !== 'cut') {
          const gpuFan = createSpinningFan(0.08, ledHex);
          gpuFan.position.set(gx, 0.78, 0.23);
          group.add(gpuFan);
          animatedParts.rotors!.push(gpuFan);
        }
        if (g === 0 && flags.minerState !== 'cut') {
          animatedParts.beaconMesh = strip;
        }
      }
      break;
    }

    case 'coolant_valve': {
      group.add(createContactShadow(0.58, tex.contactShadow));
      const tankMat = new THREE.MeshStandardMaterial({
        color: flags.serverCooled ? 0x0369a1 : 0x334155,
        normalMap: tex.metalNormal,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughness: 0.28,
        metalness: 0.85,
      });
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 1.4, 18), tankMat);
      tank.position.set(0, 0.7, 0);
      group.add(tank);

      const gaugeColor = flags.serverCooled ? 0x38bdf8 : 0xf97316;
      const wheel = new THREE.Mesh(
        new THREE.TorusGeometry(0.21, 0.038, 10, 20),
        new THREE.MeshStandardMaterial({
          color: gaugeColor,
          emissive: gaugeColor,
          emissiveIntensity: 2.5,
          roughness: 0.2,
        })
      );
      wheel.position.set(0, 1.05, 0.32);
      group.add(wheel);
      animatedParts.beaconMesh = wheel;
      if (flags.serverCooled) {
        animatedParts.rotors!.push(wheel);
      }
      break;
    }

    case 'streetlamp': {
      group.add(createContactShadow(0.65, tex.contactShadow));
      const rustIronMat = new THREE.MeshStandardMaterial({
        color: 0x333942,
        normalMap: tex.metalNormal,
        normalScale: new THREE.Vector2(0.5, 0.5),
        roughness: 0.62,
        metalness: 0.72,
      });

      const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.44, 8), rustIronMat);
      basePlinth.position.set(0, 0.22, 0);
      group.add(basePlinth);

      const accessHatch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.04), darkSteel);
      accessHatch.position.set(0, 0.24, 0.21);
      group.add(accessHatch);

      // Slightly crooked weathered streetlamp pole
      const polePivot = new THREE.Group();
      polePivot.position.set(0, 0.38, 0);
      polePivot.rotation.z = -0.095;
      polePivot.rotation.x = 0.04;
      group.add(polePivot);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.095, 2.95, 10), rustIronMat);
      pole.position.set(0, 1.48, 0);
      polePivot.add(pole);

      const collarRing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 10), darkSteel);
      collarRing.position.set(0, 0.92, 0);
      polePivot.add(collarRing);

      // Strapped-on electrical junction box & pasted street flyer
      const poleBox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.14), darkSteel);
      poleBox.position.set(0.09, 1.52, 0.04);
      polePivot.add(poleBox);

      const flyer = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.16, 0.012),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 })
      );
      flyer.position.set(0, 1.18, 0.088);
      flyer.rotation.z = 0.09;
      polePivot.add(flyer);

      // Smooth curved gooseneck tubular cantilever arm
      const gooseCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, 2.86, 0),
        new THREE.Vector3(0, 3.3, 0.24),
        new THREE.Vector3(0, 3.08, 0.76)
      );
      const gooseArm = new THREE.Mesh(
        new THREE.TubeGeometry(gooseCurve, 12, 0.042, 8, false),
        rustIronMat
      );
      polePivot.add(gooseArm);

      // Ribbed cobra-head luminaire housing
      const fixtureHood = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.62), darkSteel);
      fixtureHood.position.set(0, 3.04, 0.78);
      polePivot.add(fixtureHood);

      const fixtureCap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.46), brushedMetal);
      fixtureCap.position.set(0, 3.11, 0.74);
      polePivot.add(fixtureCap);

      const lampTube = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.045, 0.5),
        new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          emissive: 0xbae6fd,
          emissiveIntensity: 3.8,
          roughness: 0.15,
        })
      );
      lampTube.position.set(0, 2.96, 0.78);
      polePivot.add(lampTube);
      animatedParts.beaconMesh = lampTube;

      // Cold uneven pool of fluorescent light cone feathered smoothly into dark rain smog
      const lightCone = new THREE.Mesh(
        new THREE.ConeGeometry(1.85, 3.2, 22, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xbae6fd,
          alphaMap: tex.lightBeamFade,
          transparent: true,
          opacity: 0.18,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      lightCone.position.set(-0.22, 1.52, 0.72);
      group.add(lightCone);

      const groundGlow = new THREE.Mesh(
        new THREE.CircleGeometry(1.75, 26),
        new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          alphaMap: tex.puddleAlpha,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      groundGlow.rotation.x = -Math.PI / 2;
      groundGlow.position.set(-0.22, 0.022, 0.72);
      group.add(groundGlow);
      break;
    }

    case 'npc_melci': {
      group.add(createContactShadow(0.46, tex.contactShadow));
      const melciPivot = new THREE.Group();
      // Slight relaxed lean back toward the streetlamp behind her
      melciPivot.rotation.y = -0.35;
      group.add(melciPivot);

      const leatherMat = new THREE.MeshStandardMaterial({
        color: 0x161822,
        roughness: 0.24,
        metalness: 0.42,
      });
      const pantsMat = new THREE.MeshStandardMaterial({
        color: 0x1e2230,
        roughness: 0.65,
        metalness: 0.18,
      });
      const bootMat = new THREE.MeshStandardMaterial({
        color: 0x0f1218,
        roughness: 0.35,
        metalness: 0.45,
      });
      const skinMat = new THREE.MeshStandardMaterial({
        color: 0xdec0ab,
        roughness: 0.56,
      });
      const hairMat = new THREE.MeshStandardMaterial({
        color: 0x121118,
        roughness: 0.76,
      });
      const implantVioletMat = new THREE.MeshStandardMaterial({
        color: 0xd8b4fe,
        emissive: 0xc084fc,
        emissiveIntensity: 3.1,
        roughness: 0.15,
      });
      const holoCyanMat = new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x22d3ee,
        emissiveIntensity: 2.6,
        transparent: true,
        opacity: 0.85,
      });

      // Legs & boots in casual leaning stance
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.56, 10), pantsMat);
        leg.position.set(side * 0.095, 0.34, side === 1 ? 0.05 : -0.02);
        leg.rotation.x = side === 1 ? 0.1 : -0.06;
        melciPivot.add(leg);

        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.21), bootMat);
        boot.position.set(side * 0.095, 0.06, side === 1 ? 0.09 : 0.01);
        melciPivot.add(boot);
      }

      const melciTorso = new THREE.Group();
      melciTorso.position.set(0, 0.62, 0);
      melciTorso.userData.baseY = 0.62;
      melciPivot.add(melciTorso);
      animatedParts.npcTorso = melciTorso;

      // Glossy synthetic leather jacket + upturned collar
      const jacket = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.21), leatherMat);
      jacket.position.set(0, 0.24, 0);
      melciTorso.add(jacket);

      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.24), leatherMat);
      collar.position.set(0, 0.5, -0.02);
      melciTorso.add(collar);

      const zipperTrim = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.44, 0.02), brushedMetal);
      zipperTrim.position.set(0.04, 0.24, 0.11);
      melciTorso.add(zipperTrim);

      // Left arm raised slightly with e-cigarette
      const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.44, 10), leatherMat);
      leftArm.position.set(-0.22, 0.27, 0.1);
      leftArm.rotation.x = -0.68;
      leftArm.rotation.z = 0.18;
      melciTorso.add(leftArm);

      const ecigBody = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.11, 8), brushedMetal);
      ecigBody.rotation.x = Math.PI / 2;
      ecigBody.position.set(-0.22, 0.39, 0.27);
      melciTorso.add(ecigBody);

      const ecigTip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), holoCyanMat);
      ecigTip.position.set(-0.22, 0.39, 0.33);
      melciTorso.add(ecigTip);

      // E-cig vapor wisps
      const vaporGroup = new THREE.Group();
      const vaporMat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      });
      for (let v = 0; v < 3; v++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.024 + v * 0.012, 8, 8), vaporMat);
        puff.position.set(-0.2 + v * 0.03, 0.48 + v * 0.08, 0.3 + v * 0.02);
        vaporGroup.add(puff);
      }
      melciTorso.add(vaporGroup);
      animatedParts.steamGroup = vaporGroup;

      // Right arm glancing at glowing wrist holo-interface
      const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.44, 10), leatherMat);
      rightArm.position.set(0.22, 0.24, 0.12);
      rightArm.rotation.x = -0.82;
      rightArm.rotation.z = -0.22;
      melciTorso.add(rightArm);

      const wristHolo = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.12), holoCyanMat);
      wristHolo.position.set(0.16, 0.36, 0.3);
      wristHolo.rotation.set(-0.45, -0.25, 0);
      melciTorso.add(wristHolo);

      // Head + dark tousled hair + glowing cheap optical eye implant
      const melciHead = new THREE.Group();
      melciHead.position.set(0, 1.24, 0.01);
      melciPivot.add(melciHead);
      animatedParts.npcHead = melciHead;

      const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), skinMat);
      headSphere.scale.set(0.92, 1.08, 0.94);
      melciHead.add(headSphere);

      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.68),
        hairMat
      );
      hairCap.position.set(0, 0.025, -0.015);
      melciHead.add(hairCap);

      const hairBobBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.12), hairMat);
      hairBobBack.position.set(0, -0.04, -0.09);
      melciHead.add(hairBobBack);

      // Cheap glowing violet-cyan optical eye implant on left eye
      const opticHousing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.045), darkSteel);
      opticHousing.position.set(0.048, 0.015, 0.122);
      melciHead.add(opticHousing);

      const opticLens = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), implantVioletMat);
      opticLens.position.set(0.048, 0.015, 0.145);
      melciHead.add(opticLens);
      animatedParts.beaconMesh = opticLens;
      break;
    }

    case 'ewaste_pile': {
      group.add(createContactShadow(0.68, tex.contactShadow));
      const bagMat = new THREE.MeshStandardMaterial({
        color: 0x11151d,
        roughness: 0.26,
        metalness: 0.22,
      });
      const bagSpecs: Array<[number, number, number, number, number]> = [
        [-0.22, 0.22, -0.08, 0.28, 0.24],
        [0.18, 0.2, 0.06, 0.26, 0.22],
        [0.0, 0.44, -0.05, 0.24, 0.21],
        [-0.08, 0.16, 0.22, 0.2, 0.17],
        [0.24, 0.15, -0.18, 0.19, 0.16],
      ];
      for (const [bx, by, bz, rx, ry] of bagSpecs) {
        const bag = new THREE.Mesh(new THREE.IcosahedronGeometry(rx, 1), bagMat);
        bag.scale.set(1.05, ry / rx, 0.92);
        bag.position.set(bx, by, bz);
        group.add(bag);
      }

      // Protruding green PCB boards & scrap metal heatsink
      const pcbMat = new THREE.MeshStandardMaterial({
        color: 0x059669,
        emissive: 0x064e3b,
        emissiveIntensity: 0.4,
        roughness: 0.32,
        metalness: 0.45,
      });
      const pcb1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.025), pcbMat);
      pcb1.position.set(-0.26, 0.42, 0.12);
      pcb1.rotation.set(0.35, 0.5, -0.4);
      group.add(pcb1);

      const heatsink = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.14), brushedMetal);
      heatsink.position.set(0.24, 0.36, 0.15);
      heatsink.rotation.set(-0.2, 0.4, 0.3);
      group.add(heatsink);
      break;
    }

    case 'street_junction': {
      group.add(createContactShadow(0.54, tex.contactShadow));
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.22, 0.52), darkSteel);
      plinth.position.set(0, 0.11, 0);
      group.add(plinth);

      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.18, 0.44), brushedMetal);
      cabinet.position.set(0, 0.81, 0);
      cabinet.rotation.z = 0.04;
      group.add(cabinet);

      // Bent ajar front panel from drone impact
      const ajarDoor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.96, 0.04), darkSteel);
      ajarDoor.position.set(-0.18, 0.8, 0.32);
      ajarDoor.rotation.y = -0.62;
      group.add(ajarDoor);

      // Sparking amber/orange core & damaged wires
      const sparkNode = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.08, 0),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf59e0b,
          emissiveIntensity: 3.4,
        })
      );
      sparkNode.position.set(0.08, 0.86, 0.24);
      group.add(sparkNode);
      animatedParts.beaconMesh = sparkNode;

      for (let wIdx = 0; wIdx < 3; wIdx++) {
        const wireCurve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(-0.1 + wIdx * 0.12, 0.95, 0.22),
          new THREE.Vector3(-0.05 + wIdx * 0.16, 0.58, 0.46),
          new THREE.Vector3(0.02 + wIdx * 0.1, 0.18, 0.28)
        );
        group.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(wireCurve, 8, 0.016, 6, false),
            new THREE.MeshStandardMaterial({
              color: wIdx === 1 ? 0x38bdf8 : 0xf97316,
              emissive: wIdx === 1 ? 0x0284c7 : 0xea580c,
              emissiveIntensity: 0.6,
            })
          )
        );
      }
      break;
    }

    case 'shed_door': {
      group.add(createContactShadow(0.75, tex.contactShadow));
      const rustTinMat = new THREE.MeshStandardMaterial({
        color: 0x3d3834,
        normalMap: tex.metalNormal,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughness: 0.74,
        metalness: 0.62,
      });
      const deadPanelMat = new THREE.MeshStandardMaterial({
        color: 0x263445,
        roughness: 0.68,
        metalness: 0.35,
      });
      const rustAccentMat = new THREE.MeshStandardMaterial({
        color: 0x6b3a24,
        roughness: 0.82,
        metalness: 0.48,
      });

      // Crooked corrugated-metal shed facade wedged against CyberBlok 4
      const shedBody = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.92, 0.62), rustTinMat);
      shedBody.position.set(0, 0.96, -0.14);
      shedBody.rotation.z = -0.035;
      group.add(shedBody);

      // Slanted corrugated roof overhang
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.86), rustAccentMat);
      roof.position.set(0.02, 1.96, -0.06);
      roof.rotation.x = 0.14;
      roof.rotation.z = -0.05;
      group.add(roof);

      // Corrugated vertical ribs & patched dead ad panel on left flank
      for (let r = -3; r <= 3; r++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.82, 0.04), darkSteel);
        rib.position.set(r * 0.19, 0.94, 0.18);
        group.add(rib);
      }
      const adPatch = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.68, 0.04), deadPanelMat);
      adPatch.position.set(-0.42, 1.24, 0.19);
      adPatch.rotation.z = 0.06;
      group.add(adPatch);

      // Metal shed door leaf (swung ajar if unlocked, crooked hinges if forced)
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.56, 0.07), brushedMetal);
      if (flags.shedDoorOpen) {
        doorLeaf.position.set(-0.24, 0.8, 0.36);
        doorLeaf.rotation.y = -0.78;
        if (flags.shedDoorMethod === 'forced') {
          doorLeaf.rotation.z = 0.09;
        }
      } else {
        doorLeaf.position.set(0.04, 0.8, 0.19);
      }
      group.add(doorLeaf);

      // Dark interior doorway slit when opened
      if (flags.shedDoorOpen) {
        const doorwayVoid = new THREE.Mesh(
          new THREE.PlaneGeometry(0.68, 1.52),
          new THREE.MeshBasicMaterial({ color: 0x05070a })
        );
        doorwayVoid.position.set(0.04, 0.8, 0.185);
        group.add(doorwayVoid);
      }

      // Jury-rigged electromagnetic lock box mounted next to door frame
      const emBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.12), darkSteel);
      emBox.position.set(0.5, 1.05, 0.22);
      group.add(emBox);

      const lockLedColor = flags.shedDoorOpen ? 0x22c55e : 0xef4444;
      const lockLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 10, 10),
        new THREE.MeshStandardMaterial({
          color: lockLedColor,
          emissive: lockLedColor,
          emissiveIntensity: 3.2,
          roughness: 0.2,
        })
      );
      lockLed.position.set(0.5, 1.1, 0.29);
      group.add(lockLed);
      animatedParts.beaconMesh = lockLed;
      break;
    }

    case 'transformer_station': {
      group.add(createContactShadow(0.74, tex.contactShadow));
      const rustBoxMat = new THREE.MeshStandardMaterial({
        color: 0x4b3528,
        normalMap: tex.metalNormal,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.78,
        metalness: 0.56,
      });
      const ceramicMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.25,
        metalness: 0.18,
      });

      const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.18, 0.86), darkSteel);
      basePlinth.position.set(0, 0.09, 0);
      group.add(basePlinth);

      const mainTank = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.28, 0.72), rustBoxMat);
      mainTank.position.set(0, 0.82, 0);
      group.add(mainTank);

      // Cooling radiator fins along left/right sides
      for (const side of [-1, 1] as const) {
        for (let f = -2; f <= 2; f++) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.02, 0.04), darkSteel);
          fin.position.set(side * 0.49, 0.82, f * 0.12);
          group.add(fin);
        }
      }

      // High-voltage warning hazard band across front
      const hazardPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.74, 0.18, 0.03),
        new THREE.MeshStandardMaterial({
          map: tex.hazardStripe,
          roughness: 0.55,
          metalness: 0.25,
        })
      );
      hazardPlate.position.set(0, 0.96, 0.37);
      group.add(hazardPlate);

      // 3 ribbed ceramic high-voltage bushings on top
      for (let i = -1; i <= 1; i++) {
        const insulator = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.075, 0.38, 10),
          ceramicMat
        );
        insulator.position.set(i * 0.26, 1.65, 0);
        group.add(insulator);

        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8),
          new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.35, metalness: 0.85 })
        );
        cap.position.set(i * 0.26, 1.87, 0);
        group.add(cap);
      }

      // Humming amber status indicator on front control hatch
      const humLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.038, 10, 10),
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xd97706,
          emissiveIntensity: 3.1,
        })
      );
      humLed.position.set(0.28, 1.24, 0.38);
      group.add(humLed);
      animatedParts.beaconMesh = humLed;
      break;
    }

    case 'cyber_goat': {
      group.add(createContactShadow(0.78, tex.contactShadow));

      const furMat = new THREE.MeshStandardMaterial({
        color: 0x625a52,
        roughness: 0.92,
        metalness: 0.04,
      });
      const wornFurMat = new THREE.MeshStandardMaterial({
        color: 0x47413b,
        roughness: 0.94,
        metalness: 0.05,
      });
      const copperMat = new THREE.MeshStandardMaterial({
        color: 0xb87333,
        roughness: 0.32,
        metalness: 0.86,
      });
      const chromeMat = new THREE.MeshStandardMaterial({
        color: 0xdbe4ee,
        roughness: 0.16,
        metalness: 0.94,
      });
      const hornMat = new THREE.MeshStandardMaterial({
        color: 0x2b2724,
        roughness: 0.62,
        metalness: 0.18,
      });

      const opticHex =
        flags.goatState === 'hacked'
          ? 0x22c55e
          : flags.goatState === 'calmed'
            ? 0xf59e0b
            : flags.goatState === 'forced'
              ? 0x38bdf8
              : 0xef4444;
      const opticMat = new THREE.MeshStandardMaterial({
        color: opticHex,
        emissive: opticHex,
        emissiveIntensity: 3.6,
        roughness: 0.14,
      });

      const goatPivot = new THREE.Group();
      // Face toward the shed center / player camera
      goatPivot.rotation.y = -0.58;
      group.add(goatPivot);

      // 4 grounded goat legs with dark hooves flush at y = 0
      const legOffsets: Array<[number, number]> = [
        [-0.17, 0.28],
        [0.17, 0.28],
        [-0.17, -0.28],
        [0.17, -0.28],
      ];
      for (const [lx, lz] of legOffsets) {
        const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.08, 8), hornMat);
        hoof.position.set(lx, 0.04, lz);
        goatPivot.add(hoof);

        const lowerLeg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.036, 0.34, 8),
          wornFurMat
        );
        lowerLeg.position.set(lx, 0.24, lz);
        goatPivot.add(lowerLeg);

        const upperLeg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.058, 0.044, 0.22, 8),
          furMat
        );
        upperLeg.position.set(lx, 0.48, lz);
        goatPivot.add(upperLeg);
      }

      // Breathing torso group (animated via npcTorso)
      const goatTorso = new THREE.Group();
      goatTorso.position.set(0, 0.64, 0);
      goatTorso.userData.baseY = 0.64;
      goatPivot.add(goatTorso);
      animatedParts.npcTorso = goatTorso;

      const bodyMain = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.38, 0.78), furMat);
      goatTorso.add(bodyMain);

      const rump = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 10), wornFurMat);
      rump.scale.set(1.0, 0.9, 0.85);
      rump.position.set(0, 0.01, -0.36);
      goatTorso.add(rump);

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 7), wornFurMat);
      tail.position.set(0, 0.14, -0.46);
      tail.rotation.x = -0.65;
      goatTorso.add(tail);

      // Protruding copper heatsink fins along spine and flanks
      for (let finIdx = -2; finIdx <= 2; finIdx++) {
        const dorsalFin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.028), copperMat);
        dorsalFin.position.set(0, 0.23, finIdx * 0.12);
        goatTorso.add(dorsalFin);
      }
      for (const side of [-1, 1] as const) {
        for (let sf = -1; sf <= 1; sf++) {
          const sideFin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.025), copperMat);
          sideFin.position.set(side * 0.25, 0.06, sf * 0.14);
          goatTorso.add(sideFin);
        }
      }

      // Chrome milk-dispensing module under belly with pressure valve & DRM LED
      const udderChassis = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.12, 0.18, 14),
        chromeMat
      );
      udderChassis.position.set(0, -0.22, -0.06);
      goatTorso.add(udderChassis);

      const valveNozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.022, 0.11, 10),
        chromeMat
      );
      valveNozzle.position.set(0, -0.34, -0.06);
      goatTorso.add(valveNozzle);

      const pressureWheel = new THREE.Mesh(
        new THREE.TorusGeometry(0.055, 0.013, 8, 14),
        new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4, metalness: 0.6 })
      );
      pressureWheel.position.set(0.14, -0.22, -0.06);
      pressureWheel.rotation.y = Math.PI / 2;
      goatTorso.add(pressureWheel);

      const drmLed = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), opticMat);
      drmLed.position.set(0, -0.22, 0.09);
      goatTorso.add(drmLed);
      animatedParts.beaconMesh = drmLed;

      // Neck & articulated chewing head (animated via npcHead)
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 10), furMat);
      neck.position.set(0, 0.18, 0.38);
      neck.rotation.x = 0.55;
      goatTorso.add(neck);

      const goatHead = new THREE.Group();
      goatHead.position.set(0, 0.96, 0.5);
      goatPivot.add(goatHead);
      animatedParts.npcHead = goatHead;

      const skull = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.21, 0.28), furMat);
      goatHead.add(skull);

      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.2), wornFurMat);
      snout.position.set(0, -0.035, 0.2);
      goatHead.add(snout);

      const beard = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 7), wornFurMat);
      beard.position.set(0, -0.14, 0.22);
      beard.rotation.x = Math.PI;
      goatHead.add(beard);

      // Curved horns & ears + diagnostic port behind ear
      for (const side of [-1, 1] as const) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.26, 8), hornMat);
        horn.position.set(side * 0.08, 0.18, -0.05);
        horn.rotation.x = -0.62;
        horn.rotation.z = -side * 0.24;
        goatHead.add(horn);

        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.05), wornFurMat);
        ear.position.set(side * 0.15, 0.05, -0.02);
        ear.rotation.z = -side * 0.45;
        goatHead.add(ear);
      }

      // Diagnostic USB/neural jack behind right ear
      const diagPort = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.05, 8), darkSteel);
      diagPort.rotation.z = Math.PI / 2;
      diagPort.position.set(-0.125, 0.02, -0.06);
      goatHead.add(diagPort);

      // Organic left eye (+X)
      const organicEye = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x1a1715 })
      );
      organicEye.position.set(0.105, 0.03, 0.08);
      goatHead.add(organicEye);

      // Cheap glowing optical scanner replacing right eye (-X)
      const scannerHousing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.075, 0.09), darkSteel);
      scannerHousing.position.set(-0.105, 0.03, 0.08);
      goatHead.add(scannerHousing);

      const scannerLens = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), opticMat);
      scannerLens.position.set(-0.132, 0.03, 0.105);
      goatHead.add(scannerLens);

      // Chewed blue Ethernet twisted-pair cable dangling from mouth
      const ethCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0.02, -0.06, 0.29),
        new THREE.Vector3(0.08, -0.16, 0.38),
        new THREE.Vector3(0.03, -0.28, 0.34)
      );
      const ethCable = new THREE.Mesh(
        new THREE.TubeGeometry(ethCurve, 8, 0.014, 6, false),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.48 })
      );
      goatHead.add(ethCable);

      // Old car battery on the floor beside the goat + thick power cable into flank
      const batteryGroup = new THREE.Group();
      batteryGroup.position.set(-0.62, 0, -0.24);
      batteryGroup.rotation.y = 0.32;
      group.add(batteryGroup);

      const battCase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.24), mattePlastic);
      battCase.position.set(0, 0.14, 0);
      batteryGroup.add(battCase);

      const battLid = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.26), darkSteel);
      battLid.position.set(0, 0.28, 0);
      batteryGroup.add(battLid);

      const redPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.06, 8),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
      );
      redPost.position.set(-0.11, 0.32, 0);
      batteryGroup.add(redPost);

      const bluePost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.06, 8),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })
      );
      bluePost.position.set(0.11, 0.32, 0);
      batteryGroup.add(bluePost);

      const powerCableCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-0.56, 0.32, -0.22),
        new THREE.Vector3(-0.44, 0.14, -0.05),
        new THREE.Vector3(-0.18, 0.64, -0.1)
      );
      const powerCable = new THREE.Mesh(
        new THREE.TubeGeometry(powerCableCurve, 12, 0.028, 8, false),
        new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.68, metalness: 0.22 })
      );
      group.add(powerCable);

      // Dirty milk collection jar beneath the udder
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, 0.16, 12),
        new THREE.MeshStandardMaterial({
          color: flags.cyberMilkObtained ? 0x475569 : 0x7dd3fc,
          emissive: flags.cyberMilkObtained ? 0x000000 : 0x38bdf8,
          emissiveIntensity: flags.cyberMilkObtained ? 0 : 0.65,
          transparent: true,
          opacity: 0.72,
          roughness: 0.2,
        })
      );
      jar.position.set(0.04, 0.08, -0.04);
      group.add(jar);
      break;
    }

    case 'synth_grass': {
      group.add(createContactShadow(0.36, tex.contactShadow));
      const potMat = new THREE.MeshStandardMaterial({
        color: 0x7c4a32,
        roughness: 0.88,
        metalness: 0.06,
      });
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.28, 12), potMat);
      pot.position.set(0, 0.14, 0);
      group.add(pot);

      const soil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.03, 12),
        new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.96 })
      );
      soil.position.set(0, 0.27, 0);
      group.add(soil);

      const bladeMat = new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x15803d,
        emissiveIntensity: 0.45,
        roughness: 0.34,
        metalness: 0.12,
      });
      for (let i = 0; i < 11; i++) {
        const angle = (i / 11) * Math.PI * 2;
        const r = 0.04 + (i % 3) * 0.045;
        const bladeH = 0.24 + (i % 4) * 0.05;
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.026, bladeH, 5), bladeMat);
        blade.position.set(Math.cos(angle) * r, 0.28 + bladeH * 0.45, Math.sin(angle) * r);
        blade.rotation.z = -Math.cos(angle) * 0.26;
        blade.rotation.x = Math.sin(angle) * 0.26;
        group.add(blade);
      }
      break;
    }

    case 'copper_wires': {
      group.add(createContactShadow(0.42, tex.contactShadow));
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.44), darkSteel);
      crate.position.set(0, 0.12, 0);
      crate.rotation.y = 0.24;
      group.add(crate);

      const copperMat = new THREE.MeshStandardMaterial({
        color: 0xd97706,
        emissive: 0x92400e,
        emissiveIntensity: 0.35,
        roughness: 0.28,
        metalness: 0.9,
      });
      for (let c = 0; c < 3; c++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.14 - c * 0.015, 0.024, 8, 18), copperMat);
        coil.rotation.x = Math.PI / 2;
        coil.position.set(-0.04 + c * 0.03, 0.27 + c * 0.036, 0.02 - c * 0.02);
        group.add(coil);
      }

      // Loose twisted-pair scrap strand
      const scrapCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0.08, 0.3, 0.05),
        new THREE.Vector3(0.24, 0.24, 0.18),
        new THREE.Vector3(0.28, 0.04, 0.24)
      );
      group.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(scrapCurve, 8, 0.014, 6, false),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45 })
        )
      );
      break;
    }

    case 'kartofel_scrap': {
      group.add(createContactShadow(0.56, tex.contactShadow));

      // Battered old PC tower chassis lying tilted in the e-waste heap
      const oldTower = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.26, 0.46),
        new THREE.MeshStandardMaterial({
          color: 0x262e39,
          normalMap: tex.metalNormal,
          roughness: 0.62,
          metalness: 0.68,
        })
      );
      oldTower.position.set(-0.08, 0.13, -0.04);
      oldTower.rotation.y = 0.28;
      group.add(oldTower);

      // Salvaged green/teal circuit board slabs leaning on the pile
      const pcbMat = new THREE.MeshStandardMaterial({
        color: 0x115e46,
        roughness: 0.44,
        metalness: 0.36,
      });
      const pcb1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.025, 0.28), pcbMat);
      pcb1.position.set(0.18, 0.16, 0.14);
      pcb1.rotation.set(0.35, -0.4, 0.18);
      group.add(pcb1);

      const pcb2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.024, 0.24), pcbMat);
      pcb2.position.set(-0.16, 0.28, 0.06);
      pcb2.rotation.set(-0.14, 0.52, -0.1);
      group.add(pcb2);

      // Brushed aluminum heatsink block
      const heatsink = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.16), brushedMetal);
      heatsink.position.set(0.22, 0.06, -0.18);
      heatsink.rotation.y = -0.3;
      group.add(heatsink);

      // Tangled scrap copper & cyan cables draping over the pile
      const scrapWireA = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-0.3, 0.24, 0.12),
        new THREE.Vector3(0.02, 0.34, 0.26),
        new THREE.Vector3(0.34, 0.03, 0.18)
      );
      group.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(scrapWireA, 10, 0.016, 6, false),
          new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.32, metalness: 0.85 })
        )
      );

      // Kartofel-Bank prototype resting on top while not yet collected
      if (!flags.kartofelFound) {
        const protoGroup = new THREE.Group();
        protoGroup.position.set(0.02, 0.31, 0.02);
        protoGroup.rotation.set(0.08, 0.42, 0.05);

        const usbBody = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.065, 0.085),
          new THREE.MeshStandardMaterial({ color: 0x0f1318, roughness: 0.55, metalness: 0.2 })
        );
        protoGroup.add(usbBody);

        const tapeWrap = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.072, 0.092),
          new THREE.MeshStandardMaterial({ color: 0x090b0e, roughness: 0.28, metalness: 0.08 })
        );
        protoGroup.add(tapeWrap);

        // Copper & zinc protruding electrodes
        const copperProng = new THREE.Mesh(
          new THREE.ConeGeometry(0.012, 0.11, 6),
          new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.25, metalness: 0.92 })
        );
        copperProng.rotation.z = -Math.PI / 2;
        copperProng.position.set(0.14, 0, -0.02);
        protoGroup.add(copperProng);

        const zincProng = new THREE.Mesh(
          new THREE.ConeGeometry(0.012, 0.11, 6),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.9 })
        );
        zincProng.rotation.z = -Math.PI / 2;
        zincProng.position.set(0.14, 0, 0.02);
        protoGroup.add(zincProng);

        // Dim red 0% battery LED beacon
        const deadLed = new THREE.Mesh(
          new THREE.SphereGeometry(0.026, 8, 8),
          new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0xef4444,
            emissiveIntensity: 3.0,
          })
        );
        deadLed.position.set(-0.04, 0.045, 0);
        protoGroup.add(deadLed);
        animatedParts.beaconMesh = deadLed;

        group.add(protoGroup);
      }
      break;
    }

    case 'paulina_crate': {
      group.add(createContactShadow(0.54, tex.contactShadow));
      const isOpened = Boolean(flags.paulinaCrateOpened);

      // Slatted wooden/rubber insulation pallet under the hydroponic crate
      const palletMat = new THREE.MeshStandardMaterial({
        color: 0x2b2118,
        roughness: 0.92,
        metalness: 0.08,
      });
      for (const pz of [-0.18, 0, 0.18]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.03, 0.11), palletMat);
        slat.position.set(0, 0.015, pz);
        group.add(slat);
      }

      // Industrial hydroponics crate frame & walls
      const crateBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.34, 0.48),
        new THREE.MeshStandardMaterial({
          color: 0x1e2b24,
          normalMap: tex.metalNormal,
          roughness: 0.68,
          metalness: 0.32,
        })
      );
      crateBody.position.set(0, 0.2, 0);
      group.add(crateBody);

      // Corner metal trim posts & side carrying handles
      for (const sx of [-0.31, 0.31]) {
        for (const sz of [-0.23, 0.23]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.36, 0.048), darkSteel);
          rail.position.set(sx, 0.21, sz);
          group.add(rail);
        }
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.18), brushedMetal);
        handle.position.set(sx * 1.06, 0.26, 0);
        group.add(handle);
      }

      // Side bio-humidity gauge & copper condensation feed tube
      const gaugeBox = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.12), darkSteel);
      gaugeBox.position.set(-0.33, 0.22, 0.08);
      group.add(gaugeBox);
      const gaugeLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.018, 8, 8),
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x16a34a,
          emissiveIntensity: 2.2,
        })
      );
      gaugeLed.position.set(-0.355, 0.25, 0.08);
      group.add(gaugeLed);

      // Moist dark soil bed visible at top of crate
      const soilBed = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.06, 0.4),
        new THREE.MeshStandardMaterial({ color: 0x1c130d, roughness: 0.96, metalness: 0.02 })
      );
      soilBed.position.set(0, 0.36, 0);
      group.add(soilBed);

      // Miniature UV/emerald grow-light tube mounted along inner rim
      const growTube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.48, 8),
        new THREE.MeshStandardMaterial({
          color: 0x4ade80,
          emissive: 0x22c55e,
          emissiveIntensity: isOpened ? 0.5 : 1.9,
        })
      );
      growTube.rotation.z = Math.PI / 2;
      growTube.position.set(0, 0.38, -0.15);
      group.add(growTube);

      // Visible organic low-poly potato with small green sprout nestled in soil while unopened
      if (!isOpened) {
        const potato = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.11, 0),
          new THREE.MeshStandardMaterial({
            color: 0xb6844b,
            roughness: 0.88,
            metalness: 0.04,
          })
        );
        potato.scale.set(1.25, 0.85, 0.92);
        potato.position.set(0.02, 0.42, 0.02);
        potato.rotation.set(0.2, 0.6, 0.1);
        group.add(potato);

        const sprout = new THREE.Mesh(
          new THREE.ConeGeometry(0.022, 0.09, 5),
          new THREE.MeshStandardMaterial({
            color: 0x4ade80,
            emissive: 0x15803d,
            emissiveIntensity: 0.6,
          })
        );
        sprout.position.set(0.05, 0.49, 0.02);
        sprout.rotation.z = -0.25;
        group.add(sprout);
      }

      // Frosted polycarbonate lid (closed flat with rusted padlock OR propped open)
      const lidMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.22,
        metalness: 0.18,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      });
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.04, 0.5), lidMat);
      if (isOpened) {
        lid.position.set(0, 0.57, -0.24);
        lid.rotation.x = -1.15;
      } else {
        lid.position.set(0, 0.4, 0);
      }
      group.add(lid);

      // Front label strip ("Hydroponika – wersja beta" emerald accent)
      const labelStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.095, 0.02),
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x15803d,
          emissiveIntensity: isOpened ? 0.25 : 0.95,
          roughness: 0.4,
        })
      );
      labelStrip.position.set(0, 0.24, 0.245);
      group.add(labelStrip);

      // Rusted padlock & hasp on front clasp when still closed
      if (!isOpened) {
        const shackle = new THREE.Mesh(
          new THREE.TorusGeometry(0.032, 0.009, 6, 12),
          brushedMetal
        );
        shackle.position.set(0, 0.41, 0.26);
        group.add(shackle);

        const padlockBody = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.1, 0.05),
          new THREE.MeshStandardMaterial({
            color: 0x9a4822,
            roughness: 0.82,
            metalness: 0.58,
          })
        );
        padlockBody.position.set(0, 0.35, 0.26);
        group.add(padlockBody);
        animatedParts.beaconMesh = labelStrip;
      }
      break;
    }

    case 'inpost_locker': {
      group.add(createContactShadow(0.78, tex.contactShadow));
      const isOpened = Boolean(flags.fifiLockerOpened);
      const isActiveQuest = Boolean(flags.fifiQuestStarted || flags.logsInspected);

      // Acid-rain weathered yellow-and-charcoal parcel locker cabinet ("InPost-2026")
      const yellowRustMat = new THREE.MeshStandardMaterial({
        color: 0xb88f1c,
        normalMap: tex.metalNormal,
        roughness: 0.78,
        metalness: 0.34,
      });
      const darkCabinetMat = new THREE.MeshStandardMaterial({
        color: 0x151921,
        normalMap: tex.metalNormal,
        roughness: 0.72,
        metalness: 0.46,
      });
      const rustEdgeMat = new THREE.MeshStandardMaterial({
        color: 0x6b3a22,
        roughness: 0.88,
        metalness: 0.48,
      });
      const darkHollowMat = new THREE.MeshBasicMaterial({ color: 0x040609 });

      // Concrete foundation plinth keeping cabinet above wet puddles
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.07, 0.62), darkSteel);
      plinth.position.set(0, 0.035, 0.02);
      group.add(plinth);

      // Main cabinet carcass + procedural weathered InPost-2026 front panel
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.58, 0.54), darkCabinetMat);
      cabinet.position.set(0, 0.82, 0);
      group.add(cabinet);

      const frontGraphic = new THREE.Mesh(
        new THREE.PlaneGeometry(0.9, 1.5),
        new THREE.MeshStandardMaterial({
          map: tex.inpostFront,
          color: 0xffffff,
          roughness: 0.62,
          metalness: 0.25,
        })
      );
      frontGraphic.position.set(0, 0.82, 0.273);
      group.add(frontGraphic);

      // Sloped faded-yellow rain canopy with side steel support brackets & broken LED strip under hood
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.12, 0.74), yellowRustMat);
      canopy.position.set(0, 1.65, 0.06);
      canopy.rotation.x = 0.08;
      group.add(canopy);

      const hoodLight = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.025, 0.04),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.4,
        })
      );
      hoodLight.position.set(0, 1.58, 0.34);
      group.add(hoodLight);

      for (const bx of [-0.46, 0.46]) {
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.22), darkSteel);
        bracket.position.set(bx, 1.51, 0.3);
        group.add(bracket);
      }

      const leftStripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.56), yellowRustMat);
      leftStripe.position.set(-0.42, 0.79, 0.005);
      group.add(leftStripe);

      // Pried-open hollow upper locker cubbies with trash & dangling wires inside
      for (const [cy, rotY] of [
        [1.29, 0.88],
        [0.95, 1.15],
      ] as const) {
        const hollow = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.06), darkHollowMat);
        hollow.position.set(0.24, cy, 0.26);
        group.add(hollow);

        const bentDoor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.025), rustEdgeMat);
        bentDoor.position.set(0.42, cy - 0.01, 0.35);
        bentDoor.rotation.y = rotY;
        bentDoor.rotation.z = 0.06;
        group.add(bentDoor);

        const abandonedParcel = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.08, 0.14),
          new THREE.MeshStandardMaterial({ color: 0x784a22, roughness: 0.9 })
        );
        abandonedParcel.position.set(0.22, cy - 0.06, 0.28);
        abandonedParcel.rotation.y = 0.25;
        group.add(abandonedParcel);
      }

      // Cracked dead central touchscreen + numeric keypad + dangling USB-C service cable
      const deadScreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.34, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x090d14, roughness: 0.18, metalness: 0.65 })
      );
      deadScreen.position.set(-0.14, 0.97, 0.27);
      group.add(deadScreen);

      const keypadModule = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.035), darkSteel);
      keypadModule.position.set(-0.14, 0.72, 0.275);
      group.add(keypadModule);

      const crackLine = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.014, 0.01),
        new THREE.MeshBasicMaterial({ color: 0x64748b })
      );
      crackLine.position.set(-0.14, 0.99, 0.29);
      crackLine.rotation.z = 0.42;
      group.add(crackLine);

      const usbCableCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-0.14, 0.81, 0.28),
        new THREE.Vector3(-0.08, 0.66, 0.38),
        new THREE.Vector3(-0.15, 0.55, 0.34)
      );
      const usbCable = new THREE.Mesh(
        new THREE.TubeGeometry(usbCableCurve, 8, 0.012, 6, false),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45, metalness: 0.4 })
      );
      group.add(usbCable);

      const usbPlug = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.042, 0.022), brushedMetal);
      usbPlug.position.set(-0.15, 0.54, 0.34);
      group.add(usbPlug);

      // Bottom Locker #404 — closed with flickering status LED OR swung open showing foil-wrapped SATA SSD!
      const locker404Hollow = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.3, 0.08), darkHollowMat);
      locker404Hollow.position.set(0.08, 0.29, 0.26);
      group.add(locker404Hollow);

      if (!isOpened) {
        // Antistatic-wrapped Fifi SATA SSD sitting deep inside Locker 404
        const ssdPack = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.035, 0.14),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0284c7,
            emissiveIntensity: 0.6,
            roughness: 0.28,
            metalness: 0.75,
          })
        );
        ssdPack.position.set(0.08, 0.19, 0.27);
        group.add(ssdPack);
      }

      const locker404Door = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.3, 0.03), yellowRustMat);
      if (isOpened) {
        locker404Door.position.set(-0.22, 0.29, 0.45);
        locker404Door.rotation.y = -1.18;
      } else {
        locker404Door.position.set(0.08, 0.29, 0.285);
      }
      group.add(locker404Door);

      // Locker #404 electronic lock LED beacon
      const lockLedMat = new THREE.MeshStandardMaterial({
        color: isOpened ? 0x22c55e : isActiveQuest ? 0xfacc15 : 0xef4444,
        emissive: isOpened ? 0x16a34a : isActiveQuest ? 0xeab308 : 0x991b1b,
        emissiveIntensity: isOpened ? 0.6 : isActiveQuest ? 2.2 : 0.85,
        roughness: 0.22,
      });
      const lockLed = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.048, 0.025), lockLedMat);
      lockLed.position.set(-0.24, 0.45, 0.285);
      group.add(lockLed);

      if (!isOpened) {
        animatedParts.beaconMesh = lockLed;
      }
      break;
    }

    case 'rysiek_stall': {
      group.add(createContactShadow(0.92, tex.contactShadow));
      const isClosed = Boolean(flags.rysiekClosed);
      const gpuSold = Boolean(flags.gpuAcquired);
      const isActive = Boolean(act >= 2 && flags.logsInspected && !gpuSold && !isClosed);

      const plasticTableMat = new THREE.MeshStandardMaterial({
        color: 0x747f8f,
        roughness: 0.68,
        metalness: 0.18,
      });
      const antistaticMat = new THREE.MeshStandardMaterial({
        color: 0x0f766e,
        roughness: 0.8,
        metalness: 0.1,
      });
      const crateMat = new THREE.MeshStandardMaterial({
        color: 0x3b2f1e,
        roughness: 0.86,
        metalness: 0.1,
      });
      const tarpMat = new THREE.MeshStandardMaterial({
        color: 0x1b2333,
        roughness: 0.76,
        metalness: 0.16,
        side: THREE.DoubleSide,
      });
      const jacketFluxMat = new THREE.MeshStandardMaterial({
        color: 0x26322e,
        roughness: 0.78,
        metalness: 0.16,
      });
      const skinMat = new THREE.MeshStandardMaterial({
        color: 0xd4a98c,
        roughness: 0.64,
        metalness: 0.02,
      });

      // The frame, the table and the tools are models; null: boxes instead
      const mat = buildStall(group, tex, isClosed);
      if (mat === null) {
        // Leaning improvised work-lamp pole + rear support strut + patched rain tarp canopy
        const lampPole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.028, 2.02, 8),
          darkSteel
        );
        lampPole.position.set(-0.56, 1.01, -0.34);
        lampPole.rotation.z = -0.04;
        group.add(lampPole);

        const rightPole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.026, 1.94, 8),
          darkSteel
        );
        rightPole.position.set(0.62, 0.97, -0.34);
        rightPole.rotation.z = 0.04;
        group.add(rightPole);

        // Sloped dark waterproof tarp awning keeping acid drizzle off Rysiek's BGA hardware
        const tarpRoof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.028, 0.88), tarpMat);
        tarpRoof.position.set(0.03, 1.98, -0.02);
        tarpRoof.rotation.x = 0.16;
        tarpRoof.rotation.z = -0.03;
        group.add(tarpRoof);

        // Violet/amber patch stripe & hanging string of diagnostic LED bulbs under tarp front edge
        const tarpPatch = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.032, 0.34),
          new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.8 })
        );
        tarpPatch.position.set(-0.24, 1.99, 0.08);
        tarpPatch.rotation.x = 0.16;
        group.add(tarpPatch);

        const lampArm = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.03), brushedMetal);
        lampArm.position.set(-0.28, 1.84, -0.18);
        group.add(lampArm);
      }

      const ledLampMat = new THREE.MeshStandardMaterial({
        color: isClosed ? 0x334155 : 0xe0f2fe,
        emissive: isClosed ? 0x000000 : 0xbae6fd,
        emissiveIntensity: isClosed ? 0 : 2.8,
        roughness: 0.18,
      });
      const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.12), ledLampMat);
      lampHead.position.set(-0.04, 1.8, -0.12);
      group.add(lampHead);

      if (mat === null) {
        // Wire-mesh hardware display rack behind Rysiek with hanging salvaged motherboards & heatsinks
        const backGrid = new THREE.Mesh(
          new THREE.BoxGeometry(1.06, 0.86, 0.025),
          new THREE.MeshStandardMaterial({
            color: 0x334155,
            roughness: 0.55,
            metalness: 0.75,
            transparent: true,
            opacity: 0.55,
          })
        );
        backGrid.position.set(0.03, 1.24, -0.38);
        group.add(backGrid);

        const hangingPcb = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.2, 0.025),
          new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.45, metalness: 0.4 })
        );
        hangingPcb.position.set(-0.32, 1.32, -0.36);
        hangingPcb.rotation.z = 0.12;
        group.add(hangingPcb);

        const hangingCooler = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.05), brushedMetal);
        hangingCooler.position.set(0.34, 1.28, -0.35);
        hangingCooler.rotation.z = -0.08;
        group.add(hangingCooler);
      }

      // Broken purple billboard reflection strip on back edge
      const purpleSpill = new THREE.Mesh(
        new THREE.BoxGeometry(0.96, 0.04, 0.04),
        new THREE.MeshStandardMaterial({
          color: 0xa855f7,
          emissive: 0x9333ea,
          emissiveIntensity: isActive ? 2.1 : 0.85,
          roughness: 0.25,
        })
      );
      purpleSpill.position.set(0, 0.03, -0.42);
      group.add(purpleSpill);

      if (mat === null) {
        // Beer crate with old PSUs & colorful SATA cables (always remains as alley clutter)
        const leftCrate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.26), crateMat);
        leftCrate.position.set(-0.5, 0.13, 0.16);
        group.add(leftCrate);

        const oldPsu = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.16), darkSteel);
        oldPsu.position.set(-0.5, 0.29, 0.16);
        oldPsu.rotation.y = 0.28;
        group.add(oldPsu);
      }

      if (isClosed) {
        // Rysiek packed up after Kartofel-Bank spoof — only torn mat scrap remains
        const tornMat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.014, 0.26), antistaticMat);
        tornMat.position.set(0.05, 0.015, 0.08);
        tornMat.rotation.y = 0.42;
        group.add(tornMat);
        break;
      }

      if (mat === null) {
        // Folding plastic camping table with steel X-braces
        const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.05, 0.58), plasticTableMat);
        tableTop.position.set(0, 0.68, 0.14);
        group.add(tableTop);

        for (const [lx, lz] of [
          [-0.44, -0.08],
          [0.44, -0.08],
          [-0.44, 0.36],
          [0.44, 0.36],
        ]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.68, 6), brushedMetal);
          leg.position.set(lx, 0.34, lz);
          group.add(leg);
        }
        const crossBrace = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.025, 0.025), darkSteel);
        crossBrace.position.set(0, 0.22, 0.14);
        group.add(crossBrace);

        // Worn teal antistatic mat across table + hot-air BGA rework station, oscilloscope & yellow multimeter
        const matMesh = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.014, 0.44), antistaticMat);
        matMesh.position.set(-0.02, 0.712, 0.14);
        group.add(matMesh);

        const bgaStation = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.19), darkSteel);
        bgaStation.position.set(-0.35, 0.78, 0.04);
        group.add(bgaStation);
        const bgaReadout = new THREE.Mesh(
          new THREE.BoxGeometry(0.095, 0.038, 0.015),
          new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 2.5 })
        );
        bgaReadout.position.set(-0.35, 0.8, 0.14);
        group.add(bgaReadout);
      }

      // Solder flux tin with animated rising solder-smoke rings
      const fluxTin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.038, 0.03, 10),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4, metalness: 0.65 })
      );
      fluxTin.position.set(-0.22, 0.725, 0.26);
      group.add(fluxTin);

      const smokeGroup = new THREE.Group();
      const smokeMat = new THREE.MeshBasicMaterial({
        color: 0xc4b5fd,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      });
      for (let s = 0; s < 2; s++) {
        const wisp = new THREE.Mesh(new THREE.TorusGeometry(0.035 + s * 0.02, 0.007, 6, 12), smokeMat);
        wisp.rotation.x = Math.PI / 2;
        wisp.position.set(-0.22, 0.78 + s * 0.09, 0.26);
        smokeGroup.add(wisp);
      }
      group.add(smokeGroup);
      animatedParts.steamGroup = smokeGroup;

      if (mat === null) {
        const multimeter = new THREE.Mesh(
          new THREE.BoxGeometry(0.095, 0.032, 0.145),
          new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42 })
        );
        multimeter.position.set(0.33, 0.73, 0.24);
        multimeter.rotation.y = -0.32;
        group.add(multimeter);

        // Right-side stacked beer crates packed with radiators & SATA cables
        const rightCrate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.26), crateMat);
        rightCrate.position.set(0.56, 0.14, 0.06);
        group.add(rightCrate);

        const sataCable = new THREE.Mesh(
          new THREE.TorusGeometry(0.085, 0.016, 6, 12),
          new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 })
        );
        sataCable.position.set(0.56, 0.31, 0.06);
        sataCable.rotation.x = Math.PI / 2.2;
        group.add(sataCable);
      }

      // Massive triple-fan GTX 1080 Ti resting on the antistatic mat (until acquired!)
      if (!gpuSold) {
        const gpuBox = new THREE.Group();
        gpuBox.position.set(-0.04, (mat ?? 0.72) + 0.04, 0.15);
        gpuBox.rotation.y = 0.22;
        group.add(gpuBox);

        const shroud = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.068, 0.165),
          new THREE.MeshStandardMaterial({ color: 0x161a22, roughness: 0.34, metalness: 0.8 })
        );
        gpuBox.add(shroud);

        const heatsink = new THREE.Mesh(
          new THREE.BoxGeometry(0.37, 0.026, 0.15),
          brushedMetal
        );
        heatsink.position.set(0, 0.044, 0);
        gpuBox.add(heatsink);

        for (const fx of [-0.115, 0, 0.115]) {
          const fanRing = new THREE.Mesh(
            new THREE.CylinderGeometry(0.048, 0.048, 0.016, 12),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.38, metalness: 0.65 })
          );
          fanRing.position.set(fx, 0.058, 0);
          gpuBox.add(fanRing);
        }

        const greenStripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.018, 0.014),
          new THREE.MeshStandardMaterial({
            color: 0x22c55e,
            emissive: 0x16a34a,
            emissiveIntensity: isActive ? 2.6 : 0.9,
            roughness: 0.18,
          })
        );
        greenStripe.position.set(0, 0.012, 0.086);
        gpuBox.add(greenStripe);
        if (isActive) {
          animatedParts.beaconMesh = greenStripe;
        }
      } else {
        // Handheld payment terminal + small soldering spool after GPU is sold
        const payTerm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.16), darkSteel);
        payTerm.position.set(0.18, (mat ?? 0.715) + 0.02, 0.18);
        group.add(payTerm);
      }

      // NPC: Rysiek „BGA” standing behind the folding table (animated torso breathing & head tracking)
      const rysiek = new THREE.Group();
      rysiek.position.set(0.02, 0, -0.18);
      rysiek.userData.celMode = 'character';
      group.add(rysiek);

      // Stocky legs & heavy work boots
      for (const sx of [-0.115, 0.115]) {
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.23), darkSteel);
        boot.position.set(sx, 0.05, 0.02);
        rysiek.add(boot);

        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.088, 0.076, 0.5, 8),
          new THREE.MeshStandardMaterial({ color: 0x1b202b, roughness: 0.88 })
        );
        leg.position.set(sx, 0.29, 0);
        rysiek.add(leg);
      }

      const rTorsoGroup = new THREE.Group();
      rTorsoGroup.position.set(0, 0.82, 0);
      rTorsoGroup.userData.baseY = 0.82;
      rysiek.add(rTorsoGroup);
      animatedParts.npcTorso = rTorsoGroup;

      // Stocky torso in flux-stained work jacket + utility apron/belt
      const rTorso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.54, 0.31), jacketFluxMat);
      rTorsoGroup.add(rTorso);

      const toolBelt = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.33), darkSteel);
      toolBelt.position.set(0, -0.22, 0);
      rTorsoGroup.add(toolBelt);

      // Left & Right arms (right hand twirling Phillips screwdriver over the table)
      const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.38, 0.13), jacketFluxMat);
      lArm.position.set(-0.31, 0.02, 0.08);
      lArm.rotation.x = -0.35;
      rTorsoGroup.add(lArm);

      const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.38, 0.13), jacketFluxMat);
      rArm.position.set(0.31, 0.04, 0.12);
      rArm.rotation.x = -0.65;
      rTorsoGroup.add(rArm);
      animatedParts.npcArms = { left: lArm, right: rArm };

      const screwdriverHandle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.017, 0.017, 0.095, 8),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42 })
      );
      screwdriverHandle.position.set(0.31, -0.04, 0.3);
      screwdriverHandle.rotation.z = 0.55;
      rTorsoGroup.add(screwdriverHandle);

      const screwdriverShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.0055, 0.135, 6),
        brushedMetal
      );
      screwdriverShaft.position.set(0.24, 0.01, 0.3);
      screwdriverShaft.rotation.z = 0.55;
      rTorsoGroup.add(screwdriverShaft);

      // Head + balding cap/hair + cracked industrial magnifying monocle on left eye
      const rHeadGroup = new THREE.Group();
      rHeadGroup.position.set(0, 1.24, 0.02);
      rysiek.add(rHeadGroup);
      animatedParts.npcHead = rHeadGroup;

      const rHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.25, 0.24), skinMat);
      rHeadGroup.add(rHead);

      const rCap = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.08, 0.27),
        new THREE.MeshStandardMaterial({ color: 0x161f2e, roughness: 0.85 })
      );
      rCap.position.set(0, 0.13, 0.01);
      rHeadGroup.add(rCap);

      const monocleHousing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.054, 0.06, 12),
        brushedMetal
      );
      monocleHousing.rotation.x = Math.PI / 2;
      monocleHousing.position.set(-0.058, 0.01, 0.138);
      rHeadGroup.add(monocleHousing);

      const monocleLens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.038, 0.022, 12),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 2.1,
          roughness: 0.1,
        })
      );
      monocleLens.rotation.x = Math.PI / 2;
      monocleLens.position.set(-0.058, 0.01, 0.165);
      rHeadGroup.add(monocleLens);

      if (!animatedParts.beaconMesh && !isClosed) {
        animatedParts.beaconMesh = lampHead;
      }
      break;
    }

    case 'alley_passage': {
      const isReturnToStreet = obj.id === 'alley_to_street';
      const portalAccentHex = isReturnToStreet ? 0x38bdf8 : 0xc084fc;
      const portalGlowMat = new THREE.MeshStandardMaterial({
        color: portalAccentHex,
        emissive: portalAccentHex,
        emissiveIntensity: 2.6,
        roughness: 0.2,
      });
      const rustPostMat = new THREE.MeshStandardMaterial({
        color: 0x4b3326,
        normalMap: tex.metalNormal,
        roughness: 0.78,
        metalness: 0.55,
      });

      const arch = new THREE.Group();
      // Street east entrance faces West (-X); Alley west exit faces East (+X)
      arch.rotation.y = isReturnToStreet ? Math.PI / 2 : -Math.PI / 2;
      group.add(arch);

      // Wet steel threshold plate with directional caution stripes
      const threshold = new THREE.Mesh(
        new THREE.BoxGeometry(1.56, 0.035, 0.72),
        new THREE.MeshStandardMaterial({
          map: tex.hazardStripe,
          color: isReturnToStreet ? 0x94a3b8 : 0xc4b5fd,
          roughness: 0.52,
          metalness: 0.45,
        })
      );
      threshold.position.set(0, 0.018, 0);
      arch.add(threshold);

      // Heavy industrial steel portal columns + rusted concrete footings
      for (const sx of [-0.74, 0.74]) {
        const footing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.28), darkSteel);
        footing.position.set(sx, 0.11, 0);
        arch.add(footing);

        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.28, 0.16), rustPostMat);
        post.position.set(sx, 1.18, 0);
        arch.add(post);

        const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.72, 0.04), portalGlowMat);
        ledStrip.position.set(sx * 0.88, 1.16, 0.08);
        arch.add(ledStrip);
      }

      // Overhead industrial girder & directional sign box
      const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.2, 0.28), darkSteel);
      headerBeam.position.set(0, 2.34, 0);
      arch.add(headerBeam);

      if (!isReturnToStreet) {
        // Illuminated "ZAUŁEK >> KRAM BGA · SKRYTKA 404" marquee on Street side
        const signFace = new THREE.Mesh(
          new THREE.PlaneGeometry(1.58, 0.46),
          new THREE.MeshStandardMaterial({
            map: tex.alleySign,
            color: 0xffffff,
            emissive: 0xc084fc,
            emissiveMap: tex.alleySign,
            emissiveIntensity: 1.15,
            roughness: 0.25,
          })
        );
        signFace.position.set(0, 2.62, 0.12);
        arch.add(signFace);

        const signBacking = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.52, 0.14), darkSteel);
        signBacking.position.set(0, 2.62, 0.04);
        arch.add(signBacking);
      } else {
        // Cool street-light exit strip inside the Alley
        const exitBar = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.1, 0.06), portalGlowMat);
        exitBar.position.set(0, 2.34, 0.15);
        arch.add(exitBar);
      }

      // Propped-open rusted chain-link gate wing to sell the tucked-away alleyway threshold
      const gateWing = new THREE.Group();
      gateWing.position.set(-0.68, 0, 0.02);
      gateWing.rotation.y = 1.05;
      const gateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.68, 0.045), rustPostMat);
      gateFrame.position.set(0.38, 0.9, 0);
      gateWing.add(gateFrame);
      const gateMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.68, 1.56),
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          roughness: 0.72,
          metalness: 0.65,
          transparent: true,
          opacity: 0.35,
          side: THREE.DoubleSide,
        })
      );
      gateMesh.position.set(0.38, 0.9, 0.026);
      gateWing.add(gateMesh);
      arch.add(gateWing);

      // Pulsing ground floor directional beacon chevrons
      const floorBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.024, 0.14), portalGlowMat);
      floorBeacon.position.set(0, 0.04, 0.22);
      arch.add(floorBeacon);
      animatedParts.beaconMesh = floorBeacon;
      break;
    }
  }

  // Apply 3-step cel-shading & subtle comic outlines (BackSide for NPCs/characters, EdgesGeometry for props)
  const celMode =
    obj.kind === 'npc' || obj.kind === 'npc_melci' || obj.kind === 'cyber_goat'
      ? 'character'
      : 'prop';
  applyToonAndOutlines(group, tex.toonGradient, celMode);

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.85, w), 1.65, Math.max(0.85, h)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.set(0, 0.82, 0);
  hitProxy.userData = { interactableId: obj.id, celStyled: true };
  group.add(hitProxy);

  return { group, hitProxy, animatedParts };
}
