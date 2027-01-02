import * as THREE from 'three';
import type { ActNumber, StoryFlags, TileMapDef } from '../game/types';
import { instantiateCustomGlb, type GlbTargetSlot } from './customGlbRegistry';
import { METRO, placeCityModel } from './cityModels';
import { createContactShadow } from './models';
import type { TextureBank } from './textures';
import { getRugTexture } from './kit/kitTextures';
import { NEON, NEON_SIGN_EMISSIVE, WARM_BULB, getLocationLook } from './kit/palette';
import { signMaterial } from './kit/props';

export interface DressingResult {
  rotors: THREE.Object3D[];
}

function createSharedDressingMaterials(tex: TextureBank) {
  return {
    darkSteel: new THREE.MeshStandardMaterial({
      color: 0x1d242e,
      normalMap: tex.metalNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.42,
      metalness: 0.8,
    }),
    brushedSteel: new THREE.MeshStandardMaterial({
      color: 0x4f5c6e,
      normalMap: tex.metalNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.3,
      metalness: 0.86,
    }),
    rustMetal: new THREE.MeshStandardMaterial({
      color: 0x5c3624,
      normalMap: tex.metalNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.78,
      metalness: 0.5,
    }),
    concreteDark: new THREE.MeshStandardMaterial({
      color: 0x252d3a,
      normalMap: tex.concreteNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.84,
      metalness: 0.12,
    }),
    concreteLight: new THREE.MeshStandardMaterial({
      color: 0x3b4657,
      normalMap: tex.concreteNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.8,
      metalness: 0.14,
    }),
    matteRubber: new THREE.MeshStandardMaterial({
      color: 0x12151c,
      roughness: 0.88,
      metalness: 0.08,
    }),
    copperMat: new THREE.MeshStandardMaterial({
      color: 0xb87333,
      roughness: 0.32,
      metalness: 0.88,
    }),
    warningRed: new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.44,
      metalness: 0.32,
    }),
    glassDark: new THREE.MeshStandardMaterial({
      color: 0x0b1624,
      roughness: 0.12,
      metalness: 0.65,
      transparent: true,
      opacity: 0.76,
    }),
    cyanEmissive: new THREE.MeshStandardMaterial({
      color: NEON.cyanSoft,
      emissive: NEON.cyan,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
    amberEmissive: new THREE.MeshStandardMaterial({
      color: NEON.amber,
      emissive: NEON.amber,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
    redEmissive: new THREE.MeshStandardMaterial({
      color: NEON.red,
      emissive: NEON.red,
      emissiveIntensity: 3.0,
      roughness: 0.2,
    }),
    magentaEmissive: new THREE.MeshStandardMaterial({
      color: NEON.magenta,
      emissive: NEON.magenta,
      emissiveIntensity: 2.4,
      roughness: 0.2,
    }),
    violetEmissive: new THREE.MeshStandardMaterial({
      color: NEON.violet,
      emissive: NEON.violet,
      emissiveIntensity: 2.4,
      roughness: 0.2,
    }),
    warmBulb: new THREE.MeshStandardMaterial({
      color: WARM_BULB,
      emissive: WARM_BULB,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
  };
}

type DressingMats = ReturnType<typeof createSharedDressingMaterials>;

/** Composite 3D wall-mounted AC condenser / split unit */
function buildWallAcUnit(mats: DressingMats, isOutdoor: boolean): { group: THREE.Group; fan?: THREE.Object3D } {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(isOutdoor ? 0.68 : 0.78, isOutdoor ? 0.46 : 0.26, isOutdoor ? 0.3 : 0.22),
    isOutdoor ? mats.concreteLight : mats.brushedSteel
  );
  g.add(body);

  if (isOutdoor) {
    // Recessed fan shroud + spinning rotor + louvered grill
    const shroud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.04, 14),
      mats.matteRubber
    );
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(-0.12, 0, 0.15);
    g.add(shroud);

    const fan = new THREE.Group();
    fan.position.set(-0.12, 0, 0.175);
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.012), mats.darkSteel);
      blade.rotation.z = (b * Math.PI) / 3;
      fan.add(blade);
    }
    g.add(fan);

    // Steel L-brackets supporting unit on concrete wall
    for (const sx of [-0.24, 0.24]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.34), mats.rustMetal);
      bracket.position.set(sx, -0.24, -0.02);
      g.add(bracket);
    }

    // Side service valves & copper line
    const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.03), mats.darkSteel);
    sidePanel.position.set(0.2, 0, 0.155);
    g.add(sidePanel);

    return { group: g, fan };
  }

  // Indoor split-AC louver vent & status LED
  const ventSlit = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.04), mats.matteRubber);
  ventSlit.position.set(0, -0.06, 0.105);
  g.add(ventSlit);

  const led = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.018, 0.015), mats.cyanEmissive);
  led.position.set(0.28, 0.04, 0.112);
  g.add(led);

  const dripPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.45, 8), mats.copperMat);
  dripPipe.position.set(0.42, -0.18, -0.04);
  g.add(dripPipe);

  return { group: g };
}

/** Composite 3D industrial wall fuse box with breaker handle & vertical conduits */
function buildWallFuseBox(mats: DressingMats, tex: TextureBank): THREE.Group {
  const g = new THREE.Group();
  const glb = instantiateCustomGlb('fuse_box', tex);
  if (glb) {
    // Its back against the wall, where the back of the built box is
    const size = new THREE.Box3().setFromObject(glb.root).getSize(new THREE.Vector3());
    glb.root.position.set(0, -glb.height / 2, size.z / 2 - 0.085);
    g.add(glb.root);
  } else {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.16), mats.darkSteel);
    g.add(box);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.03), mats.brushedSteel);
    door.position.set(0, 0, 0.085);
    g.add(door);

    const hazard = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.075, 0.015),
      new THREE.MeshStandardMaterial({ map: tex.hazardStripe, roughness: 0.55 })
    );
    hazard.position.set(0, 0.14, 0.105);
    g.add(hazard);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.045), mats.warningRed);
    handle.position.set(0.14, -0.04, 0.11);
    g.add(handle);

    const statusLed = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), mats.amberEmissive);
    statusLed.position.set(-0.11, -0.14, 0.105);
    g.add(statusLed);
  }

  for (const cx of [-0.12, 0.0, 0.12]) {
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.92, 8), mats.darkSteel);
    conduit.position.set(cx, 0.72, -0.02);
    g.add(conduit);
  }

  return g;
}

/** Composite 3D cast-iron ribbed radiator flush against wall */
function buildWallRadiator(mats: DressingMats): THREE.Group {
  const g = new THREE.Group();
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.54, 0.13), mats.brushedSteel);
    fin.position.set(i * 0.095, 0.34, 0);
    g.add(fin);
  }
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.72, 8), mats.rustMetal);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(0, 0.54, 0);
  g.add(topBar);

  const botBar = topBar.clone();
  botBar.position.set(0, 0.14, 0);
  g.add(botBar);

  const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 12), mats.warningRed);
  valveWheel.position.set(0.41, 0.54, 0.02);
  g.add(valveWheel);

  return g;
}

/** Composite 3D wall-mounted CCTV surveillance camera */
function buildCctvCamera(mats: DressingMats): THREE.Group {
  const g = new THREE.Group();
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.04), mats.darkSteel);
  g.add(basePlate);

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.24, 8), mats.brushedSteel);
  arm.rotation.x = Math.PI / 2;
  arm.position.set(0, 0, 0.12);
  g.add(arm);

  const camPivot = new THREE.Group();
  camPivot.position.set(0, -0.02, 0.24);
  camPivot.rotation.set(0.32, -0.35, 0);
  g.add(camPivot);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.26), mats.brushedSteel);
  camPivot.add(housing);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.3), mats.darkSteel);
  hood.position.set(0, 0.065, 0.02);
  camPivot.add(hood);

  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.05, 10), mats.matteRubber);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, -0.005, 0.14);
  camPivot.add(lens);

  const tallyLed = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), mats.redEmissive);
  tallyLed.position.set(0.04, 0.03, 0.135);
  camPivot.add(tallyLed);

  return g;
}

/** Composite 3D recessed industrial cell door for CyberBlok corridor walls */
function buildRecessedCellDoor(mats: DressingMats, doorLabel: string, accentHex: number): THREE.Group {
  const g = new THREE.Group();

  // Outer heavy steel frame
  const frameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.04, 0.16), mats.darkSteel);
  frameLeft.position.set(-0.48, 1.02, 0.06);
  g.add(frameLeft);

  const frameRight = frameLeft.clone();
  frameRight.position.set(0.48, 1.02, 0.06);
  g.add(frameRight);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.16, 0.18), mats.darkSteel);
  lintel.position.set(0, 2.04, 0.07);
  g.add(lintel);

  // Recessed reinforced steel door leaf with horizontal ribs & kickplate
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.94, 0.07), mats.brushedSteel);
  leaf.position.set(0, 0.98, 0.02);
  g.add(leaf);

  const kickPlate = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.28, 0.025), mats.rustMetal);
  kickPlate.position.set(0, 0.17, 0.058);
  g.add(kickPlate);

  // Armored view slit & handle
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.03), mats.glassDark);
  slit.position.set(0, 1.48, 0.06);
  g.add(slit);

  const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.06), mats.darkSteel);
  handleBar.position.set(0.3, 0.96, 0.075);
  g.add(handleBar);

  // Glowing room number LED strip over lintel + RFID keypad
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 2.2,
    roughness: 0.22,
  });
  const numberPlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.03), accentMat);
  numberPlate.position.set(0, 2.04, 0.165);
  numberPlate.name = `door_plate_${doorLabel}`;
  g.add(numberPlate);

  const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.17, 0.045), mats.darkSteel);
  keypad.position.set(0.61, 1.18, 0.05);
  g.add(keypad);

  const keypadLed = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), accentMat);
  keypadLed.position.set(0.61, 1.23, 0.08);
  g.add(keypadLed);

  return g;
}

/** Composite 3D fire extinguisher inside recessed red steel wall cabinet */
function buildFireExtinguisherCabinet(mats: DressingMats): THREE.Group {
  const g = new THREE.Group();
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.64, 0.18), mats.warningRed);
  g.add(cab);

  const recess = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.54, 0.12), mats.matteRubber);
  recess.position.set(0, 0, 0.04);
  g.add(recess);

  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.38, 12), mats.warningRed);
  cylinder.position.set(0, -0.04, 0.05);
  g.add(cylinder);

  const valve = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.06), mats.brushedSteel);
  valve.position.set(0, 0.18, 0.05);
  g.add(valve);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.54, 0.015), mats.glassDark);
  glass.position.set(0, 0, 0.1);
  g.add(glass);

  return g;
}

/** Composite 3D industrial metal trash bin with overflowing scrap */
function buildIndustrialTrashBin(mats: DressingMats, shadowTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(0.36, shadowTex));

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.56, 12), mats.darkSteel);
  body.position.set(0, 0.28, 0);
  g.add(body);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.02, 8, 16), mats.brushedSteel);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 0.56, 0);
  g.add(rim);

  const liner = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.2, 0.12, 12), mats.matteRubber);
  liner.position.set(0, 0.54, 0);
  g.add(liner);

  const scrapColors = [0xd97706, 0x38bdf8, 0xb91c1c, 0x94a3b8];
  for (let i = 0; i < 4; i++) {
    const scrap = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.075, 0),
      new THREE.MeshStandardMaterial({ color: scrapColors[i], roughness: 0.72 })
    );
    scrap.position.set((i - 1.5) * 0.06, 0.61 + (i % 2) * 0.04, ((i % 2) - 0.5) * 0.08);
    g.add(scrap);
  }

  return g;
}

/** Composite 3D rolling battered office/gaming chair */
function buildOfficeChair(mats: DressingMats, shadowTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(0.36, shadowTex));

  const cushionMat = new THREE.MeshStandardMaterial({
    color: 0x202733,
    roughness: 0.78,
    metalness: 0.12,
  });
  const accentStripeMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.55,
    metalness: 0.2,
  });

  // 5-star caster base
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.26), mats.darkSteel);
    leg.position.set(Math.sin(a) * 0.12, 0.045, Math.cos(a) * 0.12);
    leg.rotation.y = a;
    g.add(leg);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.025, 8), mats.matteRubber);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(Math.sin(a) * 0.23, 0.025, Math.cos(a) * 0.23);
    g.add(wheel);
  }

  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.38, 10), mats.brushedSteel);
  piston.position.set(0, 0.24, 0);
  g.add(piston);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.42), cushionMat);
  seat.position.set(0, 0.45, 0);
  g.add(seat);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.56, 0.08), cushionMat);
  backrest.position.set(0, 0.75, -0.18);
  backrest.rotation.x = -0.12;
  g.add(backrest);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.09), accentStripeMat);
  stripe.position.set(0, 0.76, -0.18);
  stripe.rotation.x = -0.12;
  g.add(stripe);

  for (const sx of [-0.23, 0.23]) {
    const armPost = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.04), mats.darkSteel);
    armPost.position.set(sx, 0.55, -0.02);
    g.add(armPost);

    const armRest = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.03, 0.24), mats.matteRubber);
    armRest.position.set(sx, 0.64, 0.02);
    g.add(armRest);
  }

  return g;
}

/** Composite 3D industrial steel storage shelf with salvage hardware */
function buildStorageRack(mats: DressingMats, shadowTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(0.62, shadowTex));

  for (const sx of [-0.46, 0.46]) {
    for (const sz of [-0.22, 0.22]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.72, 0.04), mats.darkSteel);
      post.position.set(sx, 0.86, sz);
      g.add(post);
    }
  }

  const shelfYs = [0.22, 0.76, 1.32, 1.68];
  for (const sy of shelfYs) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.035, 0.48), mats.brushedSteel);
    plate.position.set(0, sy, 0);
    g.add(plate);
  }

  // Salvage crates, cable reels, and toolbox on shelves
  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.26, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x784a22, roughness: 0.9 })
  );
  crate.position.set(-0.24, 0.37, 0);
  g.add(crate);

  const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.18, 12), mats.copperMat);
  spool.rotation.x = Math.PI / 2;
  spool.position.set(0.24, 0.38, 0);
  g.add(spool);

  const toolbox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.22), mats.warningRed);
  toolbox.position.set(-0.22, 0.88, 0.02);
  g.add(toolbox);

  const oldCrt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.3), mats.concreteLight);
  oldCrt.position.set(0.22, 0.92, 0);
  g.add(oldCrt);

  for (let c = 0; c < 3; c++) {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10),
      c === 1 ? mats.rustMetal : mats.darkSteel
    );
    can.position.set(-0.26 + c * 0.22, 1.42, 0.03);
    g.add(can);
  }

  return g;
}

/** The Tripo model of a floor prop with its contact shadow, or null until its file is loaded. */
function floorGlb(slot: GlbTargetSlot, tex: TextureBank, shadowRadius: number): THREE.Group | null {
  const inst = instantiateCustomGlb(slot, tex);
  if (!inst) return null;
  const g = new THREE.Group();
  g.add(createContactShadow(shadowRadius, tex.contactShadow), inst.root);
  return g;
}

/** Composite 3D pressurized industrial boiler tank for Basement */
function buildIndustrialBoiler(mats: DressingMats, shadowTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(0.68, shadowTex));

  const legsY = 0.22;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.08), mats.darkSteel);
    leg.position.set(Math.cos(a) * 0.32, legsY, Math.sin(a) * 0.32);
    g.add(leg);
  }

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.42, 16), mats.rustMetal);
  tank.position.set(0, 1.05, 0);
  g.add(tank);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mats.rustMetal
  );
  dome.position.set(0, 1.76, 0);
  g.add(dome);

  // Steel strap bands around boiler
  for (const by of [0.64, 1.12, 1.56]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.435, 0.435, 0.055, 16), mats.darkSteel);
    band.position.set(0, by, 0);
    g.add(band);
  }

  // Brass pressure gauge + red handwheel valve
  const gaugeDial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.04, 12),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25 })
  );
  gaugeDial.rotation.x = Math.PI / 2;
  gaugeDial.position.set(0, 1.32, 0.44);
  g.add(gaugeDial);

  const valve = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 16), mats.warningRed);
  valve.position.set(0.32, 0.94, 0.34);
  valve.rotation.y = 0.6;
  g.add(valve);

  const pipeOut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.65, 10), mats.brushedSteel);
  pipeOut.position.set(0, 2.25, 0);
  g.add(pipeOut);

  return g;
}

/** Composite 3D salvage workbench for the Corrugated Shed */
function buildShedWorkbench(mats: DressingMats, shadowTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(0.74, shadowTex));

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.9 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.07, 0.56), woodMat);
  top.position.set(0, 0.78, 0);
  g.add(top);

  const lowerShelf = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.04, 0.48), woodMat);
  lowerShelf.position.set(0, 0.24, 0);
  g.add(lowerShelf);

  for (const sx of [-0.58, 0.58]) {
    for (const sz of [-0.22, 0.22]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.78, 0.065), mats.rustMetal);
      leg.position.set(sx, 0.39, sz);
      g.add(leg);
    }
  }

  // Heavy metal bench vise
  const viseBase = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.18), mats.darkSteel);
  viseBase.position.set(-0.46, 0.87, 0.18);
  g.add(viseBase);

  const viseBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), mats.brushedSteel);
  viseBar.rotation.z = Math.PI / 2;
  viseBar.position.set(-0.46, 0.86, 0.29);
  g.add(viseBar);

  // Old battery charger & glowing green power indicator
  const charger = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.22), mats.warningRed);
  charger.position.set(0.32, 0.91, -0.04);
  g.add(charger);

  const chargerLed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.02), mats.cyanEmissive);
  chargerLed.position.set(0.32, 0.94, 0.075);
  g.add(chargerLed);

  // Scattered wrenches, diagnostic monitor & spare parts on shed workbench
  const wrench = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.015, 0.035), mats.brushedSteel);
  wrench.position.set(-0.04, 0.825, 0.08);
  wrench.rotation.y = 0.45;
  g.add(wrench);

  const diagMon = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.14), mats.darkSteel);
  diagMon.position.set(-0.18, 0.91, -0.1);
  diagMon.rotation.y = 0.22;
  g.add(diagMon);

  const diagScreen = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.015), mats.amberEmissive);
  diagScreen.position.set(-0.17, 0.91, -0.025);
  diagScreen.rotation.y = 0.22;
  g.add(diagScreen);

  return g;
}

/** Composite 3D caged industrial bulkhead sconce lamp for dark CyberBlok walls */
function buildCagedBulkheadLamp(mats: DressingMats, glowMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.08), mats.darkSteel);
  g.add(base);

  const glassBulb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.06), glowMat);
  glassBulb.position.set(0, 0, 0.045);
  g.add(glassBulb);

  for (const gx of [-0.05, 0, 0.05]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.085), mats.rustMetal);
    bar.position.set(gx, 0, 0.045);
    g.add(bar);
  }
  return g;
}

/** Composite 3D wall-mounted WITEK-NET debt & telemetry CRT/LCD monitor */
function buildWallTelemetryMonitor(mats: DressingMats, tex: TextureBank): THREE.Group {
  const g = new THREE.Group();
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.52, 0.09), mats.darkSteel);
  g.add(chassis);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.44),
    new THREE.MeshStandardMaterial({
      map: tex.telemetryScreen,
      color: 0xffffff,
      emissive: 0xef4444,
      emissiveMap: tex.telemetryScreen,
      emissiveIntensity: 0.95,
      roughness: 0.18,
    })
  );
  screen.position.set(0, 0, 0.048);
  g.add(screen);

  const statusLed = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), mats.redEmissive);
  statusLed.position.set(0.32, -0.22, 0.05);
  g.add(statusLed);

  return g;
}

/** Composite 3D compact cyberpunk capsule kitchenette / sink & synth-food microwave unit */
function buildCapsuleMicroGalley(mats: DressingMats, shadowTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(0.45, shadowTex));

  // Lower steel cabinet & stainless sink basin
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.44), mats.darkSteel);
  cabinet.position.set(0, 0.39, 0);
  g.add(cabinet);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.045, 0.48), mats.brushedSteel);
  counter.position.set(0, 0.8, 0.01);
  g.add(counter);

  const basin = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.28), mats.matteRubber);
  basin.position.set(-0.14, 0.815, 0.02);
  g.add(basin);

  // Gooseneck water tap + water filter cylinder
  const tapStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.2, 8), mats.brushedSteel);
  tapStem.position.set(-0.14, 0.92, -0.14);
  g.add(tapStem);

  const tapSpout = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.12), mats.brushedSteel);
  tapSpout.position.set(-0.14, 1.01, -0.09);
  g.add(tapSpout);

  const waterFilter = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 10), mats.cyanEmissive);
  waterFilter.position.set(0.2, 0.95, -0.08);
  g.add(waterFilter);

  // Upper wall-mounted synth-food microwave warmer
  const microwave = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.32, 0.34), mats.darkSteel);
  microwave.position.set(0, 1.38, -0.04);
  g.add(microwave);

  const mwWindow = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.02), mats.glassDark);
  mwWindow.position.set(-0.07, 1.38, 0.135);
  g.add(mwWindow);

  const mwTimer = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, 0.02), mats.amberEmissive);
  mwTimer.position.set(0.18, 1.44, 0.135);
  g.add(mwTimer);

  return g;
}

/** Composite 3D apartment block electric meter bank for Corridor Level -2 */
function buildCorridorMeterBank(mats: DressingMats): THREE.Group {
  const g = new THREE.Group();
  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.68, 0.06), mats.darkSteel);
  g.add(backPlate);

  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const mx = -0.26 + c * 0.26;
      const my = 0.14 - r * 0.28;
      const meterBox = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.09), mats.brushedSteel);
      meterBox.position.set(mx, my, 0.06);
      g.add(meterBox);

      const ledMat = (r + c) % 2 === 0 ? mats.redEmissive : mats.cyanEmissive;
      const readout = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.045, 0.015), ledMat);
      readout.position.set(mx, my + 0.03, 0.11);
      g.add(readout);
    }
  }
  return g;
}

/** Composite 3D hazmat chemical / coolant drums for Basement corners */
function buildHazmatDrumCluster(mats: DressingMats, tex: TextureBank): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(0.58, tex.contactShadow));

  const drumMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    normalMap: tex.metalNormal,
    roughness: 0.55,
    metalness: 0.65,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: tex.hazardStripe,
    roughness: 0.5,
  });

  for (const [dx, dz, scaleY] of [
    [-0.18, 0.06, 1.0],
    [0.22, -0.08, 0.94],
  ] as const) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.78 * scaleY, 14), drumMat);
    drum.position.set(dx, 0.39 * scaleY, dz);
    g.add(drum);

    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.224, 0.224, 0.14, 14),
      hazardMat
    );
    stripe.position.set(dx, 0.44 * scaleY, dz);
    g.add(stripe);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 8), mats.amberEmissive);
    cap.position.set(dx + 0.08, 0.79 * scaleY, dz);
    g.add(cap);
  }
  return g;
}

/**
 * Adds architectural pilasters, baseboards, ceiling cable trays, and room-specific
 * 3D environmental storytelling models to every CyberBlok 4 interior.
 */
/** A pile of empty cans, on the floor against a wall. Shows up once its model is loaded. */
function addBeerCans(root: THREE.Group, tex: TextureBank, x: number, z: number, yaw: number, height = 0.32): void {
  const cans = instantiateCustomGlb('beer_cans', tex, height);
  if (!cans) return;
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(height * 2.1, height * 1.9),
    new THREE.MeshBasicMaterial({ map: tex.contactShadow, transparent: true, opacity: 0.6, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.016;
  const pile = new THREE.Group();
  pile.position.set(x, 0, z);
  pile.rotation.y = yaw;
  pile.add(shadow, cans.root);
  root.add(pile);
}

export function addInteriorArchitectureDressing(
  root: THREE.Group,
  map: TileMapDef,
  tex: TextureBank,
  act: ActNumber,
  flags: StoryFlags
): DressingResult {
  const mats = createSharedDressingMaterials(tex);
  const rotors: THREE.Object3D[] = [];
  const look = getLocationLook(map.id, act, flags);
  const glowOf = (hex: number) =>
    new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 2.2, roughness: 0.2 });
  /** Neon-reflecting floor puddle, kept PBR (glossy) like the street ones. */
  const addPuddle = (px: number, pz: number, pw: number, pd: number, glowHex: number) => {
    const puddle = new THREE.Mesh(
      new THREE.PlaneGeometry(pw, pd),
      new THREE.MeshStandardMaterial({
        color: 0x05080e,
        emissive: glowHex,
        emissiveIntensity: look.puddleEmissive,
        alphaMap: tex.puddleAlpha,
        roughness: 0.05,
        metalness: 0.85,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(px, 0.014, pz);
    puddle.userData.keepStandardPBR = true;
    root.add(puddle);
  };

  // Determine inner face Z of north wall and inner face X of east wall
  let northWallFaceZ = 1.0;
  for (let y = 0; y < map.rows; y++) {
    if (map.grid[y].filter((c) => c !== 1).length > 2) {
      northWallFaceZ = y;
      break;
    }
  }
  const eastWallFaceX = map.cols - 1;

  // 1. Universal Interior Structural Wall Pilasters, Skirting Baseboards, Caged Sconces & Ceiling Cable Tray
  // (baseboards and dado lines are drawn per wall edge by the location kit)

  // Structural vertical pilasters with bolted flange plates along north & east walls
  for (let px = 1; px < map.cols; px += 3) {
    if (map.id === 'corridor' && (px === 2 || px === 7 || px === 12)) continue;
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.52, 0.12), mats.concreteDark);
    pilaster.position.set(px + 0.05, 1.26, northWallFaceZ + 0.04);
    root.add(pilaster);

    const tiePlate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.14), mats.darkSteel);
    tiePlate.position.set(px + 0.05, 1.85, northWallFaceZ + 0.05);
    root.add(tiePlate);
  }
  for (let pz = Math.ceil(northWallFaceZ) + 1; pz < map.rows - 1; pz += 3) {
    const pilasterE = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.52, 0.18), mats.concreteDark);
    pilasterE.position.set(eastWallFaceX - 0.04, 1.26, pz);
    root.add(pilasterE);

    const sconce = buildCagedBulkheadLamp(
      mats,
      map.id === 'server_room' ? mats.redEmissive : mats.warmBulb
    );
    sconce.rotation.y = -Math.PI / 2;
    sconce.position.set(eastWallFaceX - 0.1, 2.04, pz);
    root.add(sconce);
  }

  // Overhead steel ceiling cable tray + glowing fiber-optic line running along north wall
  const traySpan = map.cols - 2.1;
  const trayDeck = new THREE.Mesh(new THREE.BoxGeometry(traySpan, 0.035, 0.24), mats.darkSteel);
  trayDeck.position.set(map.cols / 2, 2.38, northWallFaceZ + 0.14);
  root.add(trayDeck);

  const trayFiber = new THREE.Mesh(
    new THREE.BoxGeometry(traySpan - 0.2, 0.02, 0.04),
    glowOf(look.trench)
  );
  trayFiber.position.set(map.cols / 2, 2.41, northWallFaceZ + 0.22);
  root.add(trayFiber);

  for (let rx = 1.6; rx < map.cols - 1.4; rx += 1.4) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.26), mats.brushedSteel);
    strut.position.set(rx, 2.46, northWallFaceZ + 0.14);
    root.add(strut);
  }

  // 2. Room-Specific Detailed 3D Props & Environmental Storytelling
  if (map.id === 'capsule') {
    // Weathered woven industrial rug on the floor (polygonOffset prevents Z-fighting)
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 2.1),
      new THREE.MeshStandardMaterial({
        map: getRugTexture(),
        color: 0xb0a0a0,
        roughness: 0.94,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(4.5, 0.013, 4.15);
    root.add(rug);

    const rugBorder = new THREE.Mesh(
      new THREE.PlaneGeometry(3.26, 2.26),
      new THREE.MeshStandardMaterial({
        color: 0x090e17,
        roughness: 0.96,
        polygonOffset: true,
        polygonOffsetFactor: -0.5,
      })
    );
    rugBorder.rotation.x = -Math.PI / 2;
    rugBorder.position.set(4.5, 0.011, 4.15);
    root.add(rugBorder);

    // Subtle dark floor grime puddle near kitchenette & bigos corner
    const floorStain = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 1.1),
      new THREE.MeshStandardMaterial({
        color: 0x06090f,
        alphaMap: tex.puddleAlpha,
        roughness: 0.14,
        metalness: 0.65,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    floorStain.rotation.x = -Math.PI / 2;
    floorStain.position.set(1.8, 0.014, 3.6);
    root.add(floorStain);

    // Pegboard & retro poster collage (GTX 1080 Ti blueprint + PUBG map + sticky notes) cleanly below wall pipes
    const posterBoard = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.84, 0.04),
      new THREE.MeshStandardMaterial({
        map: tex.posterCollage,
        color: 0xffffff,
        roughness: 0.65,
        metalness: 0.12,
      })
    );
    posterBoard.position.set(2.55, 1.48, northWallFaceZ + 0.03);
    root.add(posterBoard);

    // Wall-mounted shelf with stacked retro game cases & solder flux cleanly under pipes
    const wallShelf = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.045, 0.24), mats.darkSteel);
    wallShelf.position.set(4.45, 1.56, northWallFaceZ + 0.13);
    root.add(wallShelf);

    for (let b = 0; b < 5; b++) {
      const boxCol = [0x0284c7, 0xd97706, 0x16a34a, 0x7c3aed, 0x475569][b];
      const gameBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.21, 0.16),
        new THREE.MeshStandardMaterial({ color: boxCol, roughness: 0.55 })
      );
      gameBox.position.set(4.02 + b * 0.07, 1.69, northWallFaceZ + 0.12);
      gameBox.rotation.z = b === 4 ? -0.18 : 0;
      root.add(gameBox);
    }

    const fluxJar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 10), mats.amberEmissive);
    fluxJar.position.set(4.72, 1.64, northWallFaceZ + 0.13);
    root.add(fluxJar);

    // Micro-Galley Sink & Synth-Food Warmer Unit tucked between shelf and bed along north wall
    const galley = buildCapsuleMicroGalley(mats, tex.contactShadow);
    galley.position.set(5.48, 0, northWallFaceZ + 0.24);
    root.add(galley);

    // Split-AC unit mounted high above the bed
    const acBuilt = buildWallAcUnit(mats, false);
    acBuilt.group.position.set(6.9, 2.04, northWallFaceZ + 0.12);
    root.add(acBuilt.group);

    // Wall fuse box & home-lab patch panel tucked left of terminal
    const fuseBox = buildWallFuseBox(mats, tex);
    fuseBox.position.set(1.38, 1.56, northWallFaceZ + 0.09);
    root.add(fuseBox);

    // Cast-iron radiator flush on east wall between bed & jacket workbench + WITEK-NET telemetry monitor above it
    const radiator = buildWallRadiator(mats);
    radiator.rotation.y = -Math.PI / 2;
    radiator.position.set(eastWallFaceX - 0.1, 0, 3.08);
    root.add(radiator);

    const wallMon = buildWallTelemetryMonitor(mats, tex);
    wallMon.rotation.y = -Math.PI / 2;
    wallMon.position.set(eastWallFaceX - 0.06, 1.52, 3.08);
    root.add(wallMon);

    // Small bedside metal locker with glowing digital alarm clock & VR visor beside bed on east wall
    const nightstand = new THREE.Group();
    nightstand.position.set(eastWallFaceX - 0.28, 0, 2.28);
    nightstand.rotation.y = -Math.PI / 2;
    const nsBody = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.4), mats.darkSteel);
    nsBody.position.y = 0.26;
    nightstand.add(nsBody);
    const alarmClock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.09), mats.matteRubber);
    alarmClock.position.set(0, 0.56, 0.04);
    nightstand.add(alarmClock);
    const clockDigits = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.015), mats.redEmissive);
    clockDigits.position.set(0, 0.56, 0.09);
    nightstand.add(clockDigits);
    root.add(nightstand);

    // Worn rolling gaming chair tucked beside Fagatka's terminal desk
    const chair = buildOfficeChair(mats, tex.contactShadow);
    chair.position.set(1.88, 0, 1.98);
    chair.rotation.y = 2.65;
    root.add(chair);
  } else if (map.id === 'corridor') {
    // Recessed industrial cell doors along the north corridor wall (spaced cleanly around corridor sign & vending)
    const doorSpecs: Array<[number, string, number]> = [
      [4.2, '4B', 0xef4444],
      [7.95, '4C', 0x38bdf8],
      [10.92, '4D', 0xf59e0b],
    ];
    for (const [dx, label, accent] of doorSpecs) {
      const cellDoor = buildRecessedCellDoor(mats, label, accent);
      cellDoor.position.set(dx, 0, northWallFaceZ + 0.02);
      root.add(cellDoor);
    }

    // Illuminated Polish hallway stencil sign ("POZIOM -2 // BLOK 4") centered cleanly in the bay between 4B & 4C
    const corridorSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.14, 0.5, 0.06),
      new THREE.MeshStandardMaterial({
        map: tex.corridorSign,
        color: 0xffffff,
        emissive: NEON.cyanSoft,
        emissiveMap: tex.corridorSign,
        emissiveIntensity: NEON_SIGN_EMISSIVE,
        roughness: 0.32,
      })
    );
    corridorSign.position.set(6.08, 2.02, northWallFaceZ + 0.06);
    root.add(corridorSign);

    // Apartment block electric meter bank below the hallway sign
    const meterBank = buildCorridorMeterBank(mats);
    meterBank.position.set(5.48, 1.24, northWallFaceZ + 0.05);
    root.add(meterBank);

    // WITEK-NET debt & bailiff warning screen between Nuggets vending machine and Cell 4D
    const debtScreen = buildWallTelemetryMonitor(mats, tex);
    debtScreen.position.set(10.02, 1.48, northWallFaceZ + 0.06);
    root.add(debtScreen);

    // Fire extinguisher glass cabinet cleanly between Capsule door and Cell 4B
    const fireCab = buildFireExtinguisherCabinet(mats);
    fireCab.position.set(3.22, 1.24, northWallFaceZ + 0.1);
    root.add(fireCab);

    // Damp condensation floor puddles in the dark subterranean hallway (reflect the tubes / vending red)
    addPuddle(3.5, 3.4, 1.7, 1.15, NEON.cyanSoft);
    addPuddle(8.4, 3.6, 2.1, 1.25, NEON.red);

    // Industrial wall fuse box on open east wall below CCTV
    const fuseBox = buildWallFuseBox(mats, tex);
    fuseBox.rotation.y = -Math.PI / 2;
    fuseBox.position.set(eastWallFaceX - 0.09, 1.38, 2.55);
    root.add(fuseBox);

    // Wall-mounted CCTV camera watching the corridor from east wall
    const cctv = buildCctvCamera(mats);
    cctv.rotation.y = -Math.PI / 2;
    cctv.position.set(eastWallFaceX - 0.04, 2.22, 2.55);
    root.add(cctv);

    // Cast-iron hallway radiator on east wall
    const rad = buildWallRadiator(mats);
    rad.rotation.y = -Math.PI / 2;
    rad.position.set(eastWallFaceX - 0.1, 0, 3.6);
    root.add(rad);

    // Overflowing metal trash bin tucked neatly in east corner
    const trashBin = buildIndustrialTrashBin(mats, tex.contactShadow);
    trashBin.position.set(eastWallFaceX - 0.32, 0, 4.55);
    root.add(trashBin);
  } else if (map.id === 'basement') {
    // Pressurized industrial boiler & manifold tucked in NW corner
    const boiler = floorGlb('boiler', tex, 0.68) ?? buildIndustrialBoiler(mats, tex.contactShadow);
    boiler.position.set(1.62, 0, 1.52);
    root.add(boiler);

    // Industrial breaker panel bank, high-voltage telemetry monitor & conduits on north wall
    const fuseA = buildWallFuseBox(mats, tex);
    fuseA.position.set(3.35, 1.44, northWallFaceZ + 0.09);
    root.add(fuseA);

    const fuseB = buildWallFuseBox(mats, tex);
    fuseB.position.set(7.05, 1.44, northWallFaceZ + 0.09);
    root.add(fuseB);

    const basementMon = buildWallTelemetryMonitor(mats, tex);
    basementMon.position.set(8.35, 1.52, northWallFaceZ + 0.06);
    root.add(basementMon);

    // Hazmat coolant & chemical drums tucked in non-walkable NE corner (x=9.55, z=1.48)
    const hazmatNE = floorGlb('hazmat_drums', tex, 0.58) ?? buildHazmatDrumCluster(mats, tex);
    hazmatNE.position.set(9.52, 0, 1.48);
    root.add(hazmatNE);

    // Steel storage shelving loaded with salvage hardware flush against east wall
    const rack = floorGlb('storage_rack', tex, 0.62) ?? buildStorageRack(mats, tex.contactShadow);
    rack.rotation.y = -Math.PI / 2;
    rack.position.set(eastWallFaceX - 0.32, 0, 5.45);
    root.add(rack);

    // Overhead heavy steam pipe & handwheel valve bridging basement ceiling
    const ceilingSteamPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, map.cols - 2.2, 10),
      mats.rustMetal
    );
    ceilingSteamPipe.rotation.z = Math.PI / 2;
    ceilingSteamPipe.position.set(map.cols / 2, 2.32, 2.65);
    root.add(ceilingSteamPipe);

    // Damp condensation/oil puddles on basement concrete floor
    addPuddle(3.6, 4.3, 2.1, 1.45, NEON.amber);
    addPuddle(6.9, 3.6, 1.85, 1.35, NEON.amber);
    addPuddle(8.2, 5.2, 1.5, 1.1, NEON.cyanSoft);

    // Hand-lettered amber neon over the boiler
    const boilerSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.22, 0.03),
      signMaterial('KOTŁOWNIA', '#ffd9a0', '#140b04', NEON_SIGN_EMISSIVE, 512, 128)
    );
    boilerSign.position.set(1.95, 2.12, northWallFaceZ + 0.05);
    root.add(boilerSign);
  } else if (map.id === 'server_room') {
    const isAct5 = act === 5;
    const isCooled = Boolean(flags.serverCooled);
    const cryoHex = isAct5 ? 0xdc2626 : isCooled ? 0x38bdf8 : 0xf97316;
    const cryoGlow = new THREE.MeshStandardMaterial({
      color: cryoHex,
      emissive: cryoHex,
      emissiveIntensity: isAct5 && flags.sharedLastCig ? 0.5 : 1.9,
      roughness: 0.22,
    });

    // Recessed glass-covered floor fiber-optic raceways linking server banks to the central core (zero sightline obstruction)
    const racewayGlass = new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      roughness: 0.16,
      metalness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    for (const rz of [2.5, 5.5, 7.5]) {
      const channel = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 0.34), racewayGlass);
      channel.rotation.x = -Math.PI / 2;
      channel.position.set(7.0, 0.015, rz);
      root.add(channel);

      const fiberStrip = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.014, 0.06), cryoGlow);
      fiberStrip.position.set(7.0, 0.018, rz);
      root.add(fiberStrip);
    }

    // Overhead high-voltage cable busway bridges connecting north wall to inner server rack columns at y = 2.32
    for (const bx of [2.5, 11.5]) {
      const bridgeTray = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 6.8), mats.darkSteel);
      bridgeTray.position.set(bx, 2.34, 4.5);
      root.add(bridgeTray);

      const bridgeFiber = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 6.6), cryoGlow);
      bridgeFiber.position.set(bx, 2.38, 4.5);
      root.add(bridgeFiber);
    }

    // North-wall high-voltage server busbar trunking & glowing status conduit (flush against north wall)
    const northBusbar = new THREE.Mesh(new THREE.BoxGeometry(map.cols - 2.4, 0.14, 0.14), mats.darkSteel);
    northBusbar.position.set(map.cols / 2, 2.12, northWallFaceZ + 0.08);
    root.add(northBusbar);
    const northFiber = new THREE.Mesh(new THREE.BoxGeometry(map.cols - 2.6, 0.04, 0.03), cryoGlow);
    northFiber.position.set(map.cols / 2, 2.12, northWallFaceZ + 0.16);
    root.add(northFiber);

    // Dual server breaker panels & telemetry monitors flanking the main console on the north wall
    for (const fx of [3.2, 11.1]) {
      const srvFuse = buildWallFuseBox(mats, tex);
      srvFuse.position.set(fx, 1.46, northWallFaceZ + 0.09);
      root.add(srvFuse);
    }
    const srvTelemetry = buildWallTelemetryMonitor(mats, tex);
    srvTelemetry.position.set(7.5, 1.54, northWallFaceZ + 0.06);
    root.add(srvTelemetry);

    // Compact waist-high UPS & diagnostic carts tucked safely beside outer rack columns
    for (const [ux, uz] of [
      [1.48, 2.48],
      [12.48, 7.45],
    ]) {
      const ups = new THREE.Group();
      ups.position.set(ux, 0, uz);
      ups.add(createContactShadow(0.42, tex.contactShadow));
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.44), mats.darkSteel);
      chassis.position.y = 0.38;
      ups.add(chassis);
      const face = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 0.03), mats.brushedSteel);
      face.position.set(0, 0.4, 0.22);
      ups.add(face);
      const ledBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.02), cryoGlow);
      ledBar.position.set(0, 0.58, 0.24);
      ups.add(ledBar);
      root.add(ups);
    }

    // Cryogenic coolant manifold pipes & frosted valves along east wall
    const cryoPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, map.rows - 2.4, 10),
      mats.brushedSteel
    );
    cryoPipe.rotation.x = Math.PI / 2;
    cryoPipe.position.set(eastWallFaceX - 0.12, 1.92, map.rows / 2);
    root.add(cryoPipe);

    for (const vz of [2.2, 7.8]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.15, 12), mats.warningRed);
      tank.position.set(eastWallFaceX - 0.24, 0.58, vz);
      root.add(tank);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.14, 10), mats.brushedSteel);
      cap.position.set(eastWallFaceX - 0.24, 1.22, vz);
      root.add(cap);
    }

    // CCTV surveillance camera on east server wall
    const cctv = buildCctvCamera(mats);
    cctv.rotation.y = -Math.PI / 2;
    cctv.position.set(eastWallFaceX - 0.04, 2.25, 1.65);
    root.add(cctv);
  } else if (map.id === 'shed') {
    // Cluttered salvage workbench tucked against north wall (left of goat)
    const bench = buildShedWorkbench(mats, tex.contactShadow);
    bench.position.set(2.45, 0, northWallFaceZ + 0.32);
    root.add(bench);

    // Rusted oil drums & synth-feed sack tucked cleanly in NE & SE corners
    for (const [dx, dz] of [
      [eastWallFaceX - 0.42, northWallFaceZ + 0.44],
      [eastWallFaceX - 0.44, map.rows - 1.48],
    ]) {
      const drumGroup = new THREE.Group();
      drumGroup.position.set(dx, 0, dz);
      drumGroup.add(createContactShadow(0.36, tex.contactShadow));
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.84, 14), mats.rustMetal);
      drum.position.y = 0.42;
      drumGroup.add(drum);
      for (const ry of [0.22, 0.62]) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.016, 8, 16), mats.darkSteel);
        rib.rotation.x = Math.PI / 2;
        rib.position.y = ry;
        drumGroup.add(rib);
      }
      root.add(drumGroup);
    }

    // Hanging chain hoist (the roof rafters are drawn by the location kit)

    const hoistChain = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.85, 6), mats.darkSteel);
    hoistChain.position.set(5.6, 1.98, 1.65);
    root.add(hoistChain);

    // Red neon over the workbench and a cyan LED strip along the east wall
    const repairSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.26, 0.03),
      signMaterial('NAPRAWA 24h', '#ff6b6b', '#1a0507', NEON_SIGN_EMISSIVE, 512, 128)
    );
    repairSign.position.set(2.45, 2.18, northWallFaceZ + 0.05);
    root.add(repairSign);
    const shedStrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 1.6), glowOf(NEON.cyan));
    shedStrip.position.set(eastWallFaceX - 0.06, 2.3, 3.2);
    root.add(shedStrip);
  } else if (map.id === 'danek_den') {
    // Hand-lettered violet neon between the Tablica and the CRT wall
    const doomSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.36, 0.03),
      signMaterial('KONIEC\nJEST BLISKO', '#e9d5ff', '#12061a', NEON_SIGN_EMISSIVE, 512, 200, 'bold 64px "Arial Black", sans-serif')
    );
    doomSign.position.set(4.95, 2.08, northWallFaceZ + 0.05);
    doomSign.rotation.z = -0.03;
    root.add(doomSign);
    // Wet floor by the leaking drying-room drain, catching the violet and the CRT red
    addPuddle(2.6, 4.2, 1.6, 1.1, NEON.violet);
    addPuddle(6.0, 4.4, 1.2, 0.85, NEON.red);
    addBeerCans(root, tex, 6.62, 5.7, Math.PI - 0.08);
  }

  if (map.id === 'capsule') {
    addBeerCans(root, tex, 7.62, 5.7, Math.PI + 0.1);
    // Magenta under-bed LED glow along the north wall (the capsule's second accent, visible in ISO)
    const bedGlow = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.02, 0.03), mats.magentaEmissive);
    bedGlow.position.set(6.9, 0.06, northWallFaceZ + 0.04);
    root.add(bedGlow);
  }

  return { rotors };
}

/** Composite 3D weathered cyberpunk Kei-Van / Delivery Coupe parked at the street curb */
function buildCyberpunkDeliveryVan(mats: DressingMats, shadowTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(1.65, shadowTex));

  const bodyPaint = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.38,
    metalness: 0.62,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.72,
    metalness: 0.3,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 3.0,
    roughness: 0.15,
  });

  // Lower armored bumper & main van hull
  const lowerChassis = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.46, 1.28), trimMat);
  lowerChassis.position.set(0, 0.42, 0);
  g.add(lowerChassis);

  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.68, 1.22), bodyPaint);
  upperBody.position.set(-0.08, 0.96, 0);
  g.add(upperBody);

  // Sloped cyberpunk front cab windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 1.08), mats.glassDark);
  windshield.position.set(1.16, 0.96, 0);
  windshield.rotation.z = 0.36;
  g.add(windshield);

  // Side cab windows
  for (const sz of [-0.615, 0.615]) {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.36, 0.02), mats.glassDark);
    sideWin.position.set(0.62, 1.0, sz);
    g.add(sideWin);
  }

  // Cyan courier accent stripe along flanks
  for (const sz of [-0.62, 0.62]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.06, 0.02), mats.cyanEmissive);
    stripe.position.set(-0.06, 0.64, sz);
    g.add(stripe);
  }

  // 4 chunky rubber tires + metallic rims
  for (const [wx, wz] of [
    [-0.82, -0.62],
    [-0.82, 0.62],
    [0.82, -0.62],
    [0.82, 0.62],
  ]) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 14), mats.matteRubber);
    tire.rotation.x = Math.PI / 2;
    tire.position.set(wx, 0.28, wz);
    g.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.19, 10), mats.brushedSteel);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(wx, 0.28, wz);
    g.add(rim);
  }

  // Dual amber LED headlights + full-width crimson tail lightbar
  for (const lz of [-0.42, 0.42]) {
    const headLight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.24), headlightMat);
    headLight.position.set(1.32, 0.54, lz);
    g.add(headLight);
  }
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 1.08), mats.redEmissive);
  tailBar.position.set(-1.32, 0.58, 0);
  g.add(tailBar);

  // Rooftop cargo rack + strapped crates
  const rack = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.06, 1.06), mats.darkSteel);
  rack.position.set(-0.28, 1.35, 0);
  g.add(rack);

  const cargoA = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.28, 0.46), mats.rustMetal);
  cargoA.position.set(-0.54, 1.52, -0.18);
  g.add(cargoA);

  const cargoB = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.42), mats.concreteLight);
  cargoB.position.set(0.06, 1.5, 0.16);
  cargoB.rotation.y = 0.18;
  g.add(cargoB);

  return g;
}

/** Composite 3D Cyberpunk Bus Shelter & Holo-Route Kiosk across the street */
function buildTransitShelter(mats: DressingMats, tex: TextureBank): THREE.Group {
  const g = new THREE.Group();

  // Concrete platform island
  const pad = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 1.5), mats.concreteDark);
  pad.position.set(0, 0.06, 0);
  g.add(pad);

  // Steel pillars & cantilevered roof canopy
  for (const sx of [-1.45, 0, 1.45]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.25, 0.09), mats.darkSteel);
    post.position.set(sx, 1.18, 0.52);
    g.add(post);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.1, 1.38), mats.darkSteel);
  roof.position.set(0, 2.34, 0.06);
  roof.rotation.x = -0.06;
  g.add(roof);

  const roofNeon = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.045, 0.05), mats.cyanEmissive);
  roofNeon.position.set(0, 2.28, -0.62);
  g.add(roofNeon);

  // Back tinted glass panels
  const glassBack = new THREE.Mesh(new THREE.BoxGeometry(2.85, 1.95, 0.04), mats.glassDark);
  glassBack.position.set(0, 1.16, 0.52);
  g.add(glassBack);

  // Illuminated side ad/transit panel
  const adBox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.72, 1.02), mats.darkSteel);
  adBox.position.set(1.52, 1.12, 0.04);
  g.add(adBox);

  const adScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 1.56),
    new THREE.MeshStandardMaterial({
      map: tex.billboardNeonA,
      color: 0xffffff,
      emissive: 0xe879f9,
      emissiveMap: tex.billboardNeonA,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  adScreen.rotation.y = -Math.PI / 2;
  adScreen.position.set(1.44, 1.12, 0.04);
  g.add(adScreen);

  // Weathered transit bench
  const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.42), mats.brushedSteel);
  benchSeat.position.set(-0.32, 0.54, 0.18);
  g.add(benchSeat);
  for (const bx of [-0.96, 0.32]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.46, 0.34), mats.darkSteel);
    leg.position.set(bx, 0.3, 0.18);
    g.add(leg);
  }

  return g;
}

/** Composite 3D weathered green/rust industrial street dumpster */
function buildStreetDumpster(mats: DressingMats, shadowTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(0.95, shadowTex));

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a2f,
    roughness: 0.78,
    metalness: 0.36,
  });

  const bin = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.92, 0.88), bodyMat);
  bin.position.set(0, 0.56, 0);
  g.add(bin);

  // Ribbed reinforcing side bars
  for (const rx of [-0.46, 0, 0.46]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.82, 0.92), mats.rustMetal);
    rib.position.set(rx, 0.56, 0);
    g.add(rib);
  }

  // Dual plastic slanted lids (one propped slightly open)
  const lidL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.92), mats.matteRubber);
  lidL.position.set(-0.36, 1.04, 0);
  g.add(lidL);

  const lidR = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.92), mats.matteRubber);
  lidR.position.set(0.36, 1.12, -0.06);
  lidR.rotation.x = -0.26;
  g.add(lidR);

  // Heavy caster wheels
  for (const [wx, wz] of [
    [-0.55, -0.34],
    [0.55, -0.34],
    [-0.55, 0.34],
    [0.55, 0.34],
  ]) {
    const caster = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8), mats.matteRubber);
    caster.rotation.z = Math.PI / 2;
    caster.position.set(wx, 0.08, wz);
    g.add(caster);
  }

  return g;
}

/**
 * Adds monumental brutalist CyberBlok 4 facade details (3D balconies, AC condensers,
 * glowing Polish cyberpunk neon billboards, vestibule struts, graffiti), street-level
 * urban props (parked cyberpunk van, transit shelter, dumpster, crosswalk, manholes,
 * catenary wires), and a distant brutalist megablock skyline fading into the smog.
 */
export function addStreetEnvironmentDressing(
  root: THREE.Group,
  map: TileMapDef,
  tex: TextureBank
): DressingResult {
  const mats = createSharedDressingMaterials(tex);
  const rotors: THREE.Object3D[] = [];

  // 1. Monumental Brutalist CyberBlok 4 Facade Architectural Relief (North Wall z = 2.0)
  // Horizontal concrete floor stringcourse ledges across all 3 upper stories
  for (const ly of [2.68, 4.18, 5.58]) {
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(map.cols + 1.2, 0.16, 0.24), mats.concreteLight);
    ledge.position.set(map.cols / 2, ly, 2.08);
    root.add(ledge);
  }

  // Deep entrance vestibule frame & diagonal steel support struts around CyberBlok 4 door (x = 2.5)
  for (const sx of [1.55, 3.45]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), mats.darkSteel);
    strut.position.set(sx, 2.28, 2.34);
    strut.rotation.x = 0.68;
    root.add(strut);

    const doorPillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.05, 0.22), mats.concreteDark);
    doorPillar.position.set(sx, 1.02, 2.05);
    root.add(doorPillar);
  }
  const intercom = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.06), mats.brushedSteel);
  intercom.position.set(3.45, 1.26, 2.18);
  root.add(intercom);
  const intercomLed = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.02), mats.cyanEmissive);
  intercomLed.position.set(3.45, 1.32, 2.215);
  root.add(intercomLed);

  // 3D Cantilevered Brutalist Balconies with AC condensers & steel railings (spaced cleanly around billboards)
  const balconySpots: Array<[number, number]> = [
    [3.65, 3.22],
    [8.0, 3.22],
    [13.3, 3.22],
    [5.2, 4.72],
    [9.4, 4.72],
    [12.8, 4.72],
  ];
  for (const [bx, by] of balconySpots) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.14, 0.72), mats.concreteDark);
    slab.position.set(bx, by, 2.34);
    root.add(slab);

    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.06, 0.05), mats.rustMetal);
    frontRail.position.set(bx, by + 0.56, 2.68);
    root.add(frontRail);

    for (let rx = -0.82; rx <= 0.83; rx += 0.41) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.56, 0.04), mats.darkSteel);
      post.position.set(bx + rx, by + 0.28, 2.68);
      root.add(post);
    }

    // Outdoor AC condenser box with spinning rotor on alternating balconies
    if (Math.round(bx + by) % 2 === 0) {
      const ac = buildWallAcUnit(mats, true);
      ac.group.position.set(bx + 0.46, by + 0.34, 2.32);
      root.add(ac.group);
      if (ac.fan) rotors.push(ac.fan);
    }
  }

  // Vertical rainwater downspouts & utility pipes running down the concrete facade
  for (const px of [1.1, 5.55, 9.15, 14.1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5.5, 8), mats.darkSteel);
    pipe.position.set(px, 2.75, 2.06);
    root.add(pipe);
  }

  // Street-level concrete graffiti mural cleanly centered in the open facade bay between vertical facade columns
  const graffitiMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.86, 0.74),
    new THREE.MeshStandardMaterial({
      map: tex.streetGraffiti,
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      roughness: 0.84,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  graffitiMesh.position.set(7.67, 1.38, 2.035);
  root.add(graffitiMesh);

  // Two large illuminated Cyberpunk Neon Billboards framed prominently for the 3/4 isometric camera
  // Billboard A: Vertical Magenta/Amber NEO-NUGGET 2031
  const billAGroup = new THREE.Group();
  billAGroup.position.set(6.18, 3.22, 2.44);
  const billAFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.96, 0.14), mats.darkSteel);
  billAGroup.add(billAFrame);
  const billAFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 1.84),
    new THREE.MeshStandardMaterial({
      map: tex.billboardNeonA,
      color: 0xffffff,
      emissive: 0xe879f9,
      emissiveMap: tex.billboardNeonA,
      emissiveIntensity: 1.15,
      roughness: 0.22,
    })
  );
  billAFace.position.set(0, 0, 0.075);
  billAGroup.add(billAFace);
  for (const by of [-0.62, 0.62]) {
    const mountArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.46), mats.brushedSteel);
    mountArm.position.set(0, by, -0.23);
    billAGroup.add(mountArm);
  }
  root.add(billAGroup);

  // Billboard B: Wide Cyan/Red PROGRAM PIONIZACJA LIVE 20:00
  const billBGroup = new THREE.Group();
  billBGroup.position.set(10.52, 3.38, 2.38);
  const billBFrame = new THREE.Mesh(new THREE.BoxGeometry(2.86, 1.36, 0.14), mats.darkSteel);
  billBGroup.add(billBFrame);
  const billBFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.74, 1.24),
    new THREE.MeshStandardMaterial({
      map: tex.billboardNeonB,
      color: 0xffffff,
      emissive: 0x38bdf8,
      emissiveMap: tex.billboardNeonB,
      emissiveIntensity: 1.1,
      roughness: 0.22,
    })
  );
  billBFace.position.set(0, 0, 0.075);
  billBGroup.add(billBFace);
  root.add(billBGroup);

  // Facade surveillance CCTV watching entrance
  const streetCctv = buildCctvCamera(mats);
  streetCctv.position.set(4.05, 2.38, 2.04);
  root.add(streetCctv);

  // 2. Non-Blocking Flat Wet-Asphalt Details (Crosswalk Zebra Stripes + Cast-Iron Manholes)
  const stripeMat = new THREE.MeshBasicMaterial({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  for (let cz = 4.6; cz <= 8.3; cz += 0.68) {
    const zebra = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.34), stripeMat);
    zebra.rotation.x = -Math.PI / 2;
    zebra.position.set(2.55, 0.014, cz);
    root.add(zebra);
  }

  for (const [mx, mz] of [
    [5.5, 6.4],
    [11.4, 5.5],
  ]) {
    const manhole = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.025, 16), mats.darkSteel);
    manhole.position.set(mx, 0.012, mz);
    root.add(manhole);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.02, 6, 16), mats.rustMetal);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(mx, 0.026, mz);
    root.add(ring);
  }

  // 3. Outer-Perimeter Street Props (Strictly Outside Walkable Tiles x=1..13, y=2..8 — Zero Obstruction!)
  // Glowing cyber-curb bollards along south non-walkable border (row y=9)
  for (const bx of [2.0, 3.6, 7.6, 9.0, 12.8]) {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.68, 10), mats.darkSteel);
    bollard.position.set(bx, 0.34, 9.15);
    root.add(bollard);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.09, 10), mats.cyanEmissive);
    band.position.set(bx, 0.56, 9.15);
    root.add(band);
  }

  // Parked cyberpunk delivery Kei-Van along south curb, clear of the shop opposite
  const van = buildCyberpunkDeliveryVan(mats, tex.contactShadow);
  van.position.set(10.85, 0, 10.25);
  van.rotation.y = 0.05;
  root.add(van);

  // Metro entrance across the avenue facing the street (a bus shelter until its model is here)
  const metro = placeCityModel('metro_entrance', tex, METRO);
  if (metro) root.add(metro);
  else {
    const shelter = buildTransitShelter(mats, tex);
    shelter.position.set(5.4, 0, 10.35);
    root.add(shelter);
  }

  // Shop signs on the facade of CyberBlok 4
  const signs = placeCityModel('signs_block', tex, { x: 0, y: 0, z: 2.01, yaw: 0, scale: 1 });
  if (signs) root.add(signs);

  // Industrial dumpster tucked on western flank sidewalk (outside walkable grid x <= 0)
  const dumpster = buildStreetDumpster(mats, tex.contactShadow);
  dumpster.position.set(-0.35, 0, 2.85);
  dumpster.rotation.y = Math.PI / 2 + 0.08;
  root.add(dumpster);

  // Rusted alley utility dumpster tucked south of the eastern Alley passage (clear of tileY=6)
  const eastDumpster = buildStreetDumpster(mats, tex.contactShadow);
  eastDumpster.position.set(14.65, 0, 8.35);
  eastDumpster.rotation.y = -Math.PI / 2 - 0.06;
  root.add(eastDumpster);

  // Dark receding alleyway vista stub beyond eastern passage (x = 14.4..17.6, z = 5.2..7.8)
  const alleyStubFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x090814, roughness: 0.45, metalness: 0.3 })
  );
  alleyStubFloor.rotation.x = -Math.PI / 2;
  alleyStubFloor.position.set(16.0, 0.014, 6.5);
  root.add(alleyStubFloor);

  const alleyStubWallN = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.6, 0.35), mats.concreteDark);
  alleyStubWallN.position.set(16.0, 1.8, 5.1);
  root.add(alleyStubWallN);

  const alleyStubGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.8),
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  alleyStubGlow.rotation.y = -Math.PI / 2;
  alleyStubGlow.position.set(15.85, 1.15, 6.5);
  root.add(alleyStubGlow);

  // Western neon street ad totem kiosk
  const totemGroup = new THREE.Group();
  totemGroup.position.set(-0.15, 0, 5.6);
  totemGroup.rotation.y = 0.28;
  totemGroup.add(createContactShadow(0.55, tex.contactShadow));
  const totemBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.42), mats.darkSteel);
  totemBase.position.y = 0.12;
  totemGroup.add(totemBase);
  const totemBody = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.95, 0.24), mats.darkSteel);
  totemBody.position.y = 1.18;
  totemGroup.add(totemBody);
  const totemScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.48, 1.48),
    new THREE.MeshStandardMaterial({
      map: tex.billboardNeonA,
      color: 0xffffff,
      emissive: 0xd946ef,
      emissiveMap: tex.billboardNeonA,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    })
  );
  totemScreen.position.set(0, 1.24, 0.126);
  totemGroup.add(totemScreen);
  root.add(totemGroup);

  // Overhead catenary power lines spanning from CyberBlok facade out across the street
  const wireCurves: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [
    [
      new THREE.Vector3(1.2, 3.85, 2.1),
      new THREE.Vector3(5.2, 3.15, 4.1),
      new THREE.Vector3(9.3, 3.45, 5.6),
    ],
    [
      new THREE.Vector3(6.2, 4.15, 2.1),
      new THREE.Vector3(8.1, 3.45, 4.0),
      new THREE.Vector3(9.4, 3.48, 5.6),
    ],
    [
      new THREE.Vector3(9.4, 3.45, 5.6),
      new THREE.Vector3(10.2, 2.85, 8.6),
      new THREE.Vector3(10.8, 2.42, 11.1),
    ],
  ];
  for (const [p0, p1, p2] of wireCurves) {
    const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.018, 6, false), mats.matteRubber));
  }

  // 4. Distant Brutalist Megablock Skyline Silhouette (Fading Into Night Smog — Zero Empty Void!)
  const skylineTowerMat = new THREE.MeshStandardMaterial({
    color: 0x0d131f,
    roughness: 0.88,
    metalness: 0.18,
  });
  const skylineSpecs: Array<{
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    accentHex: number;
  }> = [
    { x: -7.5, z: 3.5, w: 5.2, h: 12.5, d: 5.5, accentHex: 0xa855f7 },
    { x: -6.8, z: 12.2, w: 4.8, h: 10.2, d: 5.2, accentHex: 0x38bdf8 },
    { x: 1.5, z: 24.3, w: 6.4, h: 14.5, d: 5.4, accentHex: 0x38bdf8 },
    { x: 8.8, z: 25.1, w: 6.8, h: 16.2, d: 5.6, accentHex: 0xe879f9 },
    { x: 16.4, z: 18.4, w: 6.2, h: 13.8, d: 5.4, accentHex: 0xf59e0b },
    { x: 20.8, z: 5.8, w: 5.4, h: 12.8, d: 6.0, accentHex: 0x06b6d4 },
    { x: 21.2, z: 13.4, w: 5.2, h: 11.4, d: 5.6, accentHex: 0xa855f7 },
  ];

  for (const b of skylineSpecs) {
    const tower = new THREE.Group();
    tower.position.set(b.x, 0, b.z);

    const mainMass = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), skylineTowerMat);
    mainMass.position.y = b.h / 2;
    tower.add(mainMass);

    // Rooftop mechanical penthouse & antenna mast
    const penthouse = new THREE.Mesh(
      new THREE.BoxGeometry(b.w * 0.56, 1.4, b.d * 0.56),
      skylineTowerMat
    );
    penthouse.position.y = b.h + 0.7;
    tower.add(penthouse);

    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 3.2, 6), mats.darkSteel);
    antenna.position.set(b.w * 0.14, b.h + 2.6, 0);
    tower.add(antenna);

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), mats.redEmissive);
    beacon.position.set(b.w * 0.14, b.h + 4.2, 0);
    tower.add(beacon);

    // Horizontal neon roof trim & glowing distant window bands facing the street
    const accentMat = new THREE.MeshBasicMaterial({ color: b.accentHex });
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.88, 0.14, 0.14), accentMat);
    roofTrim.position.set(0, b.h - 0.5, -b.d / 2 - 0.04);
    tower.add(roofTrim);

    for (let wy = 2.6; wy < b.h - 1.4; wy += 1.65) {
      for (let wx = -b.w * 0.34; wx <= b.w * 0.35; wx += 1.25) {
        if ((Math.round(wx * 3 + wy * 5 + b.x) & 3) === 0) continue;
        const win = new THREE.Mesh(
          new THREE.PlaneGeometry(0.68, 0.28),
          new THREE.MeshBasicMaterial({
            color: (Math.round(wy) + Math.round(wx)) % 2 === 0 ? b.accentHex : 0xfef3c7,
            transparent: true,
            opacity: 0.42,
          })
        );
        win.position.set(wx, wy, -b.d / 2 - 0.02);
        win.rotation.y = Math.PI;
        tower.add(win);
      }
    }

    root.add(tower);
  }

  return { rotors };
}

/**
 * Adds claustrophobic, rain-slicked dead-end Alley architecture behind CyberBlok 4:
 * - Damp rear concrete wall with dripping condensation pipes, utility meters, AC condenser, fire-escape catwalk & drop-ladder
 * - Heavy insulated steam manifold above Paulina's crate & overflowing e-waste dumpster + trash bags next to InPost-2026 (Skrytka 404 nook)
 * - Makeshift workshop LED light pole, extra stacked beer crates of PSUs/heatsinks & smoldering burn barrel (cyber-koksownik) in SE dead-end corner
 * - Low-cutaway rusted transformer chain-link fence topped with razor-wire coils & high-voltage transformer substation silhouette
 * - Damaged glowing violet/magenta adjacent-sector billboard with exposed ballast cables, raindrop ripple rings & dark skyline towers in smog
 */
export function addAlleyEnvironmentDressing(
  root: THREE.Group,
  map: TileMapDef,
  tex: TextureBank
): DressingResult {
  const mats = createSharedDressingMaterials(tex);
  const rotors: THREE.Object3D[] = [];

  const northWallZ = 2.0;
  const eastWallX = map.cols - 1; // 11.0
  const signs = placeCityModel('signs_alley', tex, { x: 0, y: 0, z: northWallZ + 0.01, yaw: 0, scale: 1 });
  if (signs) root.add(signs);

  // 1. Rear CyberBlok 4 Concrete Wall Architectural Relief (North Wall z = 2.0)
  for (const ly of [2.65, 4.1]) {
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(map.cols - 0.4, 0.14, 0.22), mats.concreteLight);
    ledge.position.set(map.cols / 2, ly, northWallZ + 0.08);
    root.add(ledge);
  }

  // Brutalist rear structural concrete buttresses & rusted steel reinforcement tie-plates
  for (const bx of [2.0, 5.95, 9.95]) {
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.2, 0.16), mats.concreteDark);
    buttress.position.set(bx, 2.6, northWallZ + 0.08);
    root.add(buttress);

    for (const ty of [1.2, 2.5, 3.8]) {
      const tiePlate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.04), mats.rustMetal);
      tiePlate.position.set(bx, ty, northWallZ + 0.17);
      root.add(tiePlate);
    }
  }

  // Boarded/Bricked-up upper rear service windows & dark air-shaft louvers high on CyberBlok 4 rear wall
  for (const wx of [3.45, 7.35, 9.15]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.09), mats.darkSteel);
    frame.position.set(wx, 4.52, northWallZ + 0.04);
    root.add(frame);

    const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.44, 0.05), mats.rustMetal);
    shutter.position.set(wx, 4.52, northWallZ + 0.08);
    root.add(shutter);

    const slitGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.05),
      wx > 8 ? mats.magentaEmissive : mats.amberEmissive
    );
    slitGlow.position.set(wx, 4.52, northWallZ + 0.11);
    root.add(slitGlow);
  }

  // Dripping vertical rainwater & condensation downspouts + wet dark runoff streaks
  for (const px of [1.85, 4.15, 5.65, 10.65]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 5.1, 8), mats.rustMetal);
    pipe.position.set(px, 2.55, northWallZ + 0.07);
    root.add(pipe);

    for (const cy of [0.85, 2.15, 3.45, 4.45]) {
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.14), mats.darkSteel);
      clamp.position.set(px, cy, northWallZ + 0.05);
      root.add(clamp);
    }

    const wetStreak = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 4.2),
      new THREE.MeshBasicMaterial({
        color: 0x03050a,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    wetStreak.position.set(px, 2.1, northWallZ + 0.022);
    root.add(wetStreak);
  }

  // Horizontal condensation & steam conduits running along rear wall above Paulina's crate & InPost
  const upperPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, map.cols - 2.2, 8), mats.brushedSteel);
  upperPipe.rotation.z = Math.PI / 2;
  upperPipe.position.set(map.cols / 2, 2.24, northWallZ + 0.11);
  root.add(upperPipe);

  const copperPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, map.cols - 2.6, 8), mats.copperMat);
  copperPipe.rotation.z = Math.PI / 2;
  copperPipe.position.set(map.cols / 2, 2.04, northWallZ + 0.1);
  root.add(copperPipe);

  // Heavy insulated Steam & Condensation Valve Manifold above Paulina's crate (x = 3.1..3.9)
  for (const vx of [3.18, 3.78]) {
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10), mats.darkSteel);
    flange.rotation.z = Math.PI / 2;
    flange.position.set(vx, 2.24, northWallZ + 0.11);
    root.add(flange);

    const valveWheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.085, 0.016, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.6 })
    );
    valveWheel.position.set(vx, 2.24, northWallZ + 0.19);
    root.add(valveWheel);

    const manometer = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 10), mats.copperMat);
    manometer.rotation.x = Math.PI / 2;
    manometer.position.set(vx + 0.14, 2.36, northWallZ + 0.13);
    root.add(manometer);
  }

  // 1b. Rusted Steel Fire-Escape Balcony Catwalk & Drop-Ladder high on rear CyberBlok 4 wall (x = 4.95, y = 3.18)
  const fireEscape = new THREE.Group();
  fireEscape.position.set(4.95, 3.18, northWallZ + 0.36);

  const catwalkDeck = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.06, 0.64), mats.darkSteel);
  fireEscape.add(catwalkDeck);

  // Diagonal steel support brackets anchored into the rear wall
  for (const sx of [-0.78, 0, 0.78]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.06), mats.rustMetal);
    strut.position.set(sx, -0.26, -0.06);
    strut.rotation.x = 0.68;
    fireEscape.add(strut);
  }

  // Rusted safety handrail around fire-escape balcony
  const frontRail = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.035, 0.035), mats.rustMetal);
  frontRail.position.set(0, 0.56, 0.3);
  fireEscape.add(frontRail);
  const midRail = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.028, 0.028), mats.rustMetal);
  midRail.position.set(0, 0.28, 0.3);
  fireEscape.add(midRail);

  for (const px of [-0.88, -0.3, 0.3, 0.88]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.58, 0.035), mats.rustMetal);
    post.position.set(px, 0.29, 0.3);
    fireEscape.add(post);
  }

  // Retracted iron drop-ladder hanging down from the fire escape above the e-waste dumpster (clear of wall plaque)
  const dropLadder = new THREE.Group();
  dropLadder.position.set(-0.64, -0.24, 0.32);
  for (const lx of [-0.13, 0.13]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.026, 1.05, 0.026), mats.darkSteel);
    rail.position.x = lx;
    dropLadder.add(rail);
  }
  for (let ry = -0.44; ry <= 0.44; ry += 0.22) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.26, 6), mats.rustMetal);
    rung.rotation.z = Math.PI / 2;
    rung.position.y = ry;
    dropLadder.add(rung);
  }
  fireEscape.add(dropLadder);

  // Heavy sealed upper service hatch door behind fire-escape catwalk
  const hatchDoor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.28, 0.08), mats.darkSteel);
  hatchDoor.position.set(0.25, 0.66, -0.31);
  fireEscape.add(hatchDoor);
  const hatchLight = buildCagedBulkheadLamp(mats, mats.redEmissive);
  hatchLight.position.set(0.25, 1.42, -0.28);
  fireEscape.add(hatchLight);

  root.add(fireEscape);

  // Caged bulkhead warning lamps mounted along the damp rear wall
  const entranceBulkhead = buildCagedBulkheadLamp(mats, mats.cyanEmissive);
  entranceBulkhead.position.set(1.52, 2.38, northWallZ + 0.05);
  root.add(entranceBulkhead);

  const lockerBulkhead = buildCagedBulkheadLamp(mats, mats.amberEmissive);
  lockerBulkhead.position.set(6.5, 2.48, northWallZ + 0.05);
  root.add(lockerBulkhead);

  // Outdoor AC condenser units humming on rear wall
  for (const [ax, ay] of [
    [2.75, 3.18],
    [8.35, 3.18],
  ]) {
    const ac = buildWallAcUnit(mats, true);
    ac.group.position.set(ax, ay, northWallZ + 0.16);
    root.add(ac.group);
    if (ac.fan) rotors.push(ac.fan);
  }

  // Industrial wall breaker box near Paulina's crate + STREFA E-ODPADÓW stencil plaque + neon graffiti
  const alleyFuse = buildWallFuseBox(mats, tex);
  alleyFuse.position.set(2.35, 1.38, northWallZ + 0.09);
  root.add(alleyFuse);

  const alleyZonePlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(1.38, 0.62),
    new THREE.MeshStandardMaterial({
      map: tex.alleyTag,
      color: 0xffffff,
      emissive: 0xa855f7,
      emissiveMap: tex.alleyTag,
      emissiveIntensity: 0.65,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  alleyZonePlaque.position.set(4.92, 1.66, northWallZ + 0.032);
  root.add(alleyZonePlaque);

  const alleyGraffiti = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 0.68),
    new THREE.MeshStandardMaterial({
      map: tex.streetGraffiti,
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.88,
      roughness: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  alleyGraffiti.position.set(7.9, 1.56, northWallZ + 0.03);
  root.add(alleyGraffiti);

  // 2. Overflowing Rusted E-Waste Dumpster & Black Trash Bags Wedged Right Beside InPost-2026 (Skrytka 404 Dark Nook!)
  const ewasteDumpster = buildStreetDumpster(mats, tex.contactShadow);
  ewasteDumpster.position.set(4.82, 0, 2.42);
  ewasteDumpster.scale.set(0.76, 0.92, 0.72);

  // Protruding discarded electronics inside the dumpster (broken CRT shell, green motherboard PCB, ribbon cables)
  const scrapCrt = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.32), mats.concreteLight);
  scrapCrt.position.set(-0.22, 0.96, 0.06);
  scrapCrt.rotation.set(0.25, 0.4, -0.18);
  ewasteDumpster.add(scrapCrt);

  const scrapPcb = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.03, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45, metalness: 0.35 })
  );
  scrapPcb.position.set(0.18, 0.98, 0.12);
  scrapPcb.rotation.set(-0.38, -0.22, 0.44);
  ewasteDumpster.add(scrapPcb);

  const danglingCableCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0.05, 0.96, 0.28),
    new THREE.Vector3(0.12, 0.65, 0.48),
    new THREE.Vector3(0.02, 0.35, 0.42)
  );
  ewasteDumpster.add(
    new THREE.Mesh(new THREE.TubeGeometry(danglingCableCurve, 8, 0.018, 6, false), mats.matteRubber)
  );
  root.add(ewasteDumpster);

  // Heaped black plastic e-waste trash bags & soggy cardboard parcel boxes tucked along the rear curb (z <= 2.52)
  const trashBagMat = new THREE.MeshStandardMaterial({
    color: 0x11151c,
    roughness: 0.34,
    metalness: 0.24,
  });
  for (const [bx, bz, sx, sy, sz] of [
    [4.12, 2.38, 0.24, 0.2, 0.22],
    [4.32, 2.46, 0.2, 0.17, 0.19],
    [7.48, 2.36, 0.25, 0.21, 0.22],
    [7.72, 2.42, 0.21, 0.18, 0.2],
  ]) {
    const bag = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), trashBagMat);
    bag.scale.set(sx, sy, sz);
    bag.position.set(bx, sy * 0.85, bz);
    root.add(bag);
  }

  // 3. Makeshift Tall LED Workshop Lamp on a Pole Arching Over Rysiek's BGA Stall (x = 9.5, z = 2.5)
  const lampRig = new THREE.Group();
  lampRig.position.set(10.22, 0, 2.24);
  const poleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.22, 10), mats.concreteDark);
  poleBase.position.y = 0.11;
  lampRig.add(poleBase);

  const poleShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 2.48, 8), mats.rustMetal);
  poleShaft.position.y = 1.34;
  poleShaft.rotation.z = 0.05;
  lampRig.add(poleShaft);

  const poleArm = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.035, 0.035), mats.brushedSteel);
  poleArm.position.set(-0.42, 2.52, 0.16);
  poleArm.rotation.y = -0.18;
  lampRig.add(poleArm);

  const ledHousing = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.075, 0.18), mats.darkSteel);
  ledHousing.position.set(-0.74, 2.47, 0.22);
  ledHousing.rotation.x = 0.14;
  lampRig.add(ledHousing);

  const ledStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.03, 0.12),
    new THREE.MeshStandardMaterial({
      color: 0xf0f9ff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 4.2,
      roughness: 0.15,
    })
  );
  ledStrip.position.set(-0.74, 2.43, 0.22);
  ledStrip.rotation.x = 0.14;
  lampRig.add(ledStrip);

  // Coiled power cord taped around Rysiek's workshop lamp pole
  const lampCordCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.35, 2.48, 0.15),
    new THREE.Vector3(0.08, 1.35, 0.12),
    new THREE.Vector3(-0.15, 0.12, 0.05)
  );
  lampRig.add(new THREE.Mesh(new THREE.TubeGeometry(lampCordCurve, 10, 0.012, 6, false), mats.matteRubber));
  root.add(lampRig);

  // Extra stacked beer crates packed with old PSUs, heatsinks & scrap electronics against dead-end east wall
  const crateColors = [0x1d4ed8, 0x15803d, 0x991b1b, 0x334155];
  const crateStacks: Array<[number, number, number]> = [
    [10.58, 0.16, 2.45],
    [10.58, 0.48, 2.48],
    [10.58, 0.16, 3.05],
    [10.56, 0.16, 3.85],
    [10.56, 0.48, 3.83],
  ];
  crateStacks.forEach(([cx, cy, cz], idx) => {
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.3, 0.34),
      new THREE.MeshStandardMaterial({
        color: crateColors[idx % crateColors.length],
        roughness: 0.78,
        metalness: 0.16,
      })
    );
    crate.position.set(cx, cy, cz);
    crate.rotation.y = idx % 2 === 0 ? 0.08 : -0.1;
    root.add(crate);

    if (idx === 1 || idx === 4) {
      const scrapPsu = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.18), mats.brushedSteel);
      scrapPsu.position.set(cx - 0.02, cy + 0.2, cz);
      scrapPsu.rotation.y = 0.35;
      root.add(scrapPsu);
    }
  });

  // Empties beside Rysiek's stall
  addBeerCans(root, tex, 8.45, 2.32, 0.08);

  // 3b. Smoldering Street Burn Barrel ("Cyber-Koksownik") tucked in the dark SE dead-end corner (x = 10.48, z = 4.56)
  const burnBarrel = new THREE.Group();
  burnBarrel.position.set(10.48, 0, 4.56);

  const barrelShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.82),
    new THREE.MeshBasicMaterial({
      map: tex.contactShadow,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    })
  );
  barrelShadow.rotation.x = -Math.PI / 2;
  barrelShadow.position.y = 0.015;
  burnBarrel.add(barrelShadow);

  const drumMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.24, 0.76, 14), mats.rustMetal);
  drumMesh.position.y = 0.38;
  burnBarrel.add(drumMesh);

  for (const ry of [0.16, 0.4, 0.64, 0.75]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.252, 0.012, 6, 14), mats.darkSteel);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = ry;
    burnBarrel.add(rib);
  }

  // Dark ash bed inside the rim + glowing red-orange ember chunks & side air-hole ember slots
  const ashBed = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.08, 12), mats.matteRubber);
  ashBed.position.y = 0.71;
  burnBarrel.add(ashBed);

  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xfed7aa,
    emissive: 0xea580c,
    emissiveIntensity: 3.2,
    roughness: 0.35,
  });
  for (const [ex, ez, es, er] of [
    [-0.06, 0.03, 0.09, 0.3],
    [0.07, -0.04, 0.08, -0.4],
    [0.01, 0.07, 0.075, 0.8],
    [-0.04, -0.06, 0.07, 0.15],
  ]) {
    const coal = new THREE.Mesh(new THREE.DodecahedronGeometry(es, 0), emberMat);
    coal.position.set(ex, 0.75, ez);
    coal.rotation.set(er, er * 1.3, 0);
    burnBarrel.add(coal);
  }

  for (let a = 0; a < 6; a++) {
    const ang = (a * Math.PI) / 3;
    const hole = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.03), emberMat);
    hole.position.set(Math.cos(ang) * 0.245, 0.48 + (a % 2) * 0.1, Math.sin(ang) * 0.245);
    hole.rotation.y = -ang;
    burnBarrel.add(hole);
  }
  root.add(burnBarrel);

  // East dead-end wall leaning corrugated scrap sheet & CCTV
  const leanSheet = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.35, 0.92), mats.rustMetal);
  leanSheet.position.set(eastWallX - 0.14, 0.66, 3.35);
  leanSheet.rotation.z = 0.14;
  root.add(leanSheet);

  const alleyCctv = buildCctvCamera(mats);
  alleyCctv.rotation.y = -Math.PI / 2;
  alleyCctv.position.set(eastWallX - 0.04, 2.75, 2.35);
  root.add(alleyCctv);

  // 4. Low-Cutaway Rusted Transformer Chain-Link Fence along South Border (z = 5.06 — never blocks camera!)
  const fenceMeshMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.68,
    metalness: 0.68,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
  });
  for (let fx = 1.4; fx <= 10.8; fx += 1.55) {
    const fPost = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.92, 8), mats.rustMetal);
    fPost.position.set(fx, 0.46, 5.06);
    root.add(fPost);
  }
  const fenceTopRail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 9.6, 8), mats.rustMetal);
  fenceTopRail.rotation.z = Math.PI / 2;
  fenceTopRail.position.set(6.1, 0.88, 5.06);
  root.add(fenceTopRail);

  // Coils of rusted razor / barbed wire along top of the south transformer fence (low y = 0.96, zero occlusion!)
  for (let rx = 1.6; rx <= 10.5; rx += 0.42) {
    const razorLoop = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.009, 5, 10), mats.brushedSteel);
    razorLoop.position.set(rx, 0.95, 5.06);
    razorLoop.rotation.y = Math.PI / 3;
    root.add(razorLoop);
  }

  const fenceWire = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 0.72), fenceMeshMat);
  fenceWire.position.set(6.1, 0.5, 5.06);
  root.add(fenceWire);

  // High-voltage transformer hazard signs clipped to the south fence
  for (const hx of [3.8, 7.6]) {
    const hvSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.24, 0.03),
      new THREE.MeshStandardMaterial({ map: tex.hazardStripe, roughness: 0.5 })
    );
    hvSign.position.set(hx, 0.64, 5.02);
    root.add(hvSign);
  }

  // Dark High-Voltage Transformer Substation Unit just beyond the SE corner of the fence (x = 11.55, z = 4.95)
  const substation = new THREE.Group();
  substation.position.set(11.55, 0, 4.95);
  const subBody = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.65, 0.95), mats.darkSteel);
  subBody.position.y = 0.82;
  substation.add(subBody);
  for (let fin = -0.36; fin <= 0.36; fin += 0.18) {
    const radiator = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.25, 1.05), mats.rustMetal);
    radiator.position.set(fin, 0.82, 0);
    substation.add(radiator);
  }
  for (const ix of [-0.32, 0, 0.32]) {
    const ceramicBushing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.075, 0.42, 8),
      mats.concreteLight
    );
    ceramicBushing.position.set(ix, 1.84, 0);
    substation.add(ceramicBushing);
    const arcTip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), mats.cyanEmissive);
    arcTip.position.set(ix, 2.06, 0);
    substation.add(arcTip);
  }
  root.add(substation);

  // Raindrop impact ripple rings on the wet neon puddles
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xd8b4fe,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const [rx, rz, rScale] of [
    [3.05, 3.62, 1.0],
    [6.35, 3.82, 1.25],
    [6.65, 3.92, 0.75],
    [9.15, 3.68, 1.1],
  ]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.12 * rScale, 0.145 * rScale, 16), rippleMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(rx, 0.019, rz);
    root.add(ring);
  }

  // Overhead sagging power wires crisscrossing high above the dead-end alley
  const wirePairs: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [
    [
      new THREE.Vector3(2.2, 3.4, 2.08),
      new THREE.Vector3(5.6, 2.95, 3.65),
      new THREE.Vector3(9.4, 3.35, 5.12),
    ],
    [
      new THREE.Vector3(6.8, 3.55, 2.08),
      new THREE.Vector3(8.9, 3.05, 3.4),
      new THREE.Vector3(10.95, 3.25, 4.4),
    ],
    [
      new THREE.Vector3(3.6, 4.15, 2.08),
      new THREE.Vector3(7.4, 3.65, 2.85),
      new THREE.Vector3(10.92, 3.85, 3.45),
    ],
  ];
  for (const [p0, p1, p2] of wirePairs) {
    const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.016, 6, false), mats.matteRubber));
  }

  // 5. Damaged Glowing Violet/Magenta Billboard Mounted Crookedly on the East Dead-End Wall (visible & glowing!)
  const brokenBill = new THREE.Group();
  brokenBill.position.set(eastWallX - 0.14, 2.62, 3.32);
  brokenBill.rotation.y = -Math.PI / 2;
  brokenBill.rotation.z = -0.06;
  const bbFrame = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.18, 0.14), mats.darkSteel);
  brokenBill.add(bbFrame);

  // Exposed high-voltage neon ballast box & dangling feeder cable under the crooked billboard
  const ballastBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.14), mats.rustMetal);
  ballastBox.position.set(-0.75, -0.68, 0.04);
  brokenBill.add(ballastBox);
  const ballastLed = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), mats.magentaEmissive);
  ballastLed.position.set(-0.75, -0.68, 0.12);
  brokenBill.add(ballastLed);

  const bbFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.22, 1.06),
    new THREE.MeshStandardMaterial({
      map: tex.brokenBillboardAlley,
      color: 0xffffff,
      emissive: 0xc084fc,
      emissiveMap: tex.brokenBillboardAlley,
      emissiveIntensity: 1.65,
      roughness: 0.22,
    })
  );
  bbFace.position.set(0, 0, 0.075);
  brokenBill.add(bbFace);
  root.add(brokenBill);

  // Distant neighboring brutalist sector silhouettes placed strictly behind the North/East walls (never blocking camera!)
  const bgTowerMat = new THREE.MeshStandardMaterial({
    color: 0x090a14,
    roughness: 0.9,
    metalness: 0.16,
  });
  for (const [bx, bz, bw, bh, bd, accent] of [
    [15.6, 2.2, 4.6, 10.5, 4.8, 0xa855f7],
    [16.2, -3.5, 5.2, 12.2, 4.8, 0xd946ef],
    [5.5, -5.2, 6.2, 11.5, 4.6, 0x38bdf8],
  ] as const) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bgTowerMat);
    t.position.set(bx, bh / 2, bz);
    root.add(t);
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(bw * 0.84, 0.12, 0.12),
      new THREE.MeshBasicMaterial({ color: accent })
    );
    trim.position.set(bx, bh - 0.55, bz + bd / 2 + 0.04);
    root.add(trim);
  }

  return { rotors };
}

