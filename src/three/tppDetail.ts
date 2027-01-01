import * as THREE from 'three';
import { hasCustomGlbSlot, instantiateCustomGlb } from './customGlbRegistry';
import { METRO_SHAFT, PLAZA, placeCityModel, STORE } from './cityModels';
import { getPavementSet } from './kit/kitTextures';
import { surfaceMaterial } from './kit/streetKit';
import type { TileMapDef } from '../game/types';
import type { TextureBank } from './textures';

/**
 * Detail that only exists for the third-person (TPP) chase camera.
 *
 * Rooms were authored as isometric dioramas: the walls facing the ISO camera (south and west) are
 * cut down to a low curb and nothing exists above the walls or beyond the street. From behind
 * Fagatka's back that reads as a black void, so in TPP we close the rooms (full-height inner wall
 * faces, door jambs, a ceiling) and give the street a facade across the road and along it.
 *
 * Everything here is returned in `tppOnly`; the viewport shows it only in TPP mode, so the ISO view
 * stays exactly as before. Faces are single-sided and point into the room, so even when the TPP
 * camera is raised above the walls they cull away instead of blocking the view.
 */
export interface TppDetailResult {
  tppOnly: THREE.Object3D[];
}

const WALL_H = 2.55;
const CEILING_Y = 2.6;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Facade texture: dark concrete with a grid of windows, some lit (also used as the emissive map). */
function makeFacadeTexture(
  seed: number,
  floors: number,
  bays: number,
  palette: number[]
): { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture } | null {
  if (typeof document === 'undefined') return null;
  const rnd = mulberry32(seed);
  const cell = 32;
  const w = bays * cell;
  const h = floors * cell;
  const base = document.createElement('canvas');
  base.width = w;
  base.height = h;
  const glow = document.createElement('canvas');
  glow.width = w;
  glow.height = h;
  const b = base.getContext('2d');
  const g = glow.getContext('2d');
  if (!b || !g) return null;

  b.fillStyle = '#141a24';
  b.fillRect(0, 0, w, h);
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  // Concrete slab lines and grime streaks
  for (let f = 0; f <= floors; f++) {
    b.fillStyle = '#0c1018';
    b.fillRect(0, f * cell - 2, w, 3);
  }
  for (let i = 0; i < bays * 2; i++) {
    b.fillStyle = `rgba(0,0,0,${0.15 + rnd() * 0.2})`;
    b.fillRect(rnd() * w, 0, 2 + rnd() * 3, h);
  }
  for (let f = 0; f < floors; f++) {
    for (let x = 0; x < bays; x++) {
      const wx = x * cell + 7;
      const wy = f * cell + 9;
      const ww = cell - 14;
      const wh = cell - 16;
      b.fillStyle = '#07090e';
      b.fillRect(wx - 1, wy - 1, ww + 2, wh + 2);
      const lit = rnd() < 0.42;
      if (lit) {
        const hex = palette[Math.floor(rnd() * palette.length)];
        const col = `#${hex.toString(16).padStart(6, '0')}`;
        const dim = 0.35 + rnd() * 0.65;
        g.globalAlpha = dim;
        g.fillStyle = col;
        g.fillRect(wx, wy, ww, wh);
        // Blind / curtain silhouette
        if (rnd() < 0.5) {
          g.fillStyle = '#000';
          g.globalAlpha = 0.55;
          g.fillRect(wx, wy, ww, Math.floor(wh * (0.2 + rnd() * 0.5)));
        }
        g.globalAlpha = 1;
        b.fillStyle = col;
        b.globalAlpha = 0.5;
        b.fillRect(wx, wy, ww, wh);
        b.globalAlpha = 1;
      } else {
        b.fillStyle = '#0f1520';
        b.fillRect(wx, wy, ww, wh);
      }
      // Window sill
      b.fillStyle = '#222b38';
      b.fillRect(wx - 2, wy + wh + 1, ww + 4, 2);
    }
  }
  const map = new THREE.CanvasTexture(base);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  const emissive = new THREE.CanvasTexture(glow);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.magFilter = THREE.NearestFilter;
  return { map, emissive };
}

// ---------------------------------------------------------------------------
// Interiors: capsule, corridor, basement, shed, server room
// ---------------------------------------------------------------------------

export function addInteriorTppEnclosure(
  root: THREE.Group,
  map: TileMapDef,
  tex: TextureBank,
  isCutawayWall: (x: number, y: number) => boolean,
  accentHex: number
): TppDetailResult {
  const group = new THREE.Group();
  group.name = 'tpp_enclosure';

  const wallTex = tex.industrialWall.clone();
  wallTex.wrapS = THREE.RepeatWrapping;
  wallTex.wrapT = THREE.RepeatWrapping;
  wallTex.repeat.set(1, 1);
  wallTex.needsUpdate = true;

  const wallMat = new THREE.MeshToonMaterial({
    map: wallTex,
    color: map.id === 'shed' ? 0x6b5f56 : 0xc4cdd9,
    gradientMap: tex.toonGradient,
  });
  const skirtingMat = new THREE.MeshToonMaterial({ color: 0x10151d, gradientMap: tex.toonGradient });
  const trayMat = new THREE.MeshToonMaterial({ color: 0x1b222d, gradientMap: tex.toonGradient });
  const stripMat = new THREE.MeshBasicMaterial({ color: accentHex, toneMapped: false });
  const voidMat = new THREE.MeshBasicMaterial({ color: 0x05070b });

  const isFloor = (x: number, y: number) =>
    y >= 0 && y < map.rows && x >= 0 && x < map.cols && map.grid[y][x] !== 1;

  /** Adds one inward-facing wall face on the edge between floor tile (x,y) and neighbour (dx,dy). */
  const addFace = (x: number, y: number, dx: number, dy: number, opening: boolean) => {
    const face = new THREE.Group();
    // Plane default normal is +Z. Rotate so the normal points back into tile (x,y).
    const cx = x + 0.5 + dx * 0.5;
    const cz = y + 0.5 + dy * 0.5;
    face.position.set(cx, 0, cz);
    face.rotation.y = Math.atan2(-dx, -dy);

    if (opening) {
      // Door opening at the edge of the map: dark corridor beyond + header above the door
      const dark = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.2), voidMat);
      dark.position.y = 1.1;
      face.add(dark);
      const header = new THREE.Mesh(new THREE.PlaneGeometry(1, WALL_H - 2.2), wallMat);
      header.position.y = 2.2 + (WALL_H - 2.2) / 2;
      face.add(header);
      const exitSign = new THREE.Mesh(
        new THREE.PlaneGeometry(0.34, 0.12),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, toneMapped: false })
      );
      exitSign.position.set(0, 2.36, 0.01);
      face.add(exitSign);
    } else {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, WALL_H), wallMat);
      wall.position.y = WALL_H / 2;
      wall.receiveShadow = true;
      face.add(wall);
      const skirting = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.14), skirtingMat);
      skirting.position.set(0, 0.07, 0.012);
      face.add(skirting);
      // Cable tray + thin accent LED strip just under the ceiling
      const tray = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.1), trayMat);
      tray.position.set(0, 2.28, 0.012);
      face.add(tray);
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.025), stripMat);
      strip.position.set(0, 2.2, 0.014);
      face.add(strip);
    }
    group.add(face);
  };

  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < map.cols; x++) {
      if (!isFloor(x, y)) continue;
      for (const [dx, dy] of [
        [0, 1],
        [-1, 0],
        [0, -1],
        [1, 0],
      ] as const) {
        const nx = x + dx;
        const ny = y + dy;
        const outOfMap = nx < 0 || ny < 0 || nx >= map.cols || ny >= map.rows;
        if (outOfMap) {
          addFace(x, y, dx, dy, true);
        } else if (map.grid[ny][nx] === 1 && isCutawayWall(nx, ny)) {
          addFace(x, y, dx, dy, false);
        }
      }
    }
  }

  // Ceiling: one-sided and facing down, so it disappears when the camera rises above it.
  const ceilTex = tex.concreteFloor.clone();
  ceilTex.wrapS = THREE.RepeatWrapping;
  ceilTex.wrapT = THREE.RepeatWrapping;
  ceilTex.repeat.set(map.cols / 2, map.rows / 2);
  ceilTex.needsUpdate = true;
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(map.cols, map.rows),
    new THREE.MeshToonMaterial({ map: ceilTex, color: 0x3a4350, gradientMap: tex.toonGradient })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(map.cols / 2, CEILING_Y, map.rows / 2);
  group.add(ceiling);

  // Ceiling beams across the short axis, facing down
  const beamMat = new THREE.MeshToonMaterial({
    color: 0x151b24,
    gradientMap: tex.toonGradient,
    side: THREE.DoubleSide,
  });
  const alongX = map.cols >= map.rows;
  const span = alongX ? map.cols : map.rows;
  for (let i = 2; i < span - 1; i += 3) {
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(alongX ? 0.18 : map.cols, 0.12, alongX ? map.rows : 0.18),
      beamMat
    );
    beam.position.set(alongX ? i : map.cols / 2, CEILING_Y - 0.06, alongX ? map.rows / 2 : i);
    group.add(beam);
  }

  root.add(group);
  return { tppOnly: [group] };
}

// ---------------------------------------------------------------------------
// Street in front of CyberBlok 4
// ---------------------------------------------------------------------------

interface FacadeSpec {
  x0: number;
  x1: number;
  h: number;
  /** z of the facade plane */
  z: number;
  /** +1 facade faces +z (north side of the road), -1 faces -z (south side) */
  facing: 1 | -1;
  shop?: { label: string; hex: number };
}

const SHOP_PALETTE = [0xa855f7, 0x06b6d4, 0xf59e0b, 0xe879f9, 0x22d3ee, 0xf43f5e];
const WINDOW_PALETTE = [0xfef3c7, 0xfde68a, 0x7dd3fc, 0xc4b5fd, 0xfda4af];

function makeSignTexture(label: string, hex: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const col = `#${hex.toString(16).padStart(6, '0')}`;
  ctx.fillStyle = '#05070c';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = col;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.fillStyle = col;
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildFacadeBlock(spec: FacadeSpec, seed: number, tex: TextureBank): THREE.Group {
  const g = new THREE.Group();
  const w = spec.x1 - spec.x0;
  const depth = 4;
  const floors = Math.max(2, Math.round((spec.h - 2.6) / 1.5));
  const bays = Math.max(2, Math.round(w / 1.1));
  const facadeTex = makeFacadeTexture(seed, floors, bays, WINDOW_PALETTE);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f141d, roughness: 0.9, metalness: 0.15 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, spec.h, depth), bodyMat);
  body.position.set(spec.x0 + w / 2, spec.h / 2, spec.z - (spec.facing * depth) / 2);
  g.add(body);

  // Upper floors facade with emissive windows
  if (facadeTex) {
    const upperH = spec.h - 2.6;
    const facade = new THREE.Mesh(
      new THREE.PlaneGeometry(w, upperH),
      new THREE.MeshStandardMaterial({
        map: facadeTex.map,
        emissive: 0xffffff,
        emissiveMap: facadeTex.emissive,
        emissiveIntensity: 1.6,
        roughness: 0.85,
        metalness: 0.1,
      })
    );
    facade.position.set(spec.x0 + w / 2, 2.6 + upperH / 2, spec.z + spec.facing * 0.02);
    facade.rotation.y = spec.facing === 1 ? 0 : Math.PI;
    g.add(facade);
  }

  // Ground floor: shopfront or shutter, awning slab and a neon sign
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x181e29, roughness: 0.8, metalness: 0.3 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.6), groundMat);
  ground.position.set(spec.x0 + w / 2, 1.3, spec.z + spec.facing * 0.02);
  ground.rotation.y = spec.facing === 1 ? 0 : Math.PI;
  g.add(ground);

  if (spec.shop) {
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 0.9, 1.5),
      new THREE.MeshBasicMaterial({ color: spec.shop.hex, transparent: true, opacity: 0.32, toneMapped: false })
    );
    glass.position.set(spec.x0 + w / 2, 1.0, spec.z + spec.facing * 0.04);
    glass.rotation.y = ground.rotation.y;
    g.add(glass);

    const signTex = makeSignTexture(spec.shop.label, spec.shop.hex);
    if (signTex) {
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(w - 0.6, 3.2), 0.6, 0.12),
        [
          new THREE.MeshBasicMaterial({ color: 0x05070c }),
          new THREE.MeshBasicMaterial({ color: 0x05070c }),
          new THREE.MeshBasicMaterial({ color: 0x05070c }),
          new THREE.MeshBasicMaterial({ color: 0x05070c }),
          new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }),
          new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }),
        ]
      );
      sign.position.set(spec.x0 + w / 2, 2.25, spec.z + spec.facing * 0.12);
      g.add(sign);
    }

    const light = new THREE.PointLight(spec.shop.hex, 0.9, 4.5, 2);
    light.position.set(spec.x0 + w / 2, 1.4, spec.z + spec.facing * 0.8);
    g.add(light);
  } else {
    const shutter = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 0.9, 1.9),
      new THREE.MeshStandardMaterial({
        map: tex.metalGrate,
        color: 0x4b5563,
        roughness: 0.6,
        metalness: 0.7,
      })
    );
    shutter.position.set(spec.x0 + w / 2, 0.95, spec.z + spec.facing * 0.04);
    shutter.rotation.y = ground.rotation.y;
    g.add(shutter);
  }

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.1, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.6, metalness: 0.55 })
  );
  awning.position.set(spec.x0 + w / 2, 2.62, spec.z + spec.facing * 0.35);
  g.add(awning);

  // Rooftop neon trim
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.9, 0.08, 0.08),
    new THREE.MeshBasicMaterial({ color: SHOP_PALETTE[seed % SHOP_PALETTE.length], toneMapped: false })
  );
  trim.position.set(spec.x0 + w / 2, spec.h - 0.25, spec.z + spec.facing * 0.06);
  g.add(trim);

  return g;
}

/**
 * Street lamp on the far sidewalk: the lamp itself is the bundled asset model (streetlamp.glb,
 * arm along +X); only its light is added here. Nothing is drawn until the asset has loaded.
 */
function placeAssetStreetLamp(group: THREE.Group, tex: TextureBank, x: number, z: number, yaw: number): void {
  const inst = instantiateCustomGlb('streetlamp', tex, 3.4);
  if (!inst) return;
  inst.root.position.set(x, 0.1, z);
  inst.root.rotation.y = yaw;
  group.add(inst.root);
  // light under the lamp head (head sits ~0.45 m along the arm, ~0.9 of the height)
  const hx = x + Math.cos(yaw) * 0.45;
  const hz = z - Math.sin(yaw) * 0.45;
  const light = new THREE.PointLight(0x9fd8ff, 1.1, 6, 2);
  light.position.set(hx, 2.85, hz);
  group.add(light);
}

export function addStreetTppBackdrop(
  root: THREE.Group,
  map: TileMapDef,
  tex: TextureBank,
  isSoftwareGl: boolean
): TppDetailResult {
  const group = new THREE.Group();
  group.name = 'tpp_street_backdrop';

  const southZ = map.rows + 3.6; // facade across the road
  const shops: Array<FacadeSpec['shop']> = [
    { label: 'KEBAB 24/7', hex: 0xf59e0b },
    undefined,
    { label: 'LOMBARD', hex: 0x06b6d4 },
    { label: 'VAPE·CBD', hex: 0xa855f7 },
    undefined,
    { label: 'SERWIS GSM', hex: 0x22d3ee },
    { label: 'ŻABKA-X', hex: 0x22c55e },
    undefined,
  ];

  // South side of the road: continuous row of 4-7 storey blocks with shops at street level
  // (the corner shop and the metro take a stretch of it)
  const store = placeCityModel('store_247', tex, STORE);
  const metro = hasCustomGlbSlot('metro_entrance');
  const open = store && metro ? PLAZA : null;
  let x = -6;
  let i = 0;
  while (x < map.cols + 6) {
    const w = 3.2 + ((i * 37) % 17) / 10;
    const h = 5.6 + ((i * 53) % 31) / 10;
    let x1 = Math.min(x + w, map.cols + 6);
    if (open && x < open[1] && x1 > open[0]) x1 = open[0];
    const shop = shops[i % shops.length];
    if (x1 <= x && shop) {
      // The shop window is gone, its light on the pavement stays
      const light = new THREE.PointLight(shop.hex, 0.9, 4.5, 2);
      light.position.set(x + w / 2, 1.4, southZ - 0.8);
      group.add(light);
    }
    if (x1 > x) {
      group.add(
        buildFacadeBlock({ x0: x, x1, h, z: southZ, facing: -1, shop }, 101 + i * 7, tex)
      );
    }
    x += w + 0.15;
    i++;
  }

  // North side continues past CyberBlok 4 in both directions along the road
  const northSpecs: FacadeSpec[] = [
    { x0: -5.5, x1: -0.05, h: 7.4, z: 2.0, facing: 1, shop: { label: 'PACZKI', hex: 0xf43f5e } },
    { x0: map.cols + 0.05, x1: map.cols + 3.6, h: 8.2, z: 2.0, facing: 1 },
    { x0: map.cols + 3.75, x1: map.cols + 7.5, h: 6.4, z: 2.0, facing: 1, shop: { label: 'BAR MLECZNY', hex: 0xe879f9 } },
  ];
  northSpecs.forEach((s, k) => group.add(buildFacadeBlock(s, 211 + k * 11, tex)));

  // Far sidewalk, curb and a row of street lamps on the far side of the road
  const pave = (x0: number, x1: number, z0: number, z1: number) => {
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(x1 - x0, 0.1, z1 - z0),
      surfaceMaterial(getPavementSet(), x1 - x0, z1 - z0, { color: 0x8a8a8a })
    );
    slab.userData.keepStandardPBR = true;
    slab.position.set((x0 + x1) / 2, 0.05, (z0 + z1) / 2);
    slab.receiveShadow = !isSoftwareGl;
    group.add(slab);
  };
  pave(-7, map.cols + 7, southZ - 2.2, southZ);
  if (open) {
    pave(open[0], METRO_SHAFT.x0, southZ, METRO_SHAFT.z1);
    pave(METRO_SHAFT.x0, METRO_SHAFT.x1, southZ, METRO_SHAFT.z0);
    pave(METRO_SHAFT.x1, open[1], southZ, METRO_SHAFT.z1);
    group.add(store!);
  }
  const signs = placeCityModel('signs_far', tex, { x: 0, y: 0, z: southZ - 0.01, yaw: Math.PI, scale: 1 });
  if (signs && open) group.add(signs);
  for (let lx = -3; lx <= map.cols + 4; lx += 6) {
    placeAssetStreetLamp(group, tex, lx, southZ - 1.9, Math.PI / 2);
  }

  root.add(group);
  return { tppOnly: [group] };
}

/** Additive volumetric light cones read as huge milky wedges at eye level; dim them in TPP. */
export function collectLightBeamMaterials(
  root: THREE.Object3D
): Array<{ material: THREE.MeshBasicMaterial; baseOpacity: number }> {
  const out: Array<{ material: THREE.MeshBasicMaterial; baseOpacity: number }> = [];
  const seen = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (!(obj.geometry instanceof THREE.ConeGeometry)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (
        m instanceof THREE.MeshBasicMaterial &&
        m.transparent &&
        m.blending === THREE.AdditiveBlending &&
        !seen.has(m)
      ) {
        seen.add(m);
        out.push({ material: m, baseOpacity: m.opacity });
      }
    }
  });
  return out;
}
