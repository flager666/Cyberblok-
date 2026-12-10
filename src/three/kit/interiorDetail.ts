import * as THREE from 'three';
import type { ActNumber, StoryFlags, TileMapDef } from '../../game/types';
import { instantiateCustomGlb, type GlbTargetSlot } from '../customGlbRegistry';
import type { TextureBank } from '../textures';
import type { GeometryBatcher } from './batcher';
import {
  addLightPools,
  addPool,
  buildInteriorShell,
  edgeMatrix,
  getPoolMaterial,
  type ShellContext,
  type WallEdge,
} from './interiorShell';
import { DECAL, type FloorStyle, type WallStyle } from './kitTextures';
import { NEON, WARM_BULB, getLocationLook, type LocationLook } from './palette';
import {
  Placer,
  cagedBulb,
  coatHooks,
  conduitRun,
  createKitMaterials,
  doormat,
  exitSign,
  fairyLights,
  fluorescentBatten,
  hydrantCabinet,
  intercom,
  ledPanel,
  ledWindow,
  mailboxBank,
  mirror,
  noticeBoard,
  radiator,
  shoeRack,
  signMaterial,
  smokeDetector,
  storageCage,
  switchPlate,
  wallShelf,
  worldFrame,
  type KitMats,
} from './props';

export interface InteriorStyle {
  wall: WallStyle;
  floor: FloorStyle;
  ceilingHeight: number;
  trimHex: number;
}

export function getInteriorStyle(mapId: string): InteriorStyle | null {
  switch (mapId) {
    case 'capsule':
      return { wall: 'capsule', floor: 'vinyl', ceilingHeight: 2.6, trimHex: 0x1c2a30 };
    case 'corridor':
      return { wall: 'corridor', floor: 'terrazzo', ceilingHeight: 2.6, trimHex: 0x2a2219 };
    case 'basement':
      return { wall: 'basement', floor: 'basementConcrete', ceilingHeight: 2.6, trimHex: 0x241a14 };
    case 'server_room':
      return { wall: 'server', floor: 'serverTile', ceilingHeight: 2.65, trimHex: 0x0e1217 };
    case 'shed':
      return { wall: 'shed', floor: 'shedPlanks', ceilingHeight: 2.7, trimHex: 0x2a1c12 };
    case 'danek_den':
      return { wall: 'den', floor: 'basementConcrete', ceilingHeight: 2.5, trimHex: 0x2a1530 };
    default:
      return null;
  }
}

interface Env {
  ctx: ShellContext;
  k: KitMats;
  act: ActNumber;
  flags: StoryFlags;
  /** TPP-only fake light pools (ceiling fixtures without a real light) */
  tppPools: Array<{ x: number; z: number; r: number; color: number; k: number }>;
  tex: TextureBank;
  /** shared location look (tube / accent colours) */
  look: LocationLook;
  /** instances of the bundled asset models (public/models) placed by the dressing */
  assets: Array<{ obj: THREE.Object3D; tpp: boolean }>;
}

interface WallHit {
  p: Placer;
  o: Placer;
  x: number;
  m: THREE.Matrix4;
  tpp: boolean;
}

/** Finds the wall face on side (dx, dy) whose line is `face`, at world coordinate `along`. */
function wallAt(ctx: ShellContext, dx: number, dy: number, face: number, along: number): { e: WallEdge; lx: number } | null {
  const tile = Math.floor(along);
  const e = ctx.edges.find(
    (c) =>
      !c.opening &&
      c.dx === dx &&
      c.dy === dy &&
      (dy !== 0 ? c.cz === face && c.x === tile : c.cx === face && c.y === tile)
  );
  if (!e) return null;
  const wx = dy !== 0 ? along : face;
  const wz = dy !== 0 ? face : along;
  const lx = (wx - e.cx) * Math.cos(e.yaw) - (wz - e.cz) * Math.sin(e.yaw);
  return { e, lx };
}

/** Placer on a wall plus the right solid/overlay batches for that wall's visibility. */
function onWall(env: Env, dx: number, dy: number, face: number, along: number): WallHit | null {
  const hit = wallAt(env.ctx, dx, dy, face, along);
  if (!hit) return null;
  const m = edgeMatrix(hit.e, 0, 0, 0);
  const solid = hit.e.tpp ? env.ctx.tpp : env.ctx.both;
  const over = hit.e.tpp ? env.ctx.overTpp : env.ctx.overBoth;
  return { p: new Placer(solid, m), o: new Placer(over, m), x: hit.lx, m, tpp: hit.e.tpp };
}

/**
 * Sets an instance of a bundled asset model (public/models, the game's "3d" asset folder) into a
 * wall. The kit never re-models objects that exist as assets: if the model is not loaded yet
 * nothing is drawn (the world is rebuilt when the asset registry changes).
 * `depth` squashes the model's depth so deep frame blocks sit flush; `front` is how far the
 * front face stands out of the wall. Returns the placed half-width (0 when not available).
 */
function wallAsset(
  env: Env,
  w: WallHit,
  slot: GlbTargetSlot,
  x: number,
  opts: { height: number; depth: number; front: number }
): number {
  const inst = instantiateCustomGlb(slot, env.tex, opts.height);
  if (!inst) return 0;
  const size = new THREE.Box3().setFromObject(inst.root).getSize(new THREE.Vector3());
  const sz = size.z > 0.001 ? opts.depth / size.z : 1;
  const local = new THREE.Matrix4().compose(
    new THREE.Vector3(x, 0, opts.front - opts.depth / 2),
    new THREE.Quaternion(),
    new THREE.Vector3(1, 1, sz)
  );
  new THREE.Matrix4().multiplyMatrices(w.m, local).decompose(inst.root.position, inst.root.quaternion, inst.root.scale);
  inst.root.userData.kitAsset = slot;
  env.assets.push({ obj: inst.root, tpp: w.tpp });
  return size.x / 2;
}

/** Iron flat door from the asset pack, plus the bits a Polish block adds around it. */
function assetApartmentDoor(env: Env, w: WallHit, x: number, number: string, side: 1 | -1, numberMat?: THREE.Material): number {
  const { k } = env;
  const half = wallAsset(env, w, 'door', x, { height: 2.1, depth: 0.5, front: 0.24 }) || 0.5;
  const bx = x + side * (half + 0.17);
  // doorbell + number plate on the wall beside the frame
  w.p.box(0.06, 0.08, 0.02, k.plasticBeige, bx, 1.35, 0.01);
  w.p.cyl(0.014, 0.014, 0.012, k.plasticBlack, bx, 1.35, 0.024, Math.PI / 2);
  if (numberMat && number) {
    w.p.box(0.18, 0.1, 0.012, k.brass, bx, 1.62, 0.006);
    w.p.plane(0.16, 0.08, numberMat, bx, 1.62, 0.0135);
  }
  return half;
}

function ceil(env: Env): Placer {
  return new Placer(env.ctx.tpp, worldFrame(0, 0, 0));
}
function floorBoth(env: Env): Placer {
  return new Placer(env.ctx.both, worldFrame(0, 0, 0));
}
function floorDecals(env: Env): Placer {
  return new Placer(env.ctx.overBoth, worldFrame(0, 0, 0));
}

// =============================================================================================
// CAPSULE — Fagatka's sleeping pod (9 × 7, floor x 1..7, y 1..5, exit at 4,6)
// =============================================================================================
function dressCapsule(env: Env): void {
  const { k } = env;
  const H = env.ctx.ceilingHeight;

  // West wall (TPP): fake LED window with skyline, coat hooks near the corner
  const win = onWall(env, -1, 0, 1, 3.3);
  if (win) {
    ledWindow(win.p, k, win.x, 1.62, 1.45, 0.82);
    wallShelf(win.p, k, win.x, 1.08, 1.3, [k.plasticWhite, k.ledCyan, k.redPaint, k.plasticWhite, k.bluePaint]);
  }
  const westDecal = onWall(env, -1, 0, 1, 5.4);
  if (westDecal) {
    westDecal.o.decal(DECAL.mold, 0.7, 0.6, k.decal, westDecal.x - 0.1, 2.25, 0.012);
    westDecal.o.decal(DECAL.stickers, 0.5, 0.5, k.decal, westDecal.x + 0.2, 1.2, 0.012, 0.1);
  }

  // South wall (TPP): domofon + switch by the door, hooks, shoe rack, mirror, poster
  const nearDoorL = onWall(env, 0, 1, 6, 3.4);
  if (nearDoorL) {
    intercom(nearDoorL.p, k, nearDoorL.x, 1.42);
    switchPlate(nearDoorL.p, k, nearDoorL.x, 1.08);
    switchPlate(nearDoorL.p, k, nearDoorL.x, 0.3, true);
  }
  const hooks = onWall(env, 0, 1, 6, 2.35);
  if (hooks) coatHooks(hooks.p, k, hooks.x);
  const poster = onWall(env, 0, 1, 6, 1.45);
  if (poster) poster.o.decal(DECAL.propaganda, 0.48, 0.6, k.decal, poster.x, 1.55, 0.012, 0.03);
  const shoes = onWall(env, 0, 1, 6, 5.3);
  if (shoes) shoeRack(shoes.p, k, shoes.x);
  const mir = onWall(env, 0, 1, 6, 6.6);
  if (mir) {
    mirror(mir.p, k, mir.x, 1.45, 0.45, 0.75);
    mir.o.decal(DECAL.stickers, 0.3, 0.3, k.decal, mir.x - 0.38, 1.75, 0.012, -0.2);
  }
  const southGrime = onWall(env, 0, 1, 6, 4.6);
  if (southGrime) southGrime.o.decal(DECAL.footprints, 0.6, 0.6, k.decal, southGrime.x, 0.25, 0.012);

  // Ceiling (TPP): warm LED panel, smoke detector, vent grille, cable bundle, fairy lights
  const c = ceil(env);
  ledPanel(c, k, 4.5, 3.4, H, 0.6, k.lampTeal);
  env.tppPools.push({ x: 4.5, z: 3.4, r: 2.1, color: env.look.tubes[0], k: 0.095 });
  smokeDetector(c, k, 3.0, 4.4, H);
  c.box(0.5, 0.02, 0.3, k.galvanized, 6.4, H - 0.01, 4.6);
  for (let i = 0; i < 6; i++) c.box(0.46, 0.01, 0.015, k.darkSteel, 6.4, H - 0.022, 4.48 + i * 0.048);
  c.cable([[1.45, 2.42, 1.06], [1.6, H - 0.03, 1.4], [2.8, H - 0.12, 2.3], [3.9, H - 0.04, 3.1], [4.2, H - 0.03, 3.4]], 0.014, k.rubber);
  c.cable([[1.35, 2.4, 1.06], [1.5, H - 0.04, 1.5], [2.4, H - 0.18, 2.8], [3.4, H - 0.08, 4.0], [3.0, H - 0.02, 4.4]], 0.009, k.ledMagenta, 20);
  fairyLights(c, k, [[7.9, 2.42, 1.2], [7.9, 2.28, 2.4], [7.9, 2.4, 3.4], [7.9, 2.26, 4.6], [7.9, 2.42, 5.8]], 26);
  env.tppPools.push({ x: 7.5, z: 3.5, r: 1.3, color: NEON.magenta, k: 0.033 });

  // Floor clutter (both views): cans, pizza box, floor cable, socks
  const f = floorBoth(env);
  f.cyl(0.033, 0.033, 0.12, k.ledCyan, 2.95, 0.06, 2.0);
  f.cyl(0.033, 0.033, 0.12, k.redPaint, 3.08, 0.033, 2.15, Math.PI / 2, 0.6);
  f.cyl(0.033, 0.033, 0.12, k.greenPaint, 1.55, 0.06, 2.3);
  f.box(0.4, 0.04, 0.4, k.cardboard, 5.8, 0.02, 4.95, 0, 0.35);
  f.box(0.4, 0.04, 0.4, k.cardboard, 5.82, 0.06, 4.92, 0, 0.22);
  f.cable([[2.2, 0.012, 1.25], [1.8, 0.012, 1.55], [1.3, 0.012, 1.7], [1.06, 0.05, 1.8], [1.03, 0.3, 1.85]], 0.012, k.rubber, 16);
  f.cable([[2.6, 0.012, 1.3], [3.4, 0.012, 1.55], [4.0, 0.012, 1.4], [4.5, 0.012, 1.25]], 0.008, k.plasticWhite, 12);
  f.box(0.22, 0.03, 0.1, k.fabricDark, 3.7, 0.015, 4.9, 0, 0.8);
  const d = floorDecals(env);
  d.floorDecal(DECAL.grime, 1.0, 1.0, k.decal, 2.7, 1.9, 0.4);
  d.floorDecal(DECAL.footprints, 0.8, 1.2, k.decal, 4.5, 5.3, 0.1);
}

// =============================================================================================
// CORRIDOR — level -2 hallway (14 × 7, floor rows 2..4, recesses at 2,1 / 12,1 / 11,5)
// =============================================================================================
function dressCorridor(env: Env): void {
  const { k } = env;
  const H = env.ctx.ceilingHeight;
  const hydrantLabel = signMaterial('HYDRANT', '#ffffff', '#9b1c1c', 0, 256, 64, 'bold 40px sans-serif');
  const num = (n: string) => signMaterial(n, '#d4b25a', '#1a1a1a', 0, 128, 64, 'bold 40px serif');

  // South wall (TPP) — the side the ISO camera cuts away
  const hyd = onWall(env, 0, 1, 5, 1.75);
  if (hyd) hydrantCabinet(hyd.p, k, hyd.x, hydrantLabel);
  const tag = onWall(env, 0, 1, 5, 2.3);
  if (tag) tag.o.decal(DECAL.tagA, 0.55, 0.45, k.decal, tag.x, 0.75, 0.012, -0.05);
  const d4e = onWall(env, 0, 1, 5, 3.55);
  if (d4e) {
    const half = assetApartmentDoor(env, d4e, d4e.x, '4E', 1, num('4E'));
    doormat(d4e.p, k, d4e.x, k.mat);
    switchPlate(d4e.p, k, d4e.x - half - 0.14, 1.1);
  }
  const mb = onWall(env, 0, 1, 5, 5.25);
  if (mb) {
    mailboxBank(mb.p, k, mb.x, 1.3, 5, 3);
    mb.o.decal(DECAL.stickers, 0.4, 0.4, k.decal, mb.x + 0.55, 0.6, 0.012, 0.2);
  }
  const d4f = onWall(env, 0, 1, 5, 7.0);
  if (d4f) {
    const half = assetApartmentDoor(env, d4f, d4f.x, '4F', -1, num('4F'));
    doormat(d4f.p, k, d4f.x, k.matGrey);
    switchPlate(d4f.p, k, d4f.x + half + 0.14, 1.1);
  }
  const nb = onWall(env, 0, 1, 5, 8.75);
  if (nb) noticeBoard(nb.p, k, nb.x, 1.5);
  const nbo = onWall(env, 0, 1, 5, 8.75);
  if (nbo) nbo.o.decal(DECAL.noSmoking, 0.25, 0.34, k.decal, nbo.x - 0.75, 1.55, 0.012);
  const rad = onWall(env, 0, 1, 5, 9.95);
  if (rad) radiator(rad.p, k, rad.x, 10);
  const southConduitA = onWall(env, 0, 1, 5, 6.0);
  if (southConduitA) conduitRun(southConduitA.p, k, southConduitA.x - 4.9, southConduitA.x + 4.9, 2.3);

  // West end wall (TPP): chained evacuation door + exit sign
  const ev = onWall(env, -1, 0, 1, 3.5);
  if (ev) {
    const half = wallAsset(env, ev, 'door', ev.x, { height: 2.1, depth: 0.5, front: 0.24 }) || 0.5;
    // chained shut: chain + padlock across the asset door's front
    ev.p.cable([[ev.x - 0.42, 1.08, 0.12], [ev.x - 0.1, 0.94, 0.16], [ev.x + 0.2, 0.97, 0.16], [ev.x + 0.46, 1.12, 0.12]], 0.012, k.steel, 12);
    ev.p.box(0.07, 0.09, 0.04, k.brass, ev.x + 0.05, 0.92, 0.17);
    const exitMat = signMaterial('WYJŚCIE EWAK.', '#ffffff', '#15803d', 1.4, 512, 128, 'bold 60px sans-serif');
    ev.p.box(0.62, 0.2, 0.05, k.plasticWhite, ev.x, 2.36, 0.03);
    ev.p.plane(0.58, 0.16, exitMat, ev.x, 2.36, 0.056);
    ev.o.decal(DECAL.hazard, 0.3, 0.3, k.decal, ev.x + half + 0.25, 1.5, 0.012);
  }

  // North wall (both views): doormats, switches and the 4A arrow near Fagatka's recess
  const f = floorBoth(env);
  for (const [dx, m] of [
    [4.2, k.mat],
    [7.95, k.matGrey],
    [10.92, k.mat],
  ] as Array<[number, THREE.Material]>) {
    const w = onWall(env, 0, -1, 2, dx);
    if (w) doormat(w.p, k, w.x, m);
  }
  const arrow = onWall(env, 0, -1, 2, 1.45);
  if (arrow) arrow.o.decal(DECAL.arrow4A, 0.5, 0.5, k.decal, arrow.x, 1.55, 0.012);

  // Ceiling (TPP): fluorescent battens along the hall (one dead), sprinkler main, detectors, exit sign
  const c = ceil(env);
  const battens = [2.5, 5.5, 8.5, 11.5];
  for (const bx of battens) {
    const on = bx !== 8.5;
    fluorescentBatten(c, k, bx, 3.5, H, 1.25, true, on);
    if (on) env.tppPools.push({ x: bx, z: 3.5, r: 1.7, color: NEON.coldWhite, k: 0.088 });
  }
  c.pipeX(1.0, 13.0, H - 0.12, 2.3, 0.03, k.redPaint);
  for (let x = 2; x < 13; x += 2.2) {
    c.box(0.03, 0.12, 0.03, k.steel, x, H - 0.06, 2.3);
    c.cyl(0.012, 0.03, 0.05, k.brass, x + 0.4, H - 0.17, 2.3);
  }
  smokeDetector(c, k, 4.0, 3.0, H);
  smokeDetector(c, k, 10.0, 3.0, H);
  const exitMat2 = signMaterial('WYJŚCIE →', '#ffffff', '#15803d', 1.6, 512, 160, 'bold 72px sans-serif');
  exitSign(c, k, 11.5, 4.45, H, -Math.PI / 2, exitMat2);
  c.pipeX(1.0, 13.0, H - 0.05, 4.6, 0.014, k.plasticGrey, 6);

  // Floor: cigarette butts by the smoking neighbour, puddle under the dead lamp, wear
  for (let i = 0; i < 7; i++) {
    f.cyl(0.005, 0.005, 0.035, i % 3 ? k.plasticWhite : k.ledAmber, 6.3 + (i % 4) * 0.12, 0.006, 2.75 + Math.floor(i / 4) * 0.13, Math.PI / 2, i);
  }
  const d = floorDecals(env);
  d.floorDecal(DECAL.footprints, 1.0, 1.6, k.decal, 3.2, 3.4, 1.4);
  d.floorDecal(DECAL.grime, 1.4, 1.4, k.decal, 8.5, 3.6, 0.3);
  d.floorDecal(DECAL.crack, 0.9, 0.9, k.decal, 5.6, 4.3, 0.8);
}

// =============================================================================================
// BASEMENT — fibre node & tenant storage (11 × 8)
// =============================================================================================
function dressBasement(env: Env): void {
  const { k } = env;
  const H = env.ctx.ceilingHeight;
  const c = ceil(env);
  const pipeGreen = new THREE.MeshStandardMaterial({ color: 0x2f5a3f, roughness: 0.5, metalness: 0.5 });
  // pipe bundle along the ceiling
  c.pipeX(1.0, 10.0, H - 0.17, 1.75, 0.1, k.insulation, 14);
  c.pipeX(1.0, 10.0, H - 0.1, 2.08, 0.045, pipeGreen);
  c.pipeX(1.0, 10.0, H - 0.08, 2.24, 0.028, k.yellowPaint);
  c.pipeX(1.0, 10.0, H - 0.2, 4.9, 0.06, k.rust);
  for (let x = 1.6; x < 10; x += 1.3) {
    c.box(0.04, 0.3, 0.04, k.darkSteel, x, H - 0.15, 1.75);
    c.box(0.04, 0.04, 0.7, k.darkSteel, x, H - 0.29, 2.0);
    c.box(0.04, 0.22, 0.04, k.darkSteel, x, H - 0.11, 4.9);
    c.cyl(0.07, 0.07, 0.03, k.redPaint, x + 0.5, H - 0.2, 4.9, Math.PI / 2, 0, 0, 12); // valve wheel
  }
  for (const [bx, bz, on] of [
    [3.0, 3.3, true],
    [6.3, 3.6, true],
    [8.6, 4.6, false],
  ] as Array<[number, number, boolean]>) {
    cagedBulb(c, k, bx, bz, H, 0.32, on);
    if (on) env.tppPools.push({ x: bx, z: bz, r: 1.6, color: WARM_BULB, k: 0.110 });
  }
  smokeDetector(c, k, 5.0, 2.8, H);

  // South wall (TPP): tenant storage lockers
  const label = (n: string) => signMaterial(n, '#111', '#d8d1bd', 0, 256, 128, 'bold 56px sans-serif');
  for (const [x, w, n] of [
    [4.4, 1.7, 'KOM. 14'],
    [6.2, 1.7, 'KOM. 15'],
    [8.0, 1.7, 'KOM. 16'],
  ] as Array<[number, number, string]>) {
    const s = onWall(env, 0, 1, 6, x);
    if (s) storageCage(s.p, k, s.x, w, label(n));
  }
  // West wall (TPP): main switchboard and water meter
  const sw = onWall(env, -1, 0, 1, 3.4);
  if (sw) {
    sw.p.box(0.9, 1.2, 0.25, k.paintedSteel, sw.x, 1.35, 0.125);
    sw.p.box(0.86, 1.16, 0.01, k.galvanized, sw.x, 1.35, 0.255);
    for (let i = 0; i < 6; i++) sw.p.box(0.1, 0.06, 0.02, k.plasticBlack, sw.x - 0.3 + i * 0.12, 1.6, 0.265);
    sw.p.box(0.06, 0.06, 0.02, k.ledRed, sw.x + 0.3, 1.82, 0.265);
    sw.o.decal(DECAL.hazard, 0.25, 0.25, k.decal, sw.x, 1.15, 0.262);
    sw.p.cyl(0.03, 0.03, 0.75, k.plasticGrey, sw.x - 0.3, 2.3, 0.08);
    sw.p.cyl(0.03, 0.03, 0.75, k.plasticGrey, sw.x + 0.3, 2.3, 0.08);
  }
  const wm = onWall(env, -1, 0, 1, 1.6);
  if (wm) {
    wm.p.cyl(0.03, 0.03, 2.5, k.copper, wm.x, 1.25, 0.08);
    wm.p.cyl(0.07, 0.07, 0.08, k.bluePaint, wm.x, 1.0, 0.13, Math.PI / 2, 0, 0, 14);
    wm.p.cyl(0.05, 0.05, 0.02, k.redPaint, wm.x, 1.35, 0.13, Math.PI / 2, 0, 0, 12);
  }
  const rust = onWall(env, 0, -1, 1, 6.8);
  if (rust) rust.o.decal(DECAL.rustDrip, 0.8, 1.0, k.decal, rust.x, 2.0, 0.012);
  const mold = onWall(env, 0, 1, 6, 2.6);
  if (mold) mold.o.decal(DECAL.mold, 0.9, 0.9, k.decal, mold.x + 0.4, 2.1, 0.012);

  const d = floorDecals(env);
  d.floorDecal(DECAL.oil, 1.1, 0.9, k.decal, 6.8, 4.2, 0.5);
  d.floorDecal(DECAL.waterStain, 1.0, 1.0, k.decal, 3.5, 4.6, 1.1);
}

// =============================================================================================
// SERVER ROOM (14 × 10)
// =============================================================================================
function dressServerRoom(env: Env): void {
  const { k } = env;
  const H = env.ctx.ceilingHeight;
  const c = ceil(env);
  const cableBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6, metalness: 0.05 });
  const cableYellow = new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.6, metalness: 0.05 });
  // cable ladders across the room
  for (const z of [2.5, 6.5]) {
    c.box(12, 0.03, 0.04, k.galvanized, 7, H - 0.3, z - 0.22);
    c.box(12, 0.03, 0.04, k.galvanized, 7, H - 0.3, z + 0.22);
    for (let x = 1.2; x < 13; x += 0.3) c.box(0.03, 0.02, 0.44, k.galvanized, x, H - 0.31, z);
    for (let i = 0; i < 5; i++) c.pipeX(1.1, 12.9, H - 0.26, z - 0.15 + i * 0.075, 0.022, i % 2 ? cableBlue : cableYellow, 6);
    for (let x = 1.5; x < 13; x += 2) c.box(0.02, 0.28, 0.02, k.steel, x, H - 0.15, z);
  }
  for (let x = 2.5; x < 13; x += 3) {
    fluorescentBatten(c, k, x, 4.5, H, 1.2, true, true);
    env.tppPools.push({ x, z: 4.5, r: 1.6, color: 0xcfe8ff, k: 0.066 });
  }
  smokeDetector(c, k, 4, 4.5, H);
  smokeDetector(c, k, 10, 4.5, H);
  // South wall (TPP): precision AC units + gas suppression cylinders
  const ac = onWall(env, 0, 1, 9, 4.0);
  if (ac) {
    for (const off of [-0.7, 0.7]) {
      ac.p.box(1.2, 1.95, 0.75, k.paintedSteel, ac.x + off, 0.975, 0.38);
      ac.p.box(1.22, 0.08, 0.77, k.darkSteel, ac.x + off, 1.99, 0.38);
      ac.p.box(1.1, 0.5, 0.01, k.darkSteel, ac.x + off, 1.55, 0.76);
      for (let i = 0; i < 8; i++) ac.p.box(1.06, 0.015, 0.012, k.galvanized, ac.x + off, 0.35 + i * 0.07, 0.765);
      ac.p.box(0.18, 0.1, 0.01, k.ledGreen, ac.x + off + 0.35, 1.75, 0.762);
    }
  }
  const gas = onWall(env, 0, 1, 9, 9.5);
  if (gas) {
    for (let i = 0; i < 4; i++) {
      gas.p.cyl(0.16, 0.16, 1.4, k.redPaint, gas.x - 0.55 + i * 0.36, 0.7, 0.2, 0, 0, 0, 16);
      gas.p.part(new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), k.redPaint, gas.x - 0.55 + i * 0.36, 1.4, 0.2);
      gas.p.cyl(0.03, 0.03, 0.12, k.steel, gas.x - 0.55 + i * 0.36, 1.6, 0.2);
    }
    gas.p.pipeX(gas.x - 0.7, gas.x + 0.7, 1.75, 0.2, 0.02, k.steel);
    const sign = signMaterial('GASZENIE\nGAZEM', '#ffffff', '#b91c1c', 0, 256, 128, 'bold 34px sans-serif');
    gas.p.plane(0.5, 0.25, sign, gas.x, 2.05, 0.012);
  }
  const westPanel = onWall(env, -1, 0, 1, 2.5);
  if (westPanel) {
    westPanel.p.box(0.6, 2.4, 0.2, k.galvanized, westPanel.x, 1.2, 0.1);
    for (let i = 0; i < 6; i++) westPanel.p.cyl(0.02, 0.02, 2.4, i % 2 ? cableBlue : cableYellow, westPanel.x - 0.2 + i * 0.08, 1.2, 0.22, 0, 0, 0, 6);
  }
}

// =============================================================================================
// SHED (8 × 7)
// =============================================================================================
function dressShed(env: Env): void {
  const { k } = env;
  const H = env.ctx.ceilingHeight;
  const c = ceil(env);
  // rafters + purlins
  for (let x = 1.2; x < 7; x += 0.9) c.box(0.08, 0.16, 5.2, k.darkWood, x, H - 0.08, 3.5);
  for (const z of [1.6, 3.5, 5.4]) c.box(6.0, 0.08, 0.08, k.darkWood, 4.0, H - 0.2, z);
  cagedBulb(c, k, 5.8, 4.6, H, 0.45, true);
  env.tppPools.push({ x: 4.0, z: 2.2, r: 2.0, color: NEON.coldWhite, k: 0.1 });
  env.tppPools.push({ x: 5.8, z: 4.6, r: 1.1, color: WARM_BULB, k: 0.07 });
  // South wall (TPP): pegboard with tools, tyre stack
  const peg = onWall(env, 0, 1, 6, 3.6);
  if (peg) {
    peg.p.box(1.6, 0.9, 0.02, k.plywood, peg.x, 1.5, 0.02);
    // tool silhouettes
    peg.p.box(0.04, 0.32, 0.02, k.steel, peg.x - 0.6, 1.55, 0.04, 0, 0, 0.1);
    peg.p.box(0.12, 0.05, 0.03, k.redPaint, peg.x - 0.62, 1.73, 0.045);
    peg.p.box(0.03, 0.3, 0.02, k.wood, peg.x - 0.35, 1.5, 0.04);
    peg.p.box(0.14, 0.05, 0.04, k.darkSteel, peg.x - 0.35, 1.66, 0.045);
    peg.p.box(0.42, 0.12, 0.01, k.steel, peg.x, 1.62, 0.04);
    peg.p.box(0.12, 0.05, 0.03, k.wood, peg.x + 0.22, 1.62, 0.045);
    peg.p.part(new THREE.TorusGeometry(0.12, 0.02, 6, 16), k.yellowPaint, peg.x + 0.55, 1.5, 0.05);
    for (let i = 0; i < 5; i++) peg.p.box(0.02, 0.18, 0.02, i % 2 ? k.redPaint : k.bluePaint, peg.x - 0.1 + i * 0.07, 1.2, 0.04);
  }
  const tyres = onWall(env, 0, 1, 6, 5.6);
  if (tyres) {
    for (let i = 0; i < 4; i++) tyres.p.part(new THREE.TorusGeometry(0.26, 0.1, 8, 18), k.rubber, tyres.x + (i % 2) * 0.03, 0.1 + i * 0.2, 0.4, Math.PI / 2);
  }
  // West wall (TPP): shelf with paint cans
  const sh = onWall(env, -1, 0, 1, 1.7);
  if (sh) {
    for (const y of [0.5, 1.0, 1.5]) sh.p.box(0.9, 0.03, 0.35, k.plywood, sh.x, y, 0.18);
    for (let i = 0; i < 6; i++) sh.p.cyl(0.08, 0.08, 0.18, [k.bluePaint, k.redPaint, k.galvanized][i % 3], sh.x - 0.3 + (i % 3) * 0.3, 0.6 + Math.floor(i / 3) * 0.5, 0.18);
  }
  const d = floorDecals(env);
  d.floorDecal(DECAL.oil, 1.2, 1.0, k.decal, 4.6, 4.8, 0.4);
}

// =============================================================================================
// DANEK'S DEN — converted drying room next to the Basement (8 × 7, floor x 1..6, y 1..5,
// exit at 5,6). Tablica Apokalipsy (2..3,1), CRT wall (6,1), jar (1,2) and Danek (5,2) are
// interactable models (models.ts); this adds the room around them.
// =============================================================================================
let printoutMat: THREE.MeshStandardMaterial | null = null;

/** Fanfold dot-matrix printout: green bars, sprocket holes, ragged lines of "prophecy". */
export function getPrintoutMaterial(): THREE.MeshStandardMaterial {
  if (printoutMat) return printoutMat;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 192;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ece6d3';
  g.fillRect(0, 0, 128, 192);
  g.fillStyle = '#cfe3c8';
  for (let y = 0; y < 192; y += 24) g.fillRect(12, y, 104, 12);
  g.fillStyle = '#9b958a';
  for (let y = 6; y < 192; y += 12) {
    g.beginPath();
    g.arc(5, y, 2.2, 0, Math.PI * 2);
    g.arc(123, y, 2.2, 0, Math.PI * 2);
    g.fill();
  }
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  g.fillStyle = '#2b2b33';
  for (let y = 10; y < 186; y += 6) {
    let x = 16;
    const end = 30 + rnd() * 80;
    while (x < end) {
      const w = 2 + Math.floor(rnd() * 9);
      g.fillRect(x, y, w, 2);
      x += w + 2;
    }
  }
  // the one circled line every prophet has
  g.strokeStyle = '#c0262d';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(58, 98, 40, 7, -0.05, 0, Math.PI * 2);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  // dimmed albedo: bare paper under a caged bulb otherwise blooms to pure white
  printoutMat = new THREE.MeshStandardMaterial({ map: t, color: 0x9a9488, roughness: 0.95, side: THREE.DoubleSide });
  return printoutMat;
}

function dressDanekDen(env: Env): void {
  const { k } = env;
  const H = env.ctx.ceilingHeight;
  const paper = getPrintoutMaterial();
  const c = ceil(env);
  const f = floorBoth(env);
  const redCable = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
  const blueCable = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55 });

  // Drying line along the north wall, above the Tablica (TPP only). The chase camera sits behind
  // the player and the spring arm hugs side walls, so a line anywhere else hangs paper at lens
  // height and fills the frame; up here it is only ever seen from across the room.
  c.cable(
    [
      [1.05, H - 0.12, 1.22],
      [2.6, H - 0.2, 1.26],
      [4.4, H - 0.21, 1.26],
      [6.0, H - 0.18, 1.24],
      [6.95, H - 0.12, 1.22],
    ],
    0.006,
    k.plasticWhite,
    18
  );
  for (let x = 1.35, i = 0; x < 5.9; x += 0.38, i++) {
    if (i % 4 === 3) continue;
    const sag = 0.2 - Math.abs(x - 3.6) * 0.03;
    const len = 0.24 + ((i * 7) % 3) * 0.04;
    c.plane(0.2, len, paper, x, H - sag - len / 2 - 0.01, 1.27, 0, 0.18 * ((i % 2) * 2 - 1), 0.04 * ((i % 3) - 1));
    c.box(0.025, 0.04, 0.012, i % 2 ? k.redPaint : k.plasticBeige, x - 0.05, H - sag - 0.005, 1.27);
  }
  cagedBulb(c, k, 5.25, 2.6, H, 0.4, true);
  env.tppPools.push({ x: 3.6, z: 3.4, r: 2.0, color: env.look.accent, k: 0.09 });
  env.tppPools.push({ x: 5.25, z: 2.6, r: 1.1, color: WARM_BULB, k: 0.07 });

  // Mattress under Danek, a pillow, a crumpled blanket and empty energy cans
  const ticking = new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.95 });
  const blanket = new THREE.MeshStandardMaterial({ color: 0x4a1d24, roughness: 0.95 });
  const pillow = new THREE.MeshStandardMaterial({ color: 0x8c8574, roughness: 0.95 });
  f.box(1.95, 0.16, 0.95, ticking, 5.25, 0.08, 2.48);
  f.box(1.97, 0.02, 0.97, k.fabricDark, 5.25, 0.005, 2.48);
  f.box(0.5, 0.1, 0.34, pillow, 6.0, 0.2, 2.25, 0, 0.2, 0);
  f.box(0.8, 0.06, 0.6, blanket, 4.6, 0.19, 2.65, 0.05, -0.35, 0.04);
  for (const [cx, cz, lie] of [
    [4.2, 3.2, 0],
    [4.38, 3.05, 1],
    [6.55, 3.3, 1],
  ] as Array<[number, number, number]>) {
    f.cyl(0.033, 0.033, 0.12, k.ledMagenta, cx, lie ? 0.033 : 0.06, cz, lie ? Math.PI / 2 : 0, lie ? 0.8 : 0, 0, 10);
  }

  // Dot-matrix printer on a crate by the east wall, fanfold paper spilling to the floor
  f.box(0.5, 0.36, 0.42, k.cardboard, 6.62, 0.18, 2.75);
  f.box(0.46, 0.13, 0.32, k.plasticBeige, 6.62, 0.425, 2.75);
  f.box(0.36, 0.02, 0.1, k.plasticBlack, 6.62, 0.5, 2.68);
  f.box(0.04, 0.03, 0.04, k.ledGreen, 6.8, 0.47, 2.92);
  f.plane(0.26, 0.42, paper, 6.62, 0.36, 2.95, -0.35, 0, 0);
  for (let i = 0; i < 4; i++) f.plane(0.26, 0.36, paper, 6.5 - i * 0.05, 0.012 + i * 0.004, 3.2 + i * 0.3, -Math.PI / 2, 0, 0.15 * (i % 2 ? 1 : -1));

  // Red twisted pair: CRT wall -> Tablica, CRT wall -> Danek's headset
  f.cable([[6.3, 0.02, 1.25], [5.2, 0.02, 1.18], [4.2, 0.02, 1.2], [3.6, 0.35, 1.12]], 0.012, redCable, 18);
  f.cable([[6.35, 0.02, 1.35], [6.1, 0.02, 1.9], [5.7, 0.18, 2.2], [5.5, 0.75, 2.5]], 0.01, redCable, 18);
  f.cable([[6.2, 0.02, 1.4], [5.0, 0.02, 1.32], [2.2, 0.02, 1.3], [1.6, 0.25, 2.2]], 0.01, blueCable, 18);

  // West wall (TPP): an old „Frania” washing machine left over from the drying room, and printouts
  const west = onWall(env, -1, 0, 1, 3.6);
  if (west) {
    west.p.cyl(0.3, 0.3, 0.72, k.plasticBeige, west.x, 0.36, 0.34, 0, 0, 0, 18);
    west.p.cyl(0.32, 0.32, 0.04, k.paintedSteel, west.x, 0.74, 0.34, 0, 0, 0, 18);
    west.p.box(0.12, 0.08, 0.06, k.plasticBlack, west.x, 0.55, 0.66);
    west.o.decal(DECAL.rustDrip, 0.5, 0.7, k.decal, west.x + 0.4, 1.7, 0.012);
    for (let i = 0; i < 3; i++) west.p.plane(0.26, 0.36, paper, west.x - 0.55 + i * 0.32, 1.55 + (i % 2) * 0.12, 0.012, 0, 0, 0.06 * (i - 1));
  }
  // East wall (both views): a column of taped printouts, all circled in red
  const east = onWall(env, 1, 0, 7, 3.9);
  if (east) {
    for (let i = 0; i < 5; i++) {
      east.p.plane(0.26, 0.36, paper, east.x - 0.6 + (i % 3) * 0.4, 1.2 + Math.floor(i / 3) * 0.5, 0.012, 0, 0, 0.05 * ((i % 3) - 1));
    }
    east.o.decal(DECAL.mold, 0.8, 0.6, k.decal, east.x + 0.3, 2.1, 0.012);
  }
  // South wall (TPP): drying rack hooks and a hand-painted eye over the door
  const south = onWall(env, 0, 1, 6, 3.0);
  if (south) {
    coatHooks(south.p, k, south.x);
    south.o.decal(DECAL.tagB, 0.7, 0.5, k.decal, south.x + 0.6, 1.8, 0.012);
  }

  const d = floorDecals(env);
  d.floorDecal(DECAL.grime, 2.0, 1.6, k.decal, 3.2, 3.6, 0.3);
  d.floorDecal(DECAL.footprints, 1.2, 1.4, k.decal, 4.9, 4.6, 0.2);
}

/**
 * Builds the kit shell (skins, trims, AO, ceiling) plus the per-location detail for an
 * interior map. Call after the cel pass; returns the TPP-only groups.
 */
export function buildInteriorKit(
  root: THREE.Group,
  map: TileMapDef,
  act: ActNumber,
  flags: StoryFlags,
  tex: TextureBank,
  isCutawayWall: (x: number, y: number) => boolean,
  skipWall: (x: number, y: number) => boolean
): { tppOnly: THREE.Object3D[] } | null {
  const style = getInteriorStyle(map.id);
  if (!style) return null;
  const look = getLocationLook(map.id, act, flags);
  const shell = buildInteriorShell({
    map,
    voidHex: look.fogHex,
    wallStyle: style.wall,
    isCutawayWall,
    skipWall,
    ceilingHeight: style.ceilingHeight,
    trimHex: style.trimHex,
  });
  const env: Env = { ctx: shell.ctx, k: createKitMaterials(), act, flags, tppPools: [], tex, look, assets: [] };
  switch (map.id) {
    case 'capsule':
      dressCapsule(env);
      break;
    case 'corridor':
      dressCorridor(env);
      break;
    case 'basement':
      dressBasement(env);
      break;
    case 'server_room':
      dressServerRoom(env);
      break;
    case 'shed':
      dressShed(env);
      break;
    case 'danek_den':
      dressDanekDen(env);
      break;
  }
  // light pools under real lamps (both views) and under TPP-only ceiling fixtures
  addLightPools(root, shell.ctx.overBoth);
  const poolMat = getPoolMaterial();
  for (const p of env.tppPools) addPool(shell.ctx.overTpp as GeometryBatcher, poolMat, p.x, p.z, p.r, p.color, p.k);
  const result = shell.finish(root);
  for (const a of env.assets) {
    root.add(a.obj);
    if (a.tpp) result.tppOnly.push(a.obj);
  }
  return result;
}
