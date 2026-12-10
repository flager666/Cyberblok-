import * as THREE from 'three';
import type { TileMapDef } from '../../game/types';
import { GeometryBatcher, quad } from './batcher';
import {
  WALL_HEIGHT,
  getAoGradient,
  getCeilingSet,
  getFloorSet,
  getRadialFalloff,
  getWallSet,
  type FloorStyle,
  type PbrSet,
  type WallStyle,
} from './kitTextures';

/** One wall face bordering a floor tile, in the "edge frame": x along the wall, y up, z into the room. */
export interface WallEdge {
  /** floor tile */
  x: number;
  y: number;
  /** direction from the floor tile to the wall tile */
  dx: number;
  dy: number;
  /** world centre of the face at floor level */
  cx: number;
  cz: number;
  yaw: number;
  /** only visible with the TPP camera (ISO cutaway side) */
  tpp: boolean;
  /** opening to the outside of the map (no wall tile) */
  opening: boolean;
}

export interface ShellContext {
  map: TileMapDef;
  edges: WallEdge[];
  ceilingHeight: number;
  /** batches merged into one mesh per material, visible in both camera modes */
  both: GeometryBatcher;
  /** batches only shown with the TPP chase camera */
  tpp: GeometryBatcher;
  /** transparent overlays (AO, decals, pools) for both modes / TPP only */
  overBoth: GeometryBatcher;
  overTpp: GeometryBatcher;
  isFloor: (x: number, y: number) => boolean;
  edgeMatrix: (e: WallEdge, lx: number, ly: number, lz: number, extraYaw?: number) => THREE.Matrix4;
  findEdges: (x: number, y: number) => WallEdge[];
}

const tmpObj = new THREE.Object3D();

export function edgeMatrix(e: WallEdge, lx: number, ly: number, lz: number, extraYaw = 0): THREE.Matrix4 {
  const c = Math.cos(e.yaw);
  const s = Math.sin(e.yaw);
  // local x → (cos, 0, -sin), local z → (sin, 0, cos)
  tmpObj.position.set(e.cx + lx * c + lz * s, ly, e.cz - lx * s + lz * c);
  tmpObj.rotation.set(0, e.yaw + extraYaw, 0);
  tmpObj.scale.set(1, 1, 1);
  tmpObj.updateMatrix();
  return tmpObj.matrix.clone();
}

function pbrMaterial(set: PbrSet, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: set.map,
    normalMap: set.normalMap,
    roughnessMap: set.roughnessMap,
    roughness: 1,
    metalness: 0.05,
    ...opts,
  });
}

function withRepeat(t: THREE.Texture, rx: number, ry: number): THREE.Texture {
  const c = t.clone();
  c.repeat.set(rx, ry);
  c.wrapS = THREE.RepeatWrapping;
  c.wrapT = THREE.RepeatWrapping;
  // the clone shares the image source, so the GPU upload is shared too
  return c;
}

/** Floor material for a whole-room plane of `cols × rows` metres. */
export function createKitFloorMaterial(style: FloorStyle, cols: number, rows: number): THREE.MeshStandardMaterial {
  const set = getFloorSet(style);
  const rx = cols / set.meters[0];
  const ry = rows / set.meters[1];
  const mat = new THREE.MeshStandardMaterial({
    map: withRepeat(set.map, rx, ry),
    normalMap: withRepeat(set.normalMap, rx, ry),
    roughnessMap: withRepeat(set.roughnessMap, rx, ry),
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 1,
    metalness: 0.02,
    color:
      style === 'terrazzo'
        ? 0xa8a296
        : style === 'vinyl'
          ? 0xa0a0a0
          : style === 'basementConcrete'
            ? 0x8a8a8a
            : style === 'serverTile'
              ? 0x6a6a6a
              : 0xb0b0b0,
    envMapIntensity: style === 'terrazzo' || style === 'vinyl' ? 0.22 : 0.12,
  });
  return mat;
}

/** Flat world-UV quad (x0..x1, z0..z1) at height y; `down` makes it face the floor. */
function worldPlane(x0: number, z0: number, x1: number, z1: number, y: number, down: boolean, meters: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const p = [x0, y, z0, x1, y, z0, x0, y, z1, x1, y, z1];
  const n = down ? [0, -1, 0] : [0, 1, 0];
  const uv: number[] = [];
  for (let i = 0; i < 4; i++) uv.push(p[i * 3] / meters, -p[i * 3 + 2] / meters);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([...n, ...n, ...n, ...n], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(down ? [0, 1, 2, 2, 1, 3] : [0, 2, 1, 2, 3, 1]);
  return g;
}

/** Quad whose AO texture v runs along local x (dark at the `darkSide` end). */
function aoQuadHorizontal(w: number, h: number, darkSide: -1 | 1): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h);
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const atDark = Math.sign(pos.getX(i)) === darkSide;
    uv.setXY(i, 0.5, atDark ? 0.0 : 1.0);
  }
  return g;
}

export interface ShellOptions {
  map: TileMapDef;
  wallStyle: WallStyle;
  /** in-map wall tile that is only drawn low in ISO (south / west cutaway) */
  isCutawayWall: (x: number, y: number) => boolean;
  /** wall tiles that must not get a skin (server rack pillars) */
  skipWall?: (x: number, y: number) => boolean;
  ceilingHeight?: number;
  /** extra wall tint (multiplies the albedo) */
  wallTint?: number;
  trimHex?: number;
  /** colour of the dark void behind door openings (the location's fog colour) */
  voidHex?: number;
}

export interface ShellResult {
  ctx: ShellContext;
  /** call after the location detail has been added */
  finish: (root: THREE.Object3D) => { tppOnly: THREE.Object3D[] };
}

export function buildInteriorShell(opts: ShellOptions): ShellResult {
  const { map } = opts;
  const H = opts.ceilingHeight ?? 2.6;
  const both = new GeometryBatcher();
  const tpp = new GeometryBatcher();
  const overBoth = new GeometryBatcher();
  const overTpp = new GeometryBatcher();

  const isFloor = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < map.cols && y < map.rows && map.grid[y][x] !== 1;
  const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < map.cols && y < map.rows;

  const wallSet = getWallSet(opts.wallStyle);
  const wallMat = pbrMaterial(wallSet, {
    color: opts.wallTint ?? 0xa8a8a8,
    normalScale: new THREE.Vector2(1, 1),
    metalness: opts.wallStyle === 'server' || opts.wallStyle === 'shed' ? 0.55 : 0.02,
    envMapIntensity: 0.18,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: opts.trimHex ?? 0x1b2026,
    roughness: 0.55,
    metalness: 0.3,
    envMapIntensity: 0.25,
  });
  const aoMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    map: getAoGradient(),
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const ceilingSet = getCeilingSet();
  const ceilingMat = new THREE.MeshStandardMaterial({
    map: withRepeat(ceilingSet.map, 1, 1),
    normalMap: withRepeat(ceilingSet.normalMap, 1, 1),
    color: opts.wallStyle === 'basement' ? 0x6d675e : opts.wallStyle === 'den' ? 0x5c5862 : opts.wallStyle === 'server' ? 0x3b4350 : opts.wallStyle === 'shed' ? 0x4a3a2c : 0x8d8f8b,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.15,
  });

  // ---- edges ---------------------------------------------------------------------------
  const edges: WallEdge[] = [];
  const dirs: Array<[number, number]> = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ];
  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < map.cols; x++) {
      if (!isFloor(x, y)) continue;
      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        if (isFloor(nx, ny)) continue;
        if (inMap(nx, ny) && opts.skipWall?.(nx, ny)) continue;
        const opening = !inMap(nx, ny);
        edges.push({
          x,
          y,
          dx,
          dy,
          cx: x + 0.5 + dx * 0.5,
          cz: y + 0.5 + dy * 0.5,
          yaw: Math.atan2(-dx, -dy),
          tpp: opening || opts.isCutawayWall(nx, ny),
          opening,
        });
      }
    }
  }
  const findEdges = (x: number, y: number) => edges.filter((e) => e.x === x && e.y === y);

  const ctx: ShellContext = {
    map,
    edges,
    ceilingHeight: H,
    both,
    tpp,
    overBoth,
    overTpp,
    isFloor,
    edgeMatrix,
    findEdges,
  };

  // ---- wall skins, trims, AO ------------------------------------------------------------
  const SKIN_OFF = 0.006;
  for (const e of edges) {
    if (e.opening) continue;
    const solid = e.tpp ? tpp : both;
    const over = e.tpp ? overTpp : overBoth;
    const slice = Math.abs((e.x * 7 + e.y * 13 + e.dx * 3 + e.dy * 5) % 4);
    const u0 = slice / 4;
    solid.addMatrix(quad(1, WALL_HEIGHT, u0, 0, u0 + 0.25, 1), wallMat, edgeMatrix(e, 0, WALL_HEIGHT / 2, SKIN_OFF));
    // header strip between wall top and ceiling (TPP sees it)
    if (H > WALL_HEIGHT) {
      tpp.addMatrix(new THREE.BoxGeometry(1, H - WALL_HEIGHT + 0.02, 0.05), trimMat, edgeMatrix(e, 0, (H + WALL_HEIGHT) / 2, 0.02));
    }
    // skirting board
    solid.addMatrix(new THREE.BoxGeometry(1.0, 0.1, 0.022), trimMat, edgeMatrix(e, 0, 0.05, SKIN_OFF + 0.011));
    // cornice
    solid.addMatrix(new THREE.BoxGeometry(1.0, 0.06, 0.045), trimMat, edgeMatrix(e, 0, WALL_HEIGHT - 0.04, SKIN_OFF + 0.022));

    // AO: wall foot, floor strip, corners
    over.addMatrix(quad(1, 0.42, 0, 0, 1, 1), aoMat, edgeMatrix(e, 0, 0.21, SKIN_OFF + 0.003));
    const floorAo = quad(1, 0.5, 0, 1, 1, 0);
    floorAo.rotateX(-Math.PI / 2);
    floorAo.translate(0, 0.006, 0.25 + SKIN_OFF);
    overBoth.addMatrix(floorAo, aoMat, edgeMatrix(e, 0, 0, 0));
    // ceiling AO (TPP)
    const ceilAo = quad(1, 0.4, 0, 1, 1, 0);
    ceilAo.rotateX(Math.PI / 2);
    ceilAo.rotateY(Math.PI);
    ceilAo.translate(0, H - 0.006, 0.2);
    overTpp.addMatrix(ceilAo, aoMat, edgeMatrix(e, 0, 0, 0));
    const topAo = quad(1, 0.3, 0, 1, 1, 0);
    overTpp.addMatrix(topAo, aoMat, edgeMatrix(e, 0, WALL_HEIGHT - 0.22, SKIN_OFF + 0.003));

    // concave corners → vertical AO at the wall ends
    const c = Math.round(Math.cos(e.yaw));
    const s = Math.round(-Math.sin(e.yaw));
    for (const side of [-1, 1] as const) {
      const tx = e.x + c * side;
      const ty = e.y + s * side;
      if (!isFloor(tx, ty)) {
        over.addMatrix(aoQuadHorizontal(0.32, WALL_HEIGHT, side), aoMat, edgeMatrix(e, side * (0.5 - 0.16), WALL_HEIGHT / 2, SKIN_OFF + 0.004));
      }
    }
  }

  // ---- ceiling (TPP) --------------------------------------------------------------------
  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < map.cols; x++) {
      if (!isFloor(x, y)) continue;
      tpp.addMatrix(worldPlane(x, y, x + 1, y + 1, H, true, ceilingSet.meters[0]), ceilingMat, new THREE.Matrix4());
    }
  }

  // ---- openings (TPP): dark void + header so the room does not end in nothing ------------
  const voidMat = new THREE.MeshBasicMaterial({ color: opts.voidHex ?? 0x020305 });
  for (const e of edges) {
    if (!e.opening) continue;
    tpp.addMatrix(quad(1.2, H + 0.2), voidMat, edgeMatrix(e, 0, (H + 0.2) / 2, -0.45));
    tpp.addMatrix(new THREE.BoxGeometry(1.0, H - 2.15, 0.12), trimMat, edgeMatrix(e, 0, 2.15 + (H - 2.15) / 2, -0.02));
    for (const side of [-1, 1]) {
      tpp.addMatrix(new THREE.BoxGeometry(0.06, H, 0.5), trimMat, edgeMatrix(e, side * 0.53, H / 2, -0.25));
    }
  }

  const finish = (root: THREE.Object3D) => {
    const tppGroup = new THREE.Group();
    tppGroup.name = 'kit_tpp';
    const bothGroup = new THREE.Group();
    bothGroup.name = 'kit_both';
    both.flush(bothGroup, { receiveShadow: true });
    tpp.flush(tppGroup, { receiveShadow: false });
    overBoth.flush(bothGroup, { renderOrder: 2 });
    overTpp.flush(tppGroup, { renderOrder: 2 });
    root.add(bothGroup);
    root.add(tppGroup);
    return { tppOnly: [tppGroup] };
  };

  return { ctx, finish };
}

/**
 * Additive floor (and optional wall) light pools under every point light that hangs above
 * 1.1 m, so lamps visibly light the surfaces below them. Returns the pool meshes.
 */
export function addLightPools(
  root: THREE.Object3D,
  batch: GeometryBatcher,
  extra: Array<{ x: number; z: number; r: number; color: number; k: number }> = []
): void {
  const mat = getPoolMaterial();
  const lights: THREE.PointLight[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if ((o as THREE.PointLight).isPointLight) lights.push(o as THREE.PointLight);
  });
  const p = new THREE.Vector3();
  const cands: Array<{ x: number; z: number; r: number; color: number; k: number }> = [];
  for (const l of lights) {
    l.getWorldPosition(p);
    if (p.y < 1.1 || l.intensity <= 0) continue;
    const reach = l.distance > 0 ? l.distance : 4;
    if (reach < 2.2) continue;
    const r = THREE.MathUtils.clamp(reach * 0.3 * (p.y / 2.2), 0.7, 2.2);
    const k = THREE.MathUtils.clamp(l.intensity * 0.012, 0.02, 0.06);
    cands.push({ x: p.x, z: p.z, r, color: l.color.getHex(), k });
  }
  // the strongest few only, so clustered accent lights do not wash the floor out
  cands.sort((a, b) => b.k * b.r - a.k * a.r);
  for (const c of cands.slice(0, 6)) addPool(batch, mat, c.x, c.z, c.r, c.color, c.k);
  for (const e of extra) addPool(batch, mat, e.x, e.z, e.r, e.color, e.k);
}

let poolMatCache: THREE.MeshBasicMaterial | null = null;
function getPoolMaterial(): THREE.MeshBasicMaterial {
  // a fresh material per world (worlds dispose their materials)
  poolMatCache = new THREE.MeshBasicMaterial({
    map: getRadialFalloff(),
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    toneMapped: true,
  });
  return poolMatCache;
}

export function addPool(
  batch: GeometryBatcher,
  mat: THREE.Material,
  x: number,
  z: number,
  r: number,
  color: number,
  k: number,
  y = 0.008
): void {
  const g = new THREE.PlaneGeometry(r * 2, r * 2);
  g.rotateX(-Math.PI / 2);
  const c = new THREE.Color(color).multiplyScalar(k);
  const n = g.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
  batch.add(g, mat, { x, y, z });
}

export { getPoolMaterial };
