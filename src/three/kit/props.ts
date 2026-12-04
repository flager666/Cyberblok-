import * as THREE from 'three';
import { GeometryBatcher, decalQuad, quad } from './batcher';
import { getDecalAtlas, getSignTexture, getSkylineScreen } from './kitTextures';

/**
 * Shared PBR material palette + geometry helpers for the location detail pass.
 * All props are batched (merged per material), so a room with hundreds of pieces costs
 * roughly one draw call per material.
 */
export function createKitMaterials() {
  const std = (color: number, roughness: number, metalness: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.35, ...extra });
  const glow = (color: number, intensity: number) =>
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.3, metalness: 0 });
  return {
    paintedSteel: std(0x39424c, 0.55, 0.55),
    darkSteel: std(0x1a1f25, 0.45, 0.7),
    steel: std(0x8b95a1, 0.32, 0.85),
    galvanized: std(0x6f7880, 0.5, 0.75),
    rust: std(0x6b3a20, 0.85, 0.45),
    copper: std(0xb06a3a, 0.35, 0.9),
    brass: std(0xa98a43, 0.35, 0.85),
    wood: std(0x6a4a30, 0.75, 0.02),
    darkWood: std(0x3a2818, 0.8, 0.02),
    plywood: std(0x6b5640, 0.85, 0.0),
    plasticBlack: std(0x16181c, 0.5, 0.05),
    plasticGrey: std(0x5a6068, 0.55, 0.05),
    plasticWhite: std(0x9da09c, 0.45, 0.02),
    plasticBeige: std(0x8c846f, 0.6, 0.02),
    redPaint: std(0x9b1c1c, 0.45, 0.25),
    yellowPaint: std(0xc99a12, 0.5, 0.2),
    greenPaint: std(0x2f5a3f, 0.5, 0.2),
    bluePaint: std(0x1f4e79, 0.5, 0.25),
    rubber: std(0x101113, 0.9, 0.0),
    mat: std(0x3d2b20, 0.98, 0.0),
    matGrey: std(0x2b2f33, 0.98, 0.0),
    fabricDark: std(0x22262e, 0.95, 0.0),
    fabricRed: std(0x6e1d22, 0.95, 0.0),
    fabricOlive: std(0x3d4a2a, 0.95, 0.0),
    cardboard: std(0x8a6a44, 0.9, 0.0),
    insulation: std(0xb8bcc0, 0.35, 0.8), // foil-wrapped pipe lagging
    concrete: std(0x6a6862, 0.95, 0.02),
    glassDark: std(0x0a1118, 0.08, 0.6, { transparent: true, opacity: 0.82 }),
    mirror: std(0x9aa6b0, 0.04, 1.0),
    lampWarm: glow(0xffe2b0, 2.6),
    lampCool: glow(0xd8f3ff, 2.8),
    lampDead: std(0x8a9096, 0.35, 0.1),
    ledRed: glow(0xff2d2d, 3.2),
    ledGreen: glow(0x22ff88, 2.8),
    ledCyan: glow(0x22d3ee, 2.6),
    ledAmber: glow(0xffa524, 2.6),
    ledMagenta: glow(0xe24bff, 2.6),
    exitGreen: glow(0x16c75a, 2.0),
    decal: new THREE.MeshStandardMaterial({
      map: getDecalAtlas(),
      transparent: true,
      roughness: 0.8,
      metalness: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
    skyline: new THREE.MeshBasicMaterial({ map: getSkylineScreen(), color: 0x8a8a8a, toneMapped: true }),
  };
}

export type KitMats = ReturnType<typeof createKitMaterials>;

/** Text sign material (emissive or plain). */
export function signMaterial(label: string, fg: string, bg: string, emissive = 0, w = 512, h = 128, font?: string): THREE.MeshStandardMaterial {
  const t = getSignTexture(label, fg, bg, w, h, font);
  return new THREE.MeshStandardMaterial({
    map: t,
    emissiveMap: emissive ? t : null,
    emissive: emissive ? 0xffffff : 0x000000,
    emissiveIntensity: emissive,
    roughness: 0.5,
    metalness: 0.05,
  });
}

/**
 * Local placement helper: every builder receives a "frame" matrix (an edge frame or a world
 * placement) and adds its parts in local coordinates.
 */
export class Placer {
  private m = new THREE.Matrix4();
  private tmp = new THREE.Object3D();
  constructor(public batch: GeometryBatcher, frame: THREE.Matrix4) {
    this.m.copy(frame);
  }
  part(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void {
    this.tmp.position.set(x, y, z);
    this.tmp.rotation.set(rx, ry, rz);
    this.tmp.scale.set(1, 1, 1);
    this.tmp.updateMatrix();
    this.batch.addMatrix(geo, mat, new THREE.Matrix4().multiplyMatrices(this.m, this.tmp.matrix));
  }
  box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void {
    this.part(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  }
  cyl(rt: number, rb: number, h: number, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, seg = 10): void {
    this.part(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, rx, ry, rz);
  }
  /** Horizontal pipe along local x from x0 to x1. */
  pipeX(x0: number, x1: number, y: number, z: number, r: number, mat: THREE.Material, seg = 10): void {
    this.part(new THREE.CylinderGeometry(r, r, Math.abs(x1 - x0), seg), mat, (x0 + x1) / 2, y, z, 0, 0, Math.PI / 2);
  }
  /** Horizontal pipe along local z. */
  pipeZ(z0: number, z1: number, y: number, x: number, r: number, mat: THREE.Material, seg = 10): void {
    this.part(new THREE.CylinderGeometry(r, r, Math.abs(z1 - z0), seg), mat, x, y, (z0 + z1) / 2, Math.PI / 2, 0, 0);
  }
  decal(cell: number, w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, rz = 0): void {
    this.part(decalQuad(w, h, cell), mat, x, y, z, 0, 0, rz);
  }
  floorDecal(cell: number, w: number, h: number, mat: THREE.Material, x: number, z: number, rot = 0, y = 0.01): void {
    const g = decalQuad(w, h, cell);
    g.rotateX(-Math.PI / 2);
    this.part(g, mat, x, y, z, 0, rot, 0);
  }
  plane(w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void {
    this.part(quad(w, h), mat, x, y, z, rx, ry, rz);
  }
  /** Sagging cable (tube) through points given in local coords. */
  cable(points: Array<[number, number, number]>, r: number, mat: THREE.Material, seg = 24): void {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    this.part(new THREE.TubeGeometry(curve, seg, r, 5, false), mat, 0, 0, 0);
  }
}

export function worldFrame(x: number, y: number, z: number, yaw = 0): THREE.Matrix4 {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  o.rotation.set(0, yaw, 0);
  o.updateMatrix();
  return o.matrix.clone();
}

// =============================================================================================
// Wall-mounted builders (local frame: x along wall, y up, z out of the wall into the room)
// =============================================================================================

/** Flat apartment door with frame, number plate, peephole, handle and a doormat. */
export function apartmentDoor(p: Placer, k: KitMats, x: number, number: string, leaf: THREE.Material, numberMat?: THREE.Material): void {
  const w = 0.9;
  const h = 2.05;
  // frame
  p.box(0.07, h + 0.07, 0.07, k.paintedSteel, x - w / 2 - 0.035, (h + 0.07) / 2, 0.03);
  p.box(0.07, h + 0.07, 0.07, k.paintedSteel, x + w / 2 + 0.035, (h + 0.07) / 2, 0.03);
  p.box(w + 0.14, 0.07, 0.07, k.paintedSteel, x, h + 0.035, 0.03);
  // leaf with two inset panels
  p.box(w, h, 0.045, leaf, x, h / 2, 0.022);
  p.box(w - 0.22, 0.75, 0.012, leaf, x, 1.45, 0.05);
  p.box(w - 0.22, 0.75, 0.012, leaf, x, 0.55, 0.05);
  // handle + escutcheon + lock
  p.box(0.04, 0.2, 0.012, k.steel, x + w / 2 - 0.1, 1.0, 0.05);
  p.box(0.13, 0.025, 0.025, k.steel, x + w / 2 - 0.15, 1.02, 0.07);
  p.cyl(0.012, 0.012, 0.012, k.brass, x + w / 2 - 0.1, 1.15, 0.052, Math.PI / 2);
  // peephole
  p.cyl(0.012, 0.012, 0.02, k.brass, x, 1.6, 0.05, Math.PI / 2);
  // number plate
  if (numberMat) p.plane(0.16, 0.08, numberMat, x, 1.78, 0.05);
  // kick plate
  p.box(w - 0.04, 0.18, 0.008, k.steel, x, 0.1, 0.048);
  // doorbell on the wall
  p.box(0.06, 0.08, 0.02, k.plasticBeige, x + w / 2 + 0.18, 1.35, 0.01);
  p.cyl(0.014, 0.014, 0.012, k.plasticBlack, x + w / 2 + 0.18, 1.35, 0.024, Math.PI / 2);
}

/** Doormat lying on the floor in front of a wall position. */
export function doormat(p: Placer, k: KitMats, x: number, mat?: THREE.Material): void {
  p.box(0.78, 0.012, 0.5, mat ?? k.mat, x, 0.006, 0.32, 0, ((x * 7.31) % 0.08) - 0.04, 0);
}

/** PRL bank of letterboxes. */
export function mailboxBank(p: Placer, k: KitMats, x: number, y: number, cols = 4, rows = 3): void {
  const bw = 0.26;
  const bh = 0.2;
  const W = cols * bw + 0.04;
  const Hh = rows * bh + 0.04;
  p.box(W, Hh, 0.18, k.galvanized, x, y, 0.09);
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const bx = x - W / 2 + 0.02 + bw * (c + 0.5);
      const by = y - Hh / 2 + 0.02 + bh * (r + 0.5);
      const dented = (c * 3 + r) % 5 === 0;
      p.box(bw - 0.02, bh - 0.02, 0.012, dented ? k.paintedSteel : k.steel, bx, by, 0.185, dented ? 0.05 : 0);
      p.box(bw - 0.08, 0.012, 0.012, k.darkSteel, bx, by + 0.05, 0.193); // slot
      p.box(0.07, 0.025, 0.004, k.plasticWhite, bx - 0.05, by - 0.04, 0.194); // name label
      p.cyl(0.008, 0.008, 0.01, k.brass, bx + 0.08, by - 0.04, 0.195, Math.PI / 2);
    }
  }
  // flyers stuffed in a couple of slots
  p.box(0.12, 0.05, 0.002, k.plasticWhite, x - W / 2 + 0.15, y + Hh / 2 - 0.08, 0.2, 0, 0, 0.3);
  p.box(0.1, 0.06, 0.002, k.yellowPaint, x + W / 2 - 0.2, y - 0.02, 0.2, 0, 0, -0.2);
}

/** Cork notice board with pinned papers (decals). */
export function noticeBoard(p: Placer, k: KitMats, x: number, y: number): void {
  p.box(1.0, 0.7, 0.03, k.wood, x, y, 0.015);
  p.box(0.94, 0.64, 0.01, k.cardboard, x, y, 0.032);
  p.decal(7, 0.3, 0.34, k.decal, x - 0.25, y + 0.05, 0.04, -0.03);
  p.decal(14, 0.24, 0.3, k.decal, x + 0.05, y - 0.06, 0.041, 0.06);
  p.decal(9, 0.26, 0.3, k.decal, x + 0.32, y + 0.08, 0.042, -0.02);
}

/** Red hydrant / fire hose cabinet ("HYDRANT"). */
export function hydrantCabinet(p: Placer, k: KitMats, x: number, label: THREE.Material): void {
  p.box(0.62, 0.74, 0.2, k.redPaint, x, 1.25, 0.1);
  p.box(0.54, 0.5, 0.01, k.glassDark, x, 1.2, 0.205);
  p.cyl(0.18, 0.18, 0.1, k.fabricRed, x, 1.2, 0.12, Math.PI / 2, 0, 0, 14);
  p.cyl(0.05, 0.05, 0.12, k.steel, x, 1.2, 0.13, Math.PI / 2);
  p.plane(0.5, 0.1, label, x, 1.53, 0.202);
}

/** Old ribbed cast-iron radiator with pipes. */
export function radiator(p: Placer, k: KitMats, x: number, fins = 10, mat?: THREE.Material): void {
  const m = mat ?? k.plasticBeige;
  const fw = 0.07;
  const W = fins * fw;
  for (let i = 0; i < fins; i++) {
    p.box(fw - 0.012, 0.55, 0.12, m, x - W / 2 + fw * (i + 0.5), 0.45, 0.12);
  }
  p.box(W, 0.04, 0.08, m, x, 0.73, 0.12);
  p.box(W, 0.04, 0.08, m, x, 0.17, 0.12);
  p.pipeX(x - W / 2 - 0.15, x - W / 2, 0.73, 0.12, 0.016, k.paintedSteel);
  p.cyl(0.016, 0.016, 2.0, k.paintedSteel, x - W / 2 - 0.15, 1.73, 0.12);
  p.cyl(0.03, 0.03, 0.05, k.redPaint, x + W / 2 + 0.03, 0.73, 0.12, 0, 0, Math.PI / 2); // valve knob
}

/** Surface-mounted light switch / socket. */
export function switchPlate(p: Placer, k: KitMats, x: number, y: number, socket = false): void {
  p.box(0.08, 0.08, 0.018, k.plasticBeige, x, y, 0.009);
  if (socket) {
    p.cyl(0.025, 0.025, 0.006, k.plasticWhite, x, y, 0.02, Math.PI / 2);
  } else {
    p.box(0.03, 0.04, 0.012, k.plasticWhite, x, y, 0.022);
  }
}

/** Horizontal electrical conduit with junction boxes along the wall. */
export function conduitRun(p: Placer, k: KitMats, x0: number, x1: number, y: number): void {
  p.pipeX(x0, x1, y, 0.025, 0.012, k.plasticGrey, 6);
  for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.9) {
    p.box(0.03, 0.04, 0.04, k.plasticGrey, x, y, 0.02);
  }
}

/** Intercom / domofon panel with screen. */
export function intercom(p: Placer, k: KitMats, x: number, y: number): void {
  p.box(0.14, 0.24, 0.035, k.plasticBlack, x, y, 0.018);
  p.box(0.1, 0.07, 0.006, k.ledCyan, x, y + 0.05, 0.037);
  for (let i = 0; i < 3; i++) p.box(0.024, 0.024, 0.008, k.steel, x - 0.035 + i * 0.035, y - 0.05, 0.038);
  p.box(0.02, 0.02, 0.006, k.ledGreen, x + 0.05, y - 0.09, 0.038);
}

/** Fake LED window panel showing a skyline, with frame, sill and half-closed blinds. */
export function ledWindow(p: Placer, k: KitMats, x: number, y: number, w: number, h: number): void {
  p.plane(w, h, k.skyline, x, y, 0.02);
  // frame & mullion
  p.box(w + 0.1, 0.06, 0.06, k.plasticWhite, x, y + h / 2 + 0.03, 0.03);
  p.box(w + 0.16, 0.05, 0.16, k.plasticWhite, x, y - h / 2 - 0.025, 0.07); // sill
  p.box(0.06, h, 0.06, k.plasticWhite, x - w / 2 - 0.03, y, 0.03);
  p.box(0.06, h, 0.06, k.plasticWhite, x + w / 2 + 0.03, y, 0.03);
  p.box(0.04, h, 0.04, k.plasticWhite, x, y, 0.03);
  // blinds pulled 40% down
  const blind = h * 0.4;
  for (let i = 0; i < 10; i++) {
    p.box(w, 0.006, 0.03, k.plasticWhite, x, y + h / 2 - (i + 0.5) * (blind / 10), 0.05, -0.5);
  }
  p.box(w + 0.04, 0.05, 0.05, k.plasticGrey, x, y + h / 2 - 0.02, 0.06);
}

/** Wall hooks with a hanging hoodie and a cap. */
export function coatHooks(p: Placer, k: KitMats, x: number): void {
  p.box(0.7, 0.08, 0.025, k.darkWood, x, 1.68, 0.012);
  for (let i = 0; i < 4; i++) p.cyl(0.01, 0.01, 0.08, k.steel, x - 0.25 + i * 0.17, 1.66, 0.05, Math.PI / 2.4);
  // hoodie (body + sleeves)
  p.box(0.34, 0.55, 0.1, k.fabricOlive, x - 0.08, 1.33, 0.09, 0.08);
  p.box(0.08, 0.45, 0.07, k.fabricOlive, x - 0.27, 1.36, 0.08, 0, 0, 0.12);
  p.box(0.12, 0.12, 0.1, k.fabricOlive, x - 0.08, 1.62, 0.1);
  // cap
  p.cyl(0.08, 0.09, 0.07, k.fabricRed, x + 0.17, 1.6, 0.09, 1.2);
  p.box(0.12, 0.012, 0.08, k.fabricRed, x + 0.17, 1.55, 0.16, 0.6);
}

/** Low shoe rack with sneakers and boots. */
export function shoeRack(p: Placer, k: KitMats, x: number): void {
  p.box(0.8, 0.02, 0.3, k.darkWood, x, 0.12, 0.16);
  p.box(0.8, 0.02, 0.3, k.darkWood, x, 0.32, 0.16);
  p.box(0.02, 0.34, 0.3, k.darkWood, x - 0.39, 0.17, 0.16);
  p.box(0.02, 0.34, 0.3, k.darkWood, x + 0.39, 0.17, 0.16);
  const shoes: Array<[number, number, THREE.Material]> = [
    [-0.25, 0.13, k.plasticWhite],
    [-0.12, 0.13, k.plasticWhite],
    [0.12, 0.33, k.rubber],
    [0.25, 0.33, k.rubber],
    [0.2, 0.13, k.fabricRed],
  ];
  for (const [sx, sy, m] of shoes) {
    p.box(0.1, 0.07, 0.26, m, x + sx, sy + 0.045, 0.17);
    p.box(0.1, 0.02, 0.27, k.rubber, x + sx, sy + 0.012, 0.17);
  }
  // pair on the floor
  p.box(0.1, 0.12, 0.28, k.rubber, x + 0.55, 0.06, 0.25, 0, 0.3);
  p.box(0.1, 0.12, 0.28, k.rubber, x + 0.68, 0.06, 0.3, 0, -0.2);
}

/** Wall mirror. */
export function mirror(p: Placer, k: KitMats, x: number, y: number, w: number, h: number): void {
  p.box(w + 0.05, h + 0.05, 0.02, k.darkSteel, x, y, 0.01);
  p.box(w, h, 0.006, k.mirror, x, y, 0.022);
}

/** Small wall shelf with props. */
export function wallShelf(p: Placer, k: KitMats, x: number, y: number, w: number, items: THREE.Material[]): void {
  p.box(w, 0.025, 0.2, k.darkWood, x, y, 0.1);
  p.box(0.02, 0.12, 0.15, k.steel, x - w / 2 + 0.08, y - 0.06, 0.075);
  p.box(0.02, 0.12, 0.15, k.steel, x + w / 2 - 0.08, y - 0.06, 0.075);
  items.forEach((m, i) => {
    const ix = x - w / 2 + 0.12 + i * ((w - 0.24) / Math.max(1, items.length - 1));
    if (i % 3 === 0) p.cyl(0.04, 0.05, 0.1, k.concrete, ix, y + 0.065, 0.1); // pot
    if (i % 3 === 0) p.cyl(0.005, 0.005, 0.14, k.fabricOlive, ix, y + 0.18, 0.1);
    if (i % 3 === 1) p.box(0.06, 0.16, 0.1, m, ix, y + 0.09, 0.1);
    if (i % 3 === 2) p.cyl(0.03, 0.03, 0.12, m, ix, y + 0.072, 0.1);
  });
}

/** Steel slatted storage locker (komórka lokatorska) for basement aisles. */
export function storageCage(p: Placer, k: KitMats, x: number, w: number, label: THREE.Material): void {
  const h = 2.2;
  const d = 0.24;
  // posts
  for (const px of [x - w / 2, x + w / 2]) {
    p.box(0.05, h, 0.05, k.darkWood, px, h / 2, d);
  }
  p.box(w, 0.05, 0.05, k.darkWood, x, h, d);
  p.box(w, 0.05, 0.05, k.darkWood, x, 0.05, d);
  // vertical slats with gaps
  for (let sx = x - w / 2 + 0.06; sx < x + w / 2 - 0.03; sx += 0.11) {
    p.box(0.07, h - 0.1, 0.018, k.plywood, sx, h / 2, d);
  }
  // door hasp & padlock
  p.box(0.12, 0.03, 0.02, k.steel, x + w / 2 - 0.15, 1.1, d + 0.02);
  p.box(0.05, 0.06, 0.025, k.brass, x + w / 2 - 0.12, 1.06, d + 0.035);
  p.plane(0.16, 0.08, label, x, 1.75, d + 0.012);
  // boxes visible behind slats
  p.box(0.5, 0.4, 0.16, k.cardboard, x - 0.1, 0.2, 0.1);
  p.box(0.4, 0.3, 0.14, k.cardboard, x + 0.1, 0.55, 0.09);
  p.cyl(0.25, 0.25, 0.08, k.rubber, x + 0.35, 0.3, 0.1, Math.PI / 2, 0, 0, 16);
}

// =============================================================================================
// Ceiling builders (world frame)
// =============================================================================================

/** Surface fluorescent batten fixture with diffuser; `on=false` draws a dead tube. */
export function fluorescentBatten(p: Placer, k: KitMats, x: number, z: number, y: number, len: number, alongX: boolean, on: boolean): void {
  const ry = alongX ? 0 : Math.PI / 2;
  p.box(len, 0.05, 0.16, k.plasticWhite, x, y - 0.025, z, 0, ry);
  p.box(len - 0.06, 0.035, 0.1, on ? k.lampCool : k.lampDead, x, y - 0.06, z, 0, ry);
  p.box(0.04, 0.06, 0.17, k.plasticGrey, x + (alongX ? len / 2 - 0.02 : 0), y - 0.03, z + (alongX ? 0 : len / 2 - 0.02), 0, ry);
}

/** Square LED ceiling panel. */
export function ledPanel(p: Placer, k: KitMats, x: number, z: number, y: number, s: number, mat?: THREE.Material): void {
  p.box(s + 0.04, 0.03, s + 0.04, k.plasticWhite, x, y - 0.015, z);
  p.box(s, 0.012, s, mat ?? k.lampWarm, x, y - 0.034, z);
}

/** Smoke detector with blinking-red LED. */
export function smokeDetector(p: Placer, k: KitMats, x: number, z: number, y: number): void {
  p.cyl(0.07, 0.075, 0.035, k.plasticWhite, x, y - 0.018, z, 0, 0, 0, 14);
  p.cyl(0.01, 0.01, 0.01, k.ledRed, x + 0.03, y - 0.04, z);
}

/** Caged bare bulb on a short cord. */
export function cagedBulb(p: Placer, k: KitMats, x: number, z: number, y: number, drop = 0.3, on = true): void {
  p.cyl(0.004, 0.004, drop, k.rubber, x, y - drop / 2, z);
  p.cyl(0.03, 0.035, 0.05, k.darkSteel, x, y - drop - 0.02, z);
  p.part(new THREE.SphereGeometry(0.05, 10, 8), on ? k.lampWarm : k.lampDead, x, y - drop - 0.08, z);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    p.box(0.006, 0.13, 0.006, k.darkSteel, x + Math.cos(a) * 0.065, y - drop - 0.08, z + Math.sin(a) * 0.065);
  }
}

/** Hanging illuminated exit sign. */
export function exitSign(p: Placer, k: KitMats, x: number, z: number, y: number, yaw: number, mat: THREE.Material): void {
  p.box(0.01, 0.15, 0.01, k.steel, x - 0.12, y - 0.075, z, 0, yaw);
  p.box(0.01, 0.15, 0.01, k.steel, x + 0.12, y - 0.075, z, 0, yaw);
  p.box(0.4, 0.16, 0.05, k.plasticWhite, x, y - 0.23, z, 0, yaw);
  p.part(quad(0.36, 0.13), mat, x + Math.sin(yaw) * 0.026, y - 0.23, z + Math.cos(yaw) * 0.026, 0, yaw, 0);
  p.part(quad(0.36, 0.13), mat, x - Math.sin(yaw) * 0.026, y - 0.23, z - Math.cos(yaw) * 0.026, 0, yaw + Math.PI, 0);
}

/** String of small coloured bulbs sagging between points. */
export function fairyLights(p: Placer, k: KitMats, pts: Array<[number, number, number]>, n: number): void {
  p.cable(pts, 0.004, k.rubber, n * 2);
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const mats = [k.ledMagenta, k.ledCyan, k.ledAmber];
  for (let i = 1; i < n; i++) {
    const v = curve.getPoint(i / n);
    p.part(new THREE.SphereGeometry(0.014, 6, 5), mats[i % 3], v.x, v.y - 0.015, v.z);
  }
}
