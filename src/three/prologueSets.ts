import * as THREE from 'three';
import type { TileMapDef } from '../game/types';
import { instantiateCustomGlb, type GlbTargetSlot } from './customGlbRegistry';
import { CITY_MODELS, placeCityModel, type CityModel } from './cityModels';
import { GeometryBatcher, quad } from './kit/batcher';
import { addPool, buildInteriorShell, createKitFloorMaterial, getPoolMaterial } from './kit/interiorShell';
import { DECAL, getBrickSet, getPavementSet, getPlinthSet, getRadialFalloff, getRugTexture, mulberry32 } from './kit/kitTextures';
import { NEON, WARM_BULB, getLocationLook } from './kit/palette';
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
  ledWindow,
  mailboxBank,
  noticeBoard,
  radiator,
  signMaterial as shinySign,
  smokeDetector,
  switchPlate,
  wallShelf,
  worldFrame,
  type KitMats,
} from './kit/props';
import { prefabTower, surfaceMaterial } from './kit/streetKit';
import type { TextureBank } from './textures';

/**
 * The three sets of the prologue: CyberBlok 4 with the street under it, the corridor on level −2 and
 * Fagatka's capsule, dressed with the same kit and the same models as the places in the game. What
 * moves has a name; Godot gets the sets by scripts/godot/rooms-page.ts and finds it by that name.
 */
export interface PrologueSet {
  group: THREE.Group;
  /** Models still to be put in, as their files come. */
  waiting: Array<() => THREE.Object3D | null>;
}

interface ModelPlace {
  slot: GlbTargetSlot;
  at: [number, number, number];
  yaw?: number;
  height?: number;
  /** Squeezed to this depth, so that a deep door frame sits flush in a wall. */
  depth?: number;
}

class Stage implements PrologueSet {
  readonly group = new THREE.Group();
  readonly waiting: PrologueSet['waiting'] = [];
  readonly k = createKitMaterials();
  readonly solid = new GeometryBatcher();
  readonly over = new GeometryBatcher();
  readonly glow = new GeometryBatcher();
  private readonly pools = getPoolMaterial();

  /** Bin bags, wet asphalt: black, and no mirror. */
  readonly black = new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.55, metalness: 0, envMapIntensity: 0.05 });

  constructor(private readonly tex: TextureBank) {
    // Seen this close, plastic and cloth would shine like metal in the studio light
    for (const m of Object.values(this.k)) if (m instanceof THREE.MeshStandardMaterial && m.metalness < 0.3) m.envMapIntensity = Math.min(m.envMapIntensity, 0.1);
  }

  /** Places parts on a wall: x along it, y up, z out of it. */
  on(x: number, y: number, z: number, yaw = 0): { p: Placer; o: Placer } {
    const m = worldFrame(x, y, z, yaw);
    return { p: new Placer(this.solid, m), o: new Placer(this.over, m) };
  }

  model({ slot, at, yaw = 0, height, depth }: ModelPlace): void {
    this.waiting.push(() => {
      const made = instantiateCustomGlb(slot, this.tex, height);
      if (!made) return null;
      if (depth) made.root.scale.z = depth / new THREE.Box3().setFromObject(made.root).getSize(new THREE.Vector3()).z;
      made.root.position.set(...at);
      made.root.rotation.y = yaw;
      return made.root;
    });
  }

  city(slot: CityModel, x: number, y: number, z: number, yaw = 0, scale = 1): void {
    this.waiting.push(() => placeCityModel(slot, this.tex, { x, y, z, yaw, scale }));
  }

  lamp(hex: number, strength: number, reach: number, at: [number, number, number], decay = 1.8, name = ''): THREE.PointLight {
    const l = new THREE.PointLight(hex, strength, reach, decay);
    l.position.set(...at);
    l.name = name;
    this.group.add(l);
    return l;
  }

  pool(x: number, z: number, r: number, hex: number, k: number, y?: number): void {
    addPool(this.glow, this.pools, x, z, r, hex, k, y);
  }

  /** A thing of its own, so that it can move, blink or be found by its name. */
  part<T extends THREE.Object3D>(o: T, name: string, x = 0, y = 0, z = 0): T {
    o.name = name;
    o.position.set(x, y, z);
    this.group.add(o);
    return o;
  }

  done(): PrologueSet {
    this.solid.flush(this.group);
    this.over.flush(this.group, { renderOrder: 2 });
    this.glow.flush(this.group, { renderOrder: 3 });
    return this;
  }
}

/** Puts in the models whose files have come since; true when something did. */
export function placeWaitingModels(set: PrologueSet): boolean {
  const before = set.waiting.length;
  for (let i = before - 1; i >= 0; i--) {
    const o = set.waiting[i]();
    if (!o) continue;
    set.waiting.splice(i, 1);
    set.group.add(o);
  }
  return set.waiting.length < before;
}

function drawn(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const lit = (map: THREE.Texture, strength: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: strength, roughness: 0.5, metalness: 0.05, envMapIntensity: 0.3, ...extra });

/** A plate or a notice: matt, so that the sky of the set doesn't wash it out. */
function signMaterial(...of: Parameters<typeof shinySign>): THREE.MeshStandardMaterial {
  const m = shinySign(...of);
  m.envMapIntensity = 0.12;
  m.roughness = 0.85;
  return m;
}

/** A cable with a few turns of grey tape round it, at these shares of its length. */
function tapedCable(p: Placer, k: KitMats, points: Array<[number, number, number]>, r: number, mat: THREE.Material, tapes: number[], tape: THREE.Material): void {
  p.cable(points, r, mat, 32);
  const curve = new THREE.CatmullRomCurve3(points.map((v) => new THREE.Vector3(...v)));
  for (const u of tapes) {
    const piece = [-0.02, -0.008, 0.008, 0.02].map((d) => curve.getPoint(THREE.MathUtils.clamp(u + d, 0, 1)).toArray() as [number, number, number]);
    p.cable(piece, r * 1.7 + 0.004, tape, 6);
    // the loose end of the tape
    const [x, y, z] = piece[3];
    p.box(0.045, 0.05, 0.002, tape, x, y - r - 0.02, z, 0.3, u * 9, 0.2);
  }
  void k;
}

// ── The block in the rain ────────────────────────────────────────────────────────────────────────

const WINDOW_CELLS = 8;
/** Behind the windows: everybody is up already, or still. Two rows of four. */
function windowsTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 208;
  return drawn(W * 4, H * 2, (g) => {
    const r = mulberry32(630);
    const cell = (i: number, draw: () => void) => {
      g.save();
      g.translate((i % 4) * W, Math.floor(i / 4) * H);
      g.beginPath();
      g.rect(0, 0, W, H);
      g.clip();
      draw();
      // frame and mullion
      g.strokeStyle = '#3c3f40';
      g.lineWidth = 10;
      g.strokeRect(0, 0, W, H);
      g.fillStyle = '#3c3f40';
      g.fillRect(W / 2 - 4, 0, 8, H);
      g.restore();
    };
    const room = (top: string, low: string) => {
      const d = g.createLinearGradient(0, 0, 0, H);
      d.addColorStop(0, top);
      d.addColorStop(1, low);
      g.fillStyle = d;
      g.fillRect(0, 0, W, H);
    };
    const body = (x: number, s: number) => {
      g.fillStyle = '#0a0806';
      g.beginPath();
      g.arc(x, H - 118 * s, 21 * s, 0, 7);
      g.fill();
      g.beginPath();
      g.ellipse(x, H - 20 * s, 42 * s, 78 * s, 0, 0, 7);
      g.fill();
    };
    // 0: half-closed blinds and a ceiling lamp
    cell(0, () => {
      room('#ffcf8a', '#7a4a20');
      g.fillStyle = 'rgba(10,6,2,0.7)';
      for (let y = 6; y < 120; y += 13) g.fillRect(0, y, W, 7);
    });
    // 1: a television in the dark
    cell(1, () => {
      room('#12304a', '#081320');
      g.fillStyle = '#9fe4ff';
      g.fillRect(150, 110, 74, 44);
      g.fillStyle = '#0d1a24';
      g.fillRect(0, 168, W, 40);
      body(70, 0.8);
    });
    // 2: plants on the sill
    cell(2, () => {
      room('#ffe2b0', '#a06a34');
      g.strokeStyle = '#0d1a0c';
      g.lineWidth = 7;
      for (const x of [34, 60, 92, 176, 214]) {
        for (let i = 0; i < 6; i++) {
          g.beginPath();
          g.moveTo(x, H - 24);
          g.quadraticCurveTo(x + (r() - 0.5) * 40, H - 90, x + (r() - 0.5) * 90, H - 70 - r() * 80);
          g.stroke();
        }
        g.fillStyle = '#241208';
        g.fillRect(x - 15, H - 30, 30, 30);
      }
    });
    // 3: violet lamps over something that grows
    cell(3, () => {
      room('#e07bff', '#3a1054');
      g.fillStyle = '#12061c';
      for (let x = 12; x < W; x += 30) g.fillRect(x, 96 + r() * 30, 20, H);
    });
    // 4: miners, a wall of them
    cell(4, () => {
      room('#04100e', '#020807');
      for (let y = 20; y < H - 14; y += 22) {
        g.fillStyle = '#0d1f1c';
        g.fillRect(16, y, W - 32, 15);
        for (let x = 22; x < W - 24; x += 13) {
          g.fillStyle = r() < 0.7 ? '#3dffa6' : '#ffb03d';
          if (r() < 0.75) g.fillRect(x, y + 5, 6, 5);
        }
      }
    });
    // 5: a curtain, and a cat in front of it
    cell(5, () => {
      room('#ffb97a', '#8a4422');
      g.fillStyle = 'rgba(60,20,8,0.35)';
      for (let x = 4; x < W; x += 24) g.fillRect(x, 0, 11, H);
      g.fillStyle = '#080504';
      g.beginPath();
      g.ellipse(182, H - 26, 24, 34, 0, 0, 7);
      g.arc(182, H - 70, 16, 0, 7);
      g.fill();
      g.fillRect(168, H - 92, 7, 16);
      g.fillRect(189, H - 92, 7, 16);
    });
    // 6: an empty lit room, for somebody to walk through
    cell(6, () => {
      room('#ffdc9c', '#b0702e');
      g.fillStyle = '#5a3212';
      g.fillRect(20, 120, 52, 88);
      g.fillStyle = '#fff6dd';
      g.fillRect(196, 26, 26, 22);
    });
    // 7: boarded up, with a notice
    cell(7, () => {
      room('#15171a', '#0a0b0d');
      g.fillStyle = '#2b2118';
      g.fillRect(0, 50, W, 34);
      g.fillRect(0, 124, W, 34);
      g.fillStyle = '#8d8d84';
      g.fillRect(96, 66, 56, 74);
      g.fillStyle = '#9b1c1c';
      g.fillRect(104, 76, 40, 9);
    });
  });
}

/** The long sign down the front: a tube round each letter, dirt, and one that has given up. */
function neonSignTexture(): THREE.CanvasTexture {
  const W = 408;
  const H = 1024;
  return drawn(W, H, (g) => {
    g.fillStyle = '#07090f';
    g.fillRect(0, 0, W, H);
    // panels, rivets and rust
    g.strokeStyle = '#141b27';
    g.lineWidth = 3;
    for (let y = 0; y <= H; y += 128) g.strokeRect(0, y, W, 128);
    const r = mulberry32(44);
    for (let i = 0; i < 46; i++) {
      const x = r() * W;
      const y = Math.floor(r() * 8) * 128;
      const d = g.createLinearGradient(0, y, 0, y + 90);
      d.addColorStop(0, 'rgba(120,58,22,0.45)');
      d.addColorStop(1, 'rgba(120,58,22,0)');
      g.fillStyle = d;
      g.fillRect(x, y, 2 + r() * 5, 90);
    }
    const tube = (color: string, draw: () => void) => {
      g.save();
      g.shadowColor = color;
      g.shadowBlur = 26;
      g.strokeStyle = color;
      g.lineWidth = 9;
      draw();
      draw();
      g.shadowBlur = 0;
      g.strokeStyle = '#d4f2ff';
      g.lineWidth = 2.5;
      draw();
      g.restore();
    };
    tube('#38bdf8', () => g.strokeRect(24, 24, W - 48, H - 48));
    g.font = 'bold 92px "Arial Black", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    [...'CYBERBLOK'].forEach((ch, i) => {
      const y = 92 + i * 84;
      if (i === 7) {
        g.strokeStyle = '#24405a';
        g.lineWidth = 5;
        g.strokeText(ch, W / 2, y);
      } else tube('#38bdf8', () => g.strokeText(ch, W / 2, y));
    });
    g.font = 'bold 150px "Arial Black", sans-serif';
    tube('#f43f5e', () => g.strokeText('4', W / 2, 900));
  });
}

/** Streaks of light on a wet road, under what shines. */
function wetStreaks(): THREE.CanvasTexture {
  return drawn(64, 256, (g) => {
    const px = g.createImageData(64, 256);
    const r = mulberry32(9);
    const rows = Array.from({ length: 256 }, () => 0.72 + r() * 0.28);
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 64; x++) {
        const across = Math.max(0, 1 - Math.abs(x - 31.5) / 32);
        const v = 255 * across ** 1.6 * Math.sin((Math.PI * (y + 1)) / 257) ** 0.8 * rows[y];
        px.data.set([v, v, v, 255], (y * 64 + x) * 4);
      }
    }
    g.putImageData(px, 0, 0);
  });
}

/** Blocks behind blocks up to the low clouds, which the town lights from below. */
function farTown(): THREE.CanvasTexture {
  const W = 1536;
  const H = 608;
  return drawn(W, H, (g) => {
    const r = mulberry32(2026);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1a2338');
    sky.addColorStop(0.55, '#38486c');
    sky.addColorStop(1, '#6a5f92');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    for (const [color, low, more, chance, glow] of [['#2f3d5e', 210, 260, 0.16, 0.35], ['#232e49', 130, 230, 0.2, 0.55], ['#1a2236', 70, 170, 0.2, 0.8]] as Array<[string, number, number, number, number]>) {
      for (let x = -20; x < W; ) {
        const w = 36 + r() * 70;
        const top = H - low - r() * more;
        g.fillStyle = color;
        g.fillRect(x, top, w, H);
        g.fillRect(x + w * 0.3, top - 8 - r() * 26, 3, 34);
        g.globalAlpha = Math.min(1, glow + 0.2);
        for (let y = top + 9; y < H; y += 11) {
          for (let wx = x + 6; wx < x + w - 7; wx += 9) {
            if (r() > chance) continue;
            g.fillStyle = ['#ffcf8a', '#ffcf8a', '#8fdcff', '#d79bff'][Math.floor(r() * 4)];
            g.fillRect(wx, y, 4, 5);
          }
        }
        if (r() < 0.3) {
          g.fillStyle = ['#ff3d6e', '#29c8ff', '#c86bff'][Math.floor(r() * 3)];
          g.fillRect(x + w * 0.35, top + 14, 9, 44 + r() * 50);
        }
        g.globalAlpha = 1;
        x += w + r() * 14;
      }
    }
  });
}

function drone(k: KitMats, beam: boolean): THREE.Group {
  // The drones over the Street, closer up
  const g = new THREE.Group();
  const batch = new GeometryBatcher();
  const p = new Placer(batch, worldFrame(0, 0, 0));
  p.box(0.62, 0.18, 0.42, k.darkSteel, 0, 0, 0);
  p.box(0.3, 0.09, 0.5, k.paintedSteel, 0, 0.12, 0);
  p.box(0.5, 0.26, 0.36, k.cardboard, 0, -0.24, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      p.box(0.34, 0.03, 0.05, k.paintedSteel, sx * 0.42, 0.06, sz * 0.24, 0, sx * sz * -0.4, 0);
      p.cyl(0.03, 0.03, 0.09, k.darkSteel, sx * 0.56, 0.1, sz * 0.3);
      p.cyl(0.24, 0.24, 0.008, k.glassDark, sx * 0.56, 0.15, sz * 0.3, 0, 0, 0, 16);
    }
    p.part(new THREE.SphereGeometry(0.045, 8, 8), k.ledRed, sx * 0.36, -0.06, 0.2);
  }
  p.part(new THREE.SphereGeometry(0.05, 8, 8), k.lampCool, 0, -0.05, 0.24);
  batch.flush(g);
  if (beam) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.9, 4.2, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.026, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    cone.position.set(0, -2.2, 0.6);
    cone.rotation.x = -0.3;
    g.add(cone);
  }
  return g;
}

/** Where a tower of three-metre panels has its windows: on the front, in this floor and column. */
const FRONT = 0.75;
const TOWER = { x0: -6, x1: 6, y0: 3.1, floors: 7 };

export function buildExteriorSet(tex: TextureBank): PrologueSet {
  const s = new Stage(tex);
  const { k, group } = s;
  group.add(new THREE.HemisphereLight(0x4a5f8c, 0x10141d, 0.95));
  const moon = new THREE.DirectionalLight(0x7fb2ff, 1.05);
  moon.position.set(-10, 20, 14);
  group.add(moon);

  const p = new Placer(s.solid, worldFrame(0, 0, 0));
  const plane = (w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    group.add(m);
  };

  // Road, kerb, pavement
  const road = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshStandardMaterial({ color: 0x10141b, roughness: 0.72, metalness: 0, envMapIntensity: 0.03 }));
  road.rotation.x = -Math.PI / 2;
  group.add(road);
  const slabs = new THREE.Mesh(new THREE.BoxGeometry(44, 0.1, 3), surfaceMaterial(getPavementSet(), 44, 3, { color: 0x7c828c, roughness: 0.75, envMapIntensity: 0.5 }));
  slabs.position.set(0, 0.05, FRONT + 1.5);
  group.add(slabs);
  for (let x = -20; x < 20; x++) p.box(0.98, 0.15, 0.16, k.concrete, x + 0.5, 0.075, FRONT + 3.05);
  for (let x = -18; x < 18; x += 2.4) p.box(1.3, 0.006, 0.11, k.plasticGrey, x, 0.004, 8.2);
  for (const x of [-3.4, 3.1]) {
    p.box(0.6, 0.012, 0.34, k.darkSteel, x, 0.008, FRONT + 3.4);
    for (let i = 0; i < 6; i++) p.box(0.54, 0.014, 0.018, k.plasticBlack, x, 0.012, FRONT + 3.27 + i * 0.05);
  }
  // Water standing in the road: the lamps lie in it as streaks
  const water = new THREE.MeshStandardMaterial({ color: 0x04070c, roughness: 0.16, metalness: 0, envMapIntensity: 0.008 });
  for (const [x, z, a, b] of [[-2.7, 6.3, 1.7, 0.6], [1.9, 5.2, 2.1, 0.5], [-5.4, 5, 1.2, 0.5], [5.6, 6.6, 1.5, 0.7]]) {
    const g = new THREE.CircleGeometry(1, 28);
    g.rotateX(-Math.PI / 2);
    s.solid.add(g, water, { x, y: 0.006, z }, {}, { x: a, y: 1, z: b });
  }
  const streak = new THREE.MeshBasicMaterial({ map: wetStreaks(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const [x, z, w, l, hex, a] of [
    [0, 6.1, 2.2, 5.6, 0x38bdf8, 0.85], [-3.1, 6.3, 0.9, 5, 0xffcf8a, 0.7], [4.4, 6.2, 1, 5, 0xffcf8a, 0.65],
    [-4.7, 5.8, 1.1, 4, 0x22d3ee, 0.75], [2.4, 6, 0.9, 4.6, 0xf43f5e, 0.7], [7.6, 6, 2.6, 5, 0x5eead4, 0.55], [-7.6, 6, 1.6, 4.6, 0xe24bff, 0.6],
  ]) {
    const g = new THREE.PlaneGeometry(w, l);
    g.rotateX(-Math.PI / 2);
    const c = new THREE.Color(hex).multiplyScalar(a);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: 4 }, () => c.toArray()).flat(), 3));
    s.glow.add(g, streak, { x, y: 0.014, z });
  }

  // The rest of the town, far off in the rain
  const town = new THREE.MeshBasicMaterial({ map: farTown(), fog: false });
  plane(64, 30, town, 0, 14, -19);
  plane(44, 30, town, 41, 13.2, 0, -1.15);

  // CyberBlok 4: a plinth of tiles, seven floors of panels, and their neighbours in the fog
  const { x0, x1, y0, floors } = TOWER;
  plane(x1 - x0, y0, surfaceMaterial(getPlinthSet(), x1 - x0, y0, { color: 0xa0a0a0, envMapIntensity: 0.4 }), 0, y0 / 2, FRONT);
  prefabTower(group, s.solid, k, x0, x1, FRONT, y0, floors, 404);
  p.box(x1 - x0, 0.12, 0.14, k.concrete, 0, y0, FRONT + 0.06);
  prefabTower(group, s.solid, k, -16.5, -7.5, -4, 2.5, 5, 77);
  prefabTower(group, s.solid, k, 7.5, 16.5, -5, 4.2, 5, 118);
  plane(9, 2.5, surfaceMaterial(getBrickSet(), 9, 2.5, { color: 0x77706c }), -12, 1.25, -3.99);
  // Behind the windows
  const windows = lit(windowsTexture(), 1.1);
  const r = mulberry32(2031);
  const pane = (x: number, y: number, z: number, cell: number) => {
    const u = (cell % 4) / 4;
    const v = cell < 4 ? 0.5 : 0;
    s.solid.add(quad(1.76, 1.46, u + 0.001, v + 0.002, u + 0.249, v + 0.498), windows, { x, y, z });
  };
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < 4; c++) pane(x0 + 1.5 + c * 3, y0 + f * 3 + 1.65, FRONT + 0.012, f === 0 && c === 2 ? 6 : Math.floor(r() * WINDOW_CELLS));
  }
  for (let f = 0; f < 5; f++) {
    for (let c = 0; c < 3; c++) {
      if (r() < 0.6) pane(-15 + c * 3, 2.5 + f * 3 + 1.65, -3.988, Math.floor(r() * WINDOW_CELLS));
      if (r() < 0.6) pane(9 + c * 3, 4.2 + f * 3 + 1.65, -4.988, Math.floor(r() * WINDOW_CELLS));
    }
  }
  // Cables from house to house
  for (const [a, b, y, sag] of [[-7.5, -5.6, 12.4, 0.5], [5.7, 8.4, 9.3, 0.7], [-8, 8.6, 15.2, 1.6], [5.6, 9.4, 13.1, 0.6]]) {
    p.cable([[a, y, a < -6 ? -3.9 : FRONT + 0.2], [(a + b) / 2, y - sag, (FRONT - 4) / 2], [b, y + 0.3, b > 6 ? -4.9 : FRONT + 0.2]], 0.02, k.plasticBlack);
  }

  // The neon on brackets
  const face = new THREE.Mesh(quad(1.75, 4.4), lit(neonSignTexture(), 1.25));
  s.part(face, 'Neon', 3.9, 10.5, 2.06);
  p.box(1.87, 4.52, 0.2, k.darkSteel, 3.9, 10.5, 1.94);
  p.box(1.95, 0.08, 0.26, k.paintedSteel, 3.9, 12.8, 1.95);
  p.box(1.95, 0.08, 0.26, k.paintedSteel, 3.9, 8.2, 1.95);
  for (const y of [8.6, 10.5, 12.4]) {
    for (const x of [3.25, 4.55]) p.box(0.07, 0.07, 1.15, k.galvanized, x, y, 1.3);
    p.box(1.4, 0.05, 0.05, k.galvanized, 3.9, y, 1.78);
  }
  p.box(0.34, 0.5, 0.2, k.plasticGrey, 5.02, 8.75, 1.9);
  p.box(0.1, 0.05, 0.01, k.ledAmber, 5.02, 8.88, 2.005);
  p.cable([[5.02, 8.5, 1.9], [5.1, 8.1, 1.7], [4.9, 7.7, 1.1], [5, 6.4, 0.82]], 0.018, k.plasticBlack);
  p.cable([[3.05, 12.7, 1.9], [2.8, 12.1, 1.75], [3.1, 11.5, 1.84]], 0.012, k.plasticBlack);
  for (const x of [3.3, 3.75, 4.2]) p.cyl(0.016, 0.004, 0.16, k.glassDark, x, 8.1, 2.02);

  // The way in: canopy, door, number, domofon
  p.box(3, 0.16, 1.5, k.concrete, 0, 2.66, FRONT + 0.75);
  p.box(3.04, 0.05, 0.05, k.ledCyan, 0, 2.57, FRONT + 1.49);
  for (const x of [-1.38, 1.38]) p.cyl(0.045, 0.045, 2.5, k.galvanized, x, 1.33, FRONT + 1.36);
  p.box(2.3, 0.42, 0.1, k.darkSteel, 0, 2.97, FRONT + 1.36);
  p.plane(2.2, 0.34, signMaterial('CYBERBLOK 4', '#e8fbff', '#0b2c44', 1.7, 512, 80, 'bold 52px "Arial Black", sans-serif'), 0, 2.97, FRONT + 1.415);
  p.box(1.9, 0.14, 0.9, k.concrete, 0, 0.14, FRONT + 0.45);
  s.model({ slot: 'door', at: [0, 0.2, FRONT + 0.05], height: 2.15, depth: 0.4 });
  const wall = s.on(0, 0, FRONT);
  intercom(wall.p, k, 0.98, 1.5);
  wall.p.plane(0.34, 0.34, signMaterial('4', '#ffffff', '#1e3a8a', 0.5, 128, 128, 'bold 96px sans-serif'), -1, 2.05, 0.012);
  wall.p.plane(1.1, 0.4, signMaterial('ul. Pionierów\nCyfrowych', '#ffffff', '#1e3a8a', 0.4, 512, 192, 'bold 56px sans-serif'), -2.3, 2.42, 0.012);
  wall.o.decal(DECAL.notice, 0.34, 0.4, k.decal, 1.35, 1.5, 0.014, 0.05);
  wall.o.decal(DECAL.propaganda, 0.6, 0.76, k.decal, -1.75, 1.35, 0.014, -0.03);
  wall.o.decal(DECAL.tagA, 1.3, 0.9, k.decal, 2.7, 0.8, 0.014, 0.06);
  wall.o.decal(DECAL.tagB, 1.2, 0.9, k.decal, -5.2, 0.75, 0.014, -0.08);
  wall.o.decal(DECAL.rustDrip, 0.7, 0.9, k.decal, 4.6, 2.4, 0.014);
  for (const x of [-4.35, 4.6]) {
    wall.p.box(1.4, 0.86, 0.02, k.glassDark, x, 1.75, 0.01);
    wall.p.plane(1.3, 0.76, windows, x, 1.75, 0.022);
    wall.p.box(1.5, 0.06, 0.14, k.concrete, x, 1.29, 0.07);
    for (let i = 0; i < 9; i++) wall.p.box(0.02, 0.9, 0.02, k.darkSteel, x - 0.66 + i * 0.165, 1.75, 0.07);
  }
  s.city('signs_block', -6.45, 0.35, FRONT + 0.05, 0, 0.84);
  s.model({ slot: 'vending', at: [-3.15, 0.1, FRONT + 0.5] });
  s.model({ slot: 'parcel_locker', at: [3.05, 0.1, FRONT + 0.42] });
  s.model({ slot: 'ewaste_pile', at: [-5.6, 0.1, FRONT + 0.75], yaw: 0.5 });
  s.model({ slot: 'potted_grass', at: [1.95, 0.1, FRONT + 1.3] });
  s.model({ slot: 'streetlamp', at: [-3.4, 0.1, FRONT + 2.7], yaw: -Math.PI / 2, height: 3.4 });
  s.model({ slot: 'streetlamp', at: [4.6, 0.1, FRONT + 2.7], yaw: -Math.PI / 2, height: 3.4 });
  s.city('store_247', 11.6, 0.1, -2.9, Math.PI, 1);
  for (const x of [-1.9, -0.95, 0.95, 1.9]) p.cyl(0.05, 0.06, 0.75, k.yellowPaint, x, 0.45, FRONT + 2.6);
  // Bags by the bins
  for (const [x, z, h] of [[-6.5, 1.2, 0.5], [-6.9, 1.6, 0.42], [5.7, 1.25, 0.46]]) {
    p.part(new THREE.SphereGeometry(h * 0.62, 10, 8), s.black, x, 0.1 + h * 0.5, z);
    p.cyl(0.02, 0.06, 0.12, k.plasticBlack, x, 0.1 + h * 1.12, z);
  }

  // Who passes the lit room on the first floor
  const someone = new THREE.Group();
  const dark = new THREE.MeshBasicMaterial({ color: 0x0a0604 });
  // Half a figure against the light: head, shoulders, one arm up with a mug
  const figure = new THREE.Shape();
  figure.moveTo(-0.2, -0.6);
  figure.bezierCurveTo(-0.24, -0.3, -0.25, -0.1, -0.21, 0.02);
  figure.bezierCurveTo(-0.18, 0.1, -0.08, 0.11, -0.05, 0.15);
  figure.lineTo(0.05, 0.15);
  figure.bezierCurveTo(0.08, 0.11, 0.18, 0.1, 0.22, 0.02);
  figure.lineTo(0.3, -0.16);
  figure.lineTo(0.24, -0.02);
  figure.lineTo(0.29, 0.06);
  figure.lineTo(0.36, 0.05);
  figure.lineTo(0.38, -0.2);
  figure.bezierCurveTo(0.34, -0.28, 0.28, -0.26, 0.21, -0.14);
  figure.lineTo(0.2, -0.6);
  const torso = new THREE.Mesh(new THREE.ShapeGeometry(figure), dark);
  const head = new THREE.Mesh(new THREE.CircleGeometry(0.1, 22), dark);
  head.scale.set(0.9, 1.15, 1);
  head.position.y = 0.24;
  someone.add(torso, head);
  s.part(someone, 'Someone', 1.02, 4.64, FRONT + 0.03);
  s.part(drone(k, true), 'DroneA', -15, 12.6, 3.2);
  s.part(drone(k, false), 'DroneB', 13.5, 12.4, -2.5);
  s.part(drone(k, true), 'DroneC', 9, 17.5, -9);

  // Light: neon, the way in, two lamps, the machine, the shop
  s.lamp(0x38bdf8, 3.4, 13, [3.9, 10.5, 4.6], 1.5, 'NeonLight');
  s.lamp(0x67d4ff, 2.6, 6, [0, 2.3, FRONT + 1.5]);
  s.lamp(0xffd9a0, 3.2, 8, [-3.4, 3, FRONT + 3.1]);
  s.lamp(0xffd9a0, 3.2, 8, [4.6, 3, FRONT + 3.1]);
  s.lamp(0x22d3ee, 1.4, 3.6, [-3.15, 1.3, FRONT + 1.5]);
  s.lamp(0x8ff5dd, 3, 9, [9.5, 2.4, 2.6]);
  s.lamp(0xf43f5e, 2.2, 10, [-1.5, 6.4, 3.2]);
  s.pool(-3.4, FRONT + 2.7, 1.9, 0xffcf8a, 0.16, 0.112);
  s.pool(4.6, FRONT + 2.7, 1.9, 0xffcf8a, 0.16, 0.112);
  s.pool(0, FRONT + 1.6, 1.7, 0x38bdf8, 0.16, 0.112);
  return s.done();
}

// ── Level −2 ─────────────────────────────────────────────────────────────────────────────────────

/** An empty room of `cols` by `rows` metres for the kit's shell. */
function emptyRoom(id: TileMapDef['id'], cols: number, rows: number): TileMapDef {
  return { id, title: '', subtitle: '', cols, rows, grid: Array.from({ length: rows }, () => Array<number>(cols).fill(0)), interactables: [] };
}

/** Floor, walls and ceiling as in the game; the corner of the room with the lowest x and z is at (x, z). */
function shell(s: Stage, id: 'corridor' | 'capsule', cols: number, rows: number, x: number, z: number, trimHex: number): void {
  // The room's walls are tiles of the map: one more all round
  const room = emptyRoom(id, cols + 2, rows + 2);
  room.grid.forEach((row, y) => row.forEach((_, i) => (y === 0 || i === 0 || y === rows + 1 || i === cols + 1) && (row[i] = 1)));
  const box = new THREE.Group();
  box.position.set(x - 1, 0, z - 1);
  buildInteriorShell({ map: room, wallStyle: id, isCutawayWall: () => false, ceilingHeight: 2.6, trimHex }).finish(box);
  s.group.add(box);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(cols, rows), createKitFloorMaterial(id === 'corridor' ? 'terrazzo' : 'vinyl', cols, rows));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(x + cols / 2, 0, z + rows / 2);
  s.group.add(floor);
}

export function buildCorridorSet(tex: TextureBank): PrologueSet {
  const s = new Stage(tex);
  const { k, group } = s;
  const look = getLocationLook('corridor', 1, {});
  group.add(new THREE.HemisphereLight(look.hemi.sky, look.hemi.ground, 0.9));
  shell(s, 'corridor', 3, 16, -1.5, -12, 0x2a2219);
  const H = 2.6;
  const left = (z: number) => s.on(-1.5, 0, z, Math.PI / 2);
  const right = (z: number) => s.on(1.5, 0, z, -Math.PI / 2);
  const plate = (n: string) => signMaterial(n, '#d4b25a', '#1a1a1a', 0.25, 128, 64, 'bold 40px serif');
  const flat = (side: -1 | 1, z: number, n: string, mat: THREE.Material) => {
    const { p } = side < 0 ? left(z) : right(z);
    s.model({ slot: 'door', at: [side * 1.38, 0, z], yaw: (-side * Math.PI) / 2, height: 2.1, depth: 0.5 });
    p.box(0.18, 0.1, 0.012, k.brass, 0.72, 1.62, 0.006);
    p.plane(0.16, 0.08, plate(n), 0.72, 1.62, 0.0135);
    p.box(0.06, 0.08, 0.02, k.plasticBeige, 0.72, 1.35, 0.01);
    p.cyl(0.014, 0.014, 0.012, k.ledAmber, 0.72, 1.35, 0.024, Math.PI / 2);
    doormat(p, k, 0, mat);
  };

  // Left, from the camera to the end
  let w = left(0.6);
  mailboxBank(w.p, k, 0, 1.35, 5, 3);
  w.o.decal(DECAL.stickers, 0.45, 0.45, k.decal, 0.2, 0.62, 0.012, 0.2);
  flat(-1, -1.5, '4E', k.mat);
  w = left(-3.3);
  noticeBoard(w.p, k, 0, 1.5);
  w.o.decal(DECAL.noSmoking, 0.26, 0.34, k.decal, -0.78, 1.55, 0.012);
  radiator(left(-4.7).p, k, 0, 9);
  flat(-1, -6.5, '4C', k.matGrey);
  w = left(-8.4);
  w.o.decal(DECAL.tagA, 1.1, 0.85, k.decal, 0, 1.25, 0.012, 0.05);
  w.o.decal(DECAL.waterStain, 0.9, 0.8, k.decal, 0.9, 2.1, 0.012);
  s.model({ slot: 'fuse_box', at: [-1.36, 0.75, -9.9], yaw: Math.PI / 2, height: 0.9 });
  // Right
  w = right(1);
  w.o.decal(DECAL.propaganda, 0.62, 0.8, k.decal, 0, 1.45, 0.012, -0.03);
  hydrantCabinet(right(-0.5).p, k, 0, signMaterial('HYDRANT', '#ffffff', '#9b1c1c', 0.3, 256, 64, 'bold 40px sans-serif'));
  flat(1, -2.5, '4D', k.matGrey);
  w = right(-5.6);
  w.o.decal(DECAL.crack, 0.9, 0.9, k.decal, 0, 1.6, 0.012);
  w.o.decal(DECAL.rustDrip, 0.5, 0.8, k.decal, 0.5, 2, 0.012);
  flat(1, -7.5, '4B', k.mat);
  w = right(-9.4);
  w.o.decal(DECAL.hazard, 0.34, 0.34, k.decal, -0.1, 1.5, 0.012);
  w.p.box(0.5, 0.7, 0.14, k.paintedSteel, 0.5, 1.5, 0.07);
  w.p.box(0.06, 0.06, 0.01, k.ledGreen, 0.38, 1.74, 0.145);
  w.p.box(0.06, 0.06, 0.01, k.ledRed, 0.5, 1.74, 0.145);
  for (let i = 0; i < 4; i++) w.p.cable([[0.34 + i * 0.1, 1.15, 0.07], [0.3 + i * 0.1, 0.8, 0.1], [0.36 + i * 0.09, 0.3, 0.05], [0.3 + i * 0.12, 0.02, 0.1]], 0.012, i % 2 ? k.plasticBlack : k.plasticGrey, 12);
  for (const side of [left(-4), right(-4)]) conduitRun(side.p, k, -7.8, 7.8, 2.32);

  // The end: capsule 4A, its lock, its plate, and what is stuck on the wall beside it
  s.model({ slot: 'door', at: [0, 0, -11.88], height: 2.15, depth: 0.5 });
  const end = s.on(0, 0, -12);
  doormat(end.p, k, 0, k.mat);
  end.p.box(0.34, 0.2, 0.014, k.brass, 1.16, 1.72, 0.007);
  end.p.plane(0.31, 0.17, signMaterial('4A', '#0c0906', '#8f7434', 0.05, 256, 140, 'bold 112px serif'), 1.16, 1.72, 0.0155);
  for (const x of [1.01, 1.31]) for (const y of [1.64, 1.8]) end.p.cyl(0.008, 0.008, 0.006, k.steel, x, y, 0.016, Math.PI / 2);
  // card lock
  const lx = 1;
  end.p.box(0.17, 0.28, 0.05, k.plasticBlack, lx, 1.42, 0.025);
  end.p.box(0.19, 0.3, 0.02, k.galvanized, lx, 1.42, 0.01);
  end.p.plane(0.14, 0.075, signMaterial('BLOKADA', '#ff5a5a', '#1a0507', 1.3, 256, 136, 'bold 46px monospace'), lx, 1.5, 0.0515);
  for (let i = 0; i < 9; i++) end.p.box(0.026, 0.022, 0.008, k.plasticGrey, lx - 0.035 + (i % 3) * 0.036, 1.42 - Math.floor(i / 3) * 0.032, 0.053);
  end.p.box(0.1, 0.008, 0.012, k.darkSteel, lx, 1.315, 0.052);
  end.p.cable([[lx, 1.27, 0.02], [lx + 0.03, 1.05, 0.03], [lx - 0.02, 0.7, 0.02], [lx + 0.01, 0.1, 0.03]], 0.01, k.plasticBlack, 14);
  end.p.box(0.08, 0.05, 0.004, k.plasticGrey, lx + 0.02, 0.96, 0.034, 0, 0, 0.1);
  // notes from the administration
  const note = (text: string, fg: string, bg: string, x: number, y: number, wide: number, high: number, tilt: number) => {
    end.p.plane(wide, high, signMaterial(text, fg, bg, 0, 384, Math.round((384 * high) / wide), 'bold 58px sans-serif'), x, y, 0.014, 0, 0, tilt);
    end.p.box(0.07, 0.022, 0.002, k.plasticGrey, x, y + high / 2, 0.016, 0, 0, tilt + 0.1);
  };
  note('WEZWANIE\nDO ZAPŁATY\n3 MIES.', '#6a0f0f', '#77725f', 1.29, 1.42, 0.24, 0.28, -0.05);
  note('CISZA\nNOCNA\n22–6', '#1b2733', '#6e6a38', 1.24, 1.12, 0.17, 0.19, 0.07);
  end.o.decal(DECAL.arrow4A, 0.55, 0.55, k.decal, -1.05, 1.55, 0.012);
  end.o.decal(DECAL.stickers, 0.34, 0.34, k.decal, 1.2, 0.85, 0.012, 0.3);
  end.o.decal(DECAL.grime, 1, 0.9, k.decal, -1, 0.5, 0.012);

  // Overhead
  const c = new Placer(s.solid, worldFrame(0, 0, 0));
  for (const z of [1.6, -2, -5.4, -8.9]) {
    if (z !== -2) fluorescentBatten(c, k, 0, z, H, 1.25, false, z !== -5.4);
  }
  // The one that flickers
  c.box(1.25, 0.05, 0.16, k.plasticWhite, 0, H - 0.025, -2, 0, Math.PI / 2);
  c.box(1.19, 0.03, 0.09, k.lampDead, 0, H - 0.058, -2, 0, Math.PI / 2);
  s.part(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.036, 1.19), k.lampCool), 'Tube', 0, H - 0.061, -2);
  c.pipeZ(-12, 4, H - 0.15, -1.22, 0.085, k.insulation, 12);
  c.pipeZ(-12, 4, H - 0.34, -1.33, 0.045, k.copper, 10);
  c.pipeZ(-12, 4, H - 0.14, 1.24, 0.07, k.galvanized, 12);
  c.pipeZ(-12, 4, H - 0.1, 0.95, 0.03, k.redPaint, 8);
  for (let z = 3; z > -12; z -= 2.1) {
    for (const [x, r] of [[-1.22, 0.1], [1.24, 0.085]]) c.cyl(r, r, 0.05, k.darkSteel, x, H - 0.145, z, Math.PI / 2, 0, 0, 12);
    c.box(0.02, 0.2, 0.05, k.darkSteel, -1.22, H - 0.03, z + 0.4);
    c.cyl(0.012, 0.03, 0.05, k.brass, 0.95, H - 0.15, z - 0.6);
  }
  c.cyl(0.06, 0.06, 0.03, k.redPaint, -1.33, H - 0.34, -4.2, 0, 0, Math.PI / 2, 12);
  for (const [x, r, sag, mat] of [[0.52, 0.018, 0.13, k.plasticBlack], [0.58, 0.012, 0.2, k.plasticGrey], [0.47, 0.01, 0.16, k.ledCyan], [0.62, 0.014, 0.1, k.bluePaint]] as Array<[number, number, number, THREE.Material]>) {
    for (let z = 4; z > -11.5; z -= 3.1) {
      tapedCable(c, k, [[x, H - 0.03, z], [x + 0.02, H - sag, z - 1.5], [x, H - 0.03, z - 3.1]], r, mat, sag > 0.12 ? [0.5] : [], k.plasticGrey);
    }
  }
  smokeDetector(c, k, -0.35, -3.6, H);
  smokeDetector(c, k, -0.35, -10.2, H);
  exitSign(c, k, -0.55, -4.6, H, 0, signMaterial('WYJŚCIE', '#ffffff', '#15803d', 1.6, 512, 160, 'bold 84px sans-serif'));
  c.box(1.5, 0.36, 0.05, k.darkSteel, 0, 2.3, -7.4);
  for (const x of [-0.6, 0.6]) c.cyl(0.008, 0.008, 0.16, k.steel, x, H - 0.06, -7.4);
  c.plane(1.44, 0.3, signMaterial('POZIOM -2 // BLOK 4', '#d9f4ff', '#0b2540', 1.3, 768, 160, 'bold 62px monospace'), 0, 2.3, -7.37);
  s.model({ slot: 'camera', at: [1.1, 1.98, -11.5], yaw: -2.6, height: 0.4 });

  // Underfoot
  for (let i = 0; i < 11; i++) c.cyl(0.005, 0.005, 0.035, i % 4 ? k.plasticWhite : k.ledAmber, -0.9 + (i % 4) * 0.11, 0.006, -3.1 - Math.floor(i / 4) * 0.13, Math.PI / 2, i);
  c.box(0.36, 0.04, 0.36, k.cardboard, 1.05, 0.02, -6.05, 0, 0.5);
  for (const [x, z, h] of [[1.2, -3.35, 0.4], [1.08, -3.65, 0.32]]) {
    c.part(new THREE.SphereGeometry(h * 0.6, 10, 8), s.black, x, h * 0.48, z);
    c.cyl(0.015, 0.05, 0.1, k.plasticBlack, x, h * 1.08, z);
  }
  s.model({ slot: 'floor_vent', at: [-0.15, 0.004, -5], height: 0.05 });
  s.model({ slot: 'potted_grass', at: [-1.15, 0, -11.45], height: 0.5 });
  const d = new Placer(s.over, worldFrame(0, 0, 0));
  d.floorDecal(DECAL.footprints, 1, 1.7, k.decal, 0.2, -0.6, 0.1);
  d.floorDecal(DECAL.grime, 1.6, 1.6, k.decal, -0.4, -2.6, 0.4);
  d.floorDecal(DECAL.crack, 1, 1, k.decal, 0.5, -4.1, 0.8);
  d.floorDecal(DECAL.oil, 1.1, 1.1, k.decal, 0.3, -6.6, 1.2);
  d.floorDecal(DECAL.footprints, 0.9, 1.6, k.decal, -0.1, -9.4, 3);
  const puddle = new THREE.CircleGeometry(1, 26);
  puddle.rotateX(-Math.PI / 2);
  s.solid.add(puddle, new THREE.MeshStandardMaterial({ color: 0x0c1216, roughness: 0.05, metalness: 0.9, envMapIntensity: 0.6 }), { x: -0.55, y: 0.005, z: -7.2 }, {}, { x: 0.55, y: 1, z: 0.9 });

  s.lamp(NEON.coldWhite, 1.8, 9, [0, 2.35, -2.4], 1.7, 'Flicker');
  s.lamp(NEON.green, 1.5, 6.5, [0, 2.3, 1.4]);
  s.lamp(NEON.coldWhite, 2, 6.5, [0, 2.3, -8.9]);
  s.lamp(0x22c55e, 0.5, 2.4, [-0.55, 2.1, -4.35]);
  s.lamp(0xff2233, 0.9, 3, [0.98, 1.5, -11.45], 1.8, 'Lock');
  s.pool(0, 1.6, 1.3, NEON.green, 0.09);
  s.pool(0, -8.9, 1.4, NEON.coldWhite, 0.1);
  s.pool(0.5, -11.5, 0.8, 0xff2233, 0.1);
  return s.done();
}

// ── Capsule 4A ───────────────────────────────────────────────────────────────────────────────────

/** Where the alarm diode hangs, and where the clock stands. */
export const DIODE: readonly [number, number, number] = [-0.12, 2.27, -0.55];
export const CLOCK: readonly [number, number, number] = [0.25, 0.565, -1.86];

function clockFace(time: string): THREE.CanvasTexture {
  return drawn(512, 224, (g) => {
    g.fillStyle = '#120405';
    g.fillRect(0, 0, 512, 224);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 168px monospace';
    g.fillStyle = '#2c090b';
    g.fillText('88:88', 256, 104);
    g.shadowColor = '#ff2a3a';
    g.shadowBlur = 18;
    g.fillStyle = '#ff4a55';
    g.fillText(time, 256, 104);
    g.shadowBlur = 0;
    g.font = 'bold 22px monospace';
    g.fillText('ALARM', 76, 204);
    g.fillStyle = '#5a1a1e';
    g.fillText('SIEĆ: BRAK', 410, 204);
  });
}

export function buildCapsuleSet(tex: TextureBank): PrologueSet {
  const s = new Stage(tex);
  const { k, group } = s;
  const look = getLocationLook('capsule', 1, {});
  group.add(new THREE.HemisphereLight(look.hemi.sky, look.hemi.ground, 0.72));
  const H = 2.6;
  shell(s, 'capsule', 5, 5, -2.7, -2.2, 0x1c2a30);

  // The far wall: the terminal and everything that grew round it, a shelf, the night table
  const far = s.on(0, 0, -2.2);
  s.model({ slot: 'terminal_desk', at: [-1.72, 0, -1.72] });
  s.model({ slot: 'swivel_chair', at: [-1.35, 0, -0.72], yaw: 2.5 });
  s.model({ slot: 'ddr4_box', at: [-2.3, 0, -0.75], yaw: 0.7 });
  far.o.decal(DECAL.stickers, 0.42, 0.42, k.decal, -2.35, 1.95, 0.012, 0.1);
  far.o.decal(DECAL.notice, 0.3, 0.36, k.decal, -0.98, 1.3, 0.012, -0.06);
  far.p.plane(0.52, 0.36, signMaterial('NIE DOTYKAĆ\nKABLI!!!', '#1a1a10', '#8a7f24', 0, 512, 352, 'bold 62px sans-serif'), -1.72, 1.98, 0.013, 0, 0, 0.03);
  for (const [x, y, t] of [[-1.95, 2.17, 0.5], [-1.49, 2.16, -0.4]]) far.p.box(0.09, 0.03, 0.002, k.plasticGrey, x, y, 0.015, 0, 0, t);
  wallShelf(far.p, k, -0.45, 1.5, 0.95, [k.plasticWhite, k.ledCyan, k.redPaint, k.plasticWhite, k.bluePaint]);
  far.o.decal(DECAL.propaganda, 0.5, 0.64, k.decal, 0.62, 1.66, 0.012, 0.03);
  far.o.decal(DECAL.mold, 0.8, 0.6, k.decal, 1.9, 2.2, 0.012);
  switchPlate(far.p, k, 0.02, 1.12);
  switchPlate(far.p, k, -0.72, 0.32, true);
  // night table
  const [cx, , cz] = CLOCK;
  const t = new Placer(s.solid, worldFrame(cx, 0, cz + 0.02));
  t.box(0.56, 0.48, 0.38, k.paintedSteel, 0, 0.27, 0);
  t.box(0.6, 0.03, 0.42, k.darkSteel, 0, 0.525, 0);
  t.box(0.5, 0.19, 0.01, k.galvanized, 0, 0.38, 0.193);
  t.box(0.5, 0.19, 0.01, k.galvanized, 0, 0.17, 0.193);
  for (const y of [0.38, 0.17]) t.box(0.12, 0.02, 0.02, k.darkSteel, 0, y, 0.205);
  // what she left on it: a mug, the last of the nuggets, foil with one pill gone, a spent card
  t.cyl(0.036, 0.032, 0.085, k.plasticWhite, -0.19, 0.583, 0.02, 0, 0, 0, 16);
  t.cyl(0.031, 0.031, 0.004, k.mat, -0.19, 0.622, 0.02, 0, 0, 0, 16);
  t.part(new THREE.TorusGeometry(0.022, 0.006, 6, 12), k.plasticWhite, -0.232, 0.583, 0.02);
  t.box(0.13, 0.05, 0.1, k.redPaint, 0.19, 0.565, 0.07, 0, -0.3, 0);
  t.box(0.11, 0.003, 0.08, k.cardboard, 0.19, 0.592, 0.07, 0, -0.3, 0);
  for (let i = 0; i < 3; i++) t.part(new THREE.SphereGeometry(0.017, 8, 6), k.cardboard, 0.165 + i * 0.026, 0.602, 0.06 + (i % 2) * 0.02);
  t.box(0.1, 0.004, 0.045, k.insulation, -0.06, 0.543, 0.13, 0, 0.35, 0);
  for (let i = 0; i < 8; i++) if (i !== 2) t.part(new THREE.SphereGeometry(0.0055, 6, 5), k.plasticBeige, -0.095 + (i % 4) * 0.023, 0.547, 0.121 + Math.floor(i / 4) * 0.02);
  t.box(0.085, 0.003, 0.054, k.bluePaint, 0.05, 0.542, 0.155, 0, -0.5, 0);
  // the clock
  t.box(0.25, 0.115, 0.085, k.plasticBlack, 0, 0.598, -0.05, -0.08);
  t.box(0.26, 0.012, 0.095, k.darkSteel, 0, 0.655, -0.055, -0.08);
  t.box(0.05, 0.012, 0.03, k.redPaint, 0.06, 0.666, -0.055, -0.08);
  for (const [name, text] of [['ClockWas', '06:29'], ['ClockIs', '06:30']]) {
    const m = s.part(new THREE.Mesh(quad(0.226, 0.098), lit(clockFace(text), 1.5)), name, cx, 0.6, cz + 0.0135);
    m.rotation.x = -0.08;
  }
  tapedCable(t, k, [[0.1, 0.58, -0.1], [0.22, 0.56, -0.16], [0.33, 0.4, -0.18], [0.34, 0.05, -0.17]], 0.006, k.plasticBlack, [0.35], k.plasticGrey);

  // Window that is a screen, hooks, and the door corner behind the camera
  const west = s.on(-2.7, 0, 0.35, Math.PI / 2);
  ledWindow(west.p, k, 0, 1.62, 1.45, 0.82);
  wallShelf(west.p, k, 0, 1.06, 1.3, [k.plasticWhite, k.redPaint, k.ledMagenta, k.plasticWhite, k.bluePaint]);
  coatHooks(s.on(-2.7, 0, -0.95, Math.PI / 2).p, k, 0);
  s.on(-2.7, 0, 1.6, Math.PI / 2).o.decal(DECAL.tagB, 0.8, 0.6, k.decal, 0, 1.4, 0.012);
  const south = s.on(0, 0, 2.8, Math.PI);
  intercom(south.p, k, 0.9, 1.42);
  s.model({ slot: 'door', at: [0, 0, 2.68], yaw: Math.PI, height: 2.1, depth: 0.5 });

  // Behind the bunk: pipes, a tray of cables, coloured bulbs
  const east = s.on(2.3, 0, 0, -Math.PI / 2);
  east.p.pipeX(-2.1, 2.7, 2.2, 0.09, 0.055, k.insulation, 12);
  east.p.pipeX(-2.1, 2.7, 2.03, 0.06, 0.028, k.copper, 8);
  for (let x = -1.9; x < 2.7; x += 0.9) east.p.box(0.03, 0.34, 0.12, k.darkSteel, x, 2.12, 0.06);
  east.p.cyl(0.05, 0.05, 2.3, k.galvanized, -1.95, 1.15, 0.08);
  east.o.decal(DECAL.rustDrip, 0.5, 0.7, k.decal, -1.5, 1.75, 0.012);
  const c = new Placer(s.solid, worldFrame(0, 0, 0));
  fairyLights(c, k, [[2.2, 2.42, -2], [2.16, 2.26, -1], [2.2, 2.4, 0], [2.16, 2.24, 1.1], [2.2, 2.42, 2.6]], 24);
  fairyLights(c, k, [[0.5, 1.93, -2.12], [0.95, 1.8, -2.1], [1.4, 1.92, -2.12], [1.85, 1.79, -2.1], [2.2, 1.95, -2.12]], 16);

  // Over her head: cables that somebody wound with grey tape, and the alarm in the middle of them
  const [dx, dy, dz] = DIODE;
  const bundle: Array<[number, number, THREE.Material, number[]]> = [
    [0, 0.019, k.plasticBlack, [0.2, 0.43, 0.57, 0.8]],
    [0.045, 0.012, k.plasticGrey, [0.34, 0.66]],
    [-0.05, 0.014, k.bluePaint, [0.46, 0.72]],
    [0.09, 0.009, k.redPaint, [0.5]],
    [-0.09, 0.011, k.plasticBlack, [0.28, 0.6]],
    [0.02, 0.007, k.ledCyan, []],
  ];
  bundle.forEach(([off, r, mat, tapes], i) => {
    const sag = 0.05 * Math.sin(i * 2.4);
    tapedCable(c, k, [
      [-2.5 + off, H - 0.05, -2.05], [-1.5 + off, H - 0.16 - sag, -1.35 + off],
      [dx - 0.35, dy + 0.1 + sag, dz - 0.14 + off * 1.6], [dx + 0.3, dy + 0.12 - sag, dz + 0.1 + off * 1.8],
      [1 + off, H - 0.14 + sag, 0.55 + off], [2.15, H - 0.05, 1.5 + off * 2],
    ], r, mat, tapes, k.plasticGrey);
  });
  tapedCable(c, k, [[-0.1, H - 0.02, 1.4], [-0.2, 2.44, 0.5], [dx - 0.03, dy + 0.09, dz + 0.03], [0.1, 2.42, -1.2], [0.2, H - 0.02, -2.1]], 0.01, k.plasticGrey, [0.3, 0.7], k.plasticGrey);
  // a loose end with bare wires
  c.cable([[0.35, H - 0.02, -0.2], [0.33, 2.38, -0.17], [0.38, 2.24, -0.15]], 0.009, k.plasticBlack, 10);
  for (let i = 0; i < 3; i++) c.cable([[0.38, 2.245, -0.15], [0.375 + i * 0.014, 2.22, -0.15], [0.35 + i * 0.03, 2.195, -0.14 + i * 0.01]], 0.0025, k.copper, 6);
  // the alarm's box, hung by tape
  c.box(0.15, 0.06, 0.11, k.plasticGrey, dx, dy + 0.055, dz);
  c.box(0.022, 0.13, 0.12, k.plasticGrey, dx - 0.055, dy + 0.085, dz, 0, 0, 0.14);
  c.box(0.11, 0.022, 0.004, signMaterial('AWARIA', '#1a1205', '#e0b020', 0.3, 256, 52, 'bold 44px sans-serif'), dx, dy + 0.06, dz + 0.057);
  c.cyl(0.042, 0.046, 0.016, k.darkSteel, dx, dy + 0.02, dz, 0, 0, 0, 16);
  s.part(new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff1e2d, toneMapped: false })), 'Diode', dx, dy, dz);
  // ceiling fixtures
  c.box(0.62, 0.03, 0.62, k.plasticWhite, -1.55, H - 0.015, 1);
  c.box(0.58, 0.012, 0.58, k.lampTeal, -1.55, H - 0.034, 1);
  c.box(0.5, 0.02, 0.3, k.galvanized, 1.2, H - 0.01, 2);
  for (let i = 0; i < 6; i++) c.box(0.46, 0.01, 0.015, k.darkSteel, 1.2, H - 0.022, 1.88 + i * 0.048);
  smokeDetector(c, k, -0.9, 1.7, H);
  cagedBulb(c, k, -2.2, -1.1, H, 0.2, false);

  // The floor
  const rug = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.012, 1.25), new THREE.MeshStandardMaterial({ map: getRugTexture(), roughness: 0.96 }));
  rug.position.set(-0.55, 0.006, 0.35);
  rug.rotation.y = 0.06;
  group.add(rug);
  s.model({ slot: 'floor_vent', at: [0.12, 0.002, 1.35], yaw: 0.05 });
  s.model({ slot: 'bigos_tin', at: [-2.35, 1.088, 0.95], yaw: 0.6 });
  for (const [x, z, a] of [[0.47, 1.6, 0], [-0.24, 1.12, 1]]) c.cyl(0.008, 0.008, 0.02, k.steel, x, 0.01, z, a * 1.5);
  c.box(0.38, 0.04, 0.38, k.cardboard, -1.75, 0.02, 1.9, 0, 0.35);
  c.box(0.38, 0.04, 0.38, k.cardboard, -1.73, 0.06, 1.88, 0, 0.22);
  for (const [x, z, mat, lying] of [[-0.35, -1.35, k.ledCyan, false], [-0.2, -1.2, k.redPaint, true], [-0.52, -1.5, k.greenPaint, false], [-2.3, 1.35, k.redPaint, false]] as Array<[number, number, THREE.Material, boolean]>) {
    c.cyl(0.033, 0.033, 0.12, mat, x, lying ? 0.033 : 0.06, z, lying ? Math.PI / 2 : 0, 0, lying ? 0.7 : 0, 14);
    c.cyl(0.028, 0.028, 0.002, k.steel, x, lying ? 0.033 : 0.121, z, 0, 0, 0, 14);
  }
  c.cable([[-1.45, 0.012, -1.3], [-0.9, 0.012, -1.02], [-0.3, 0.012, -1.68], [0.02, 0.012, -2.05]], 0.012, k.plasticBlack, 18);
  c.cable([[-1.3, 0.012, -1.5], [-0.7, 0.012, -1.22], [0.1, 0.012, -1.45], [0.58, 0.012, -1.28]], 0.008, k.plasticWhite, 18);
  // trainers, one of them on its side
  c.box(0.1, 0.075, 0.27, k.plasticWhite, 0.32, 0.05, 0.52, 0, 1.4);
  c.box(0.1, 0.02, 0.28, k.plasticBlack, 0.32, 0.01, 0.52, 0, 1.4);
  c.box(0.075, 0.1, 0.27, k.plasticWhite, 0.3, 0.05, 0.75, 0, 1.9);
  const d = new Placer(s.over, worldFrame(0, 0, 0));
  d.floorDecal(DECAL.grime, 1.3, 1.3, k.decal, -1.3, -0.6, 0.4, 0.014);
  d.floorDecal(DECAL.footprints, 0.8, 1.3, k.decal, 0, 2.1, 0.1);

  s.lamp(NEON.cyanSoft, 1.25, 5.5, [-1.5, 1.35, -0.95]);
  s.lamp(0xe070ff, 0.8, 3.4, [-2.1, 1.6, 0.4]);
  s.lamp(NEON.teal, 0.9, 4.2, [-1.4, 2.25, 1]);
  s.lamp(WARM_BULB, 0.32, 2, [1.3, 1.75, -1.85]);
  s.lamp(0xff3b46, 0.3, 1.1, [cx, 0.68, cz + 0.3]);
  s.lamp(0xff1e2d, 0.8, 6.5, [dx, dy - 0.12, dz + 0.03], 1.8, 'Alarm');
  s.pool(-1.72, -1.1, 0.9, NEON.cyanSoft, 0.1, 0.02);
  s.pool(-1.4, 1, 1.3, NEON.teal, 0.05, 0.02);
  return s.done();
}

// ── Air ──────────────────────────────────────────────────────────────────────────────────────────

/** A raindrop as a streak, as on the Street. */
export function rainStreakTexture(): THREE.CanvasTexture {
  return drawn(32, 128, (g) => {
    const d = g.createLinearGradient(0, 0, 0, 128);
    d.addColorStop(0, 'rgba(155,218,250,0)');
    d.addColorStop(0.35, 'rgba(155,218,250,0.65)');
    d.addColorStop(0.85, 'rgba(155,218,250,0.95)');
    d.addColorStop(1, 'rgba(155,218,250,0)');
    g.fillStyle = d;
    g.fillRect(14, 0, 3, 128);
  });
}

/** A soft puff of steam. */
export function steamTexture(): THREE.CanvasTexture {
  const t = getRadialFalloff().image as HTMLCanvasElement;
  return drawn(128, 128, (g) => {
    g.drawImage(t, 0, 0, 128, 128);
    const px = g.getImageData(0, 0, 128, 128);
    for (let i = 0; i < px.data.length; i += 4) {
      px.data[i + 3] = px.data[i];
      px.data[i] = px.data[i + 1] = px.data[i + 2] = 255;
    }
    g.putImageData(px, 0, 0);
  });
}

/** The i-th of a scattered lot: 0..1, always the same. */
const part = (i: number, step: number) => ((i * step) % 1000) / 1000;

/** Rain, and steam: round the block from two grates, in the corridor from the pipes and the vent. */
export const PROLOGUE_RAIN = { count: 1500, low: [-13, 0, -5] as const, size: [26, 22, 19] as const, height: 22, fall: 13.5 };
export const rainDrop = (i: number): [number, number, number] => [
  PROLOGUE_RAIN.low[0] + part(i, 7919) * PROLOGUE_RAIN.size[0],
  part(i, 3571) * PROLOGUE_RAIN.size[1],
  PROLOGUE_RAIN.low[2] + part(i, 1993) * PROLOGUE_RAIN.size[2],
];
export const CORRIDOR_STEAM: ReadonlyArray<{ x: number; z: number; r: number }> = [{ x: -0.15, z: -5, r: 0.28 }, { x: -1.1, z: -8.2, r: 0.35 }, { x: 1.05, z: -10.1, r: 0.35 }];
export const STREET_STEAM: ReadonlyArray<{ x: number; z: number; r: number }> = [{ x: -3.4, z: 4.15, r: 0.25 }, { x: 3.1, z: 4.15, r: 0.25 }, { x: 6.4, z: 1.2, r: 0.4 }];
/** Where puff `i` of a lot starts. */
export function steamPuff(from: ReadonlyArray<{ x: number; z: number; r: number }>, i: number, high: number): [number, number, number] {
  const at = from[i % from.length];
  return [at.x + (part(i, 2333) - 0.5) * 2 * at.r, part(i, 6113) * high, at.z + (part(i, 4211) - 0.5) * 2 * at.r];
}
export const CITY_SLOTS = Object.keys(CITY_MODELS);
