import * as THREE from 'three';
import { GeometryBatcher, quad } from './batcher';
import { DECAL, getPrefabFacadeSet, mulberry32 } from './kitTextures';
import { Placer, worldFrame, type KitMats } from './props';

/**
 * Windows one can look into. Behind each opening stands a shallow room with its furniture, and its
 * lamp is painted into the corners of everything in it: however many rooms there are, they are one
 * mesh that needs no light of the place. What somebody hangs in the window (curtains, blinds, washing)
 * is part of the room; the frame and the sill belong to the wall.
 */

export const ROOM_KINDS = [
  'kitchen', 'telly', 'jungle', 'grow', 'miners', 'workshop', 'library', 'bunks',
  'aquarium', 'cat', 'boarded', 'laundry', 'screens', 'party', 'moving', 'dark',
] as const;
export type RoomKind = (typeof ROOM_KINDS)[number];
export type Dressing = 'none' | 'open' | 'half' | 'sheer' | 'blinds' | 'roller';

export interface WindowSpec {
  kind: RoomKind;
  dressing?: Dressing;
  /** How far down the blinds or the roller are. */
  down?: number;
}

export interface Opening extends WindowSpec {
  /** Middle of the opening on the wall, in the world; the wall looks along +z. */
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  /** Floor of the room below the middle of the opening. */
  sill: number;
  depth?: number;
  seed?: number;
  /** Width of the room where a neighbour is near: everything in it is that much narrower. */
  wide?: number;
  /** Storeys lower than a room: what the window doesn't show is pressed flat above and below it. */
  low?: boolean;
  grille?: boolean;
}

// ── Pictures ─────────────────────────────────────────────────────────────────────────────────────

const CELL = 256;
/** Cells of the atlas, four in a row. */
const PIC = { plain: 0, stripes: 1, tiles: 2, paint: 3, brick: 4, books: 5, posters: 6, rack: 7, screens: 8, pegboard: 9, telly: 10, leaves: 11, tank: 12, door: 13, sheer: 14, stairs: 15 } as const;

let atlas: THREE.CanvasTexture | null = null;
function roomAtlas(): THREE.CanvasTexture {
  if (atlas) return atlas;
  const c = document.createElement('canvas');
  c.width = c.height = CELL * 4;
  const g = c.getContext('2d')!;
  const r = mulberry32(6300);
  const cell = (i: number, draw: () => void) => {
    g.save();
    g.translate((i % 4) * CELL, Math.floor(i / 4) * CELL);
    g.beginPath();
    g.rect(0, 0, CELL, CELL);
    g.clip();
    draw();
    g.restore();
  };
  const fill = (color: string, x = 0, y = 0, w = CELL, h = CELL) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  const dirt = (n: number, dark = 0.1) => {
    for (let i = 0; i < n; i++) {
      const d = g.createLinearGradient(0, 0, 0, 70);
      d.addColorStop(0, `rgba(30,20,10,${dark})`);
      d.addColorStop(1, 'rgba(30,20,10,0)');
      g.save();
      g.translate(r() * CELL, r() * CELL * 0.6);
      g.fillStyle = d;
      g.fillRect(0, 0, 3 + r() * 14, 70);
      g.restore();
    }
  };
  cell(PIC.plain, () => fill('#ffffff'));
  cell(PIC.stripes, () => {
    fill('#e9d9b4');
    for (let x = 0; x < CELL; x += 32) {
      fill('#c9a878', x, 0, 14, CELL);
      for (let y = 10; y < CELL; y += 32) fill('#a8704a', x + 20, y + ((x / 32) % 2) * 16, 5, 8);
    }
    dirt(9);
  });
  cell(PIC.tiles, () => {
    fill('#8fa39c');
    for (let y = 0; y < CELL; y += 32) for (let x = 0; x < CELL; x += 32) fill(r() < 0.08 ? '#b9c4b4' : r() < 0.5 ? '#dfe8dd' : '#d2dcd2', x + 1, y + 1, 30, 30);
    dirt(7, 0.16);
  });
  cell(PIC.paint, () => {
    // Oil paint up to the shoulder, as in every staircase
    fill('#d8d2c0');
    fill('#6f8f84', 0, 120, CELL, CELL);
    fill('#3d5750', 0, 118, CELL, 4);
    dirt(12, 0.14);
  });
  cell(PIC.brick, () => {
    fill('#6d5a50');
    for (let y = 0; y < CELL; y += 20) for (let x = -24; x < CELL; x += 48) fill(['#a5634a', '#96573f', '#b06f54'][Math.floor(r() * 3)], x + ((y / 20) % 2) * 24 + 1, y + 1, 46, 18);
  });
  cell(PIC.books, () => {
    fill('#3a2415');
    for (let row = 0; row < 5; row++) {
      const y = 6 + row * 50;
      fill('#120a05', 6, y, CELL - 12, 42);
      for (let x = 9; x < CELL - 16; ) {
        const w = 5 + r() * 9;
        const h = 26 + r() * 14;
        if (r() < 0.88) fill(['#a33b2c', '#d0a84a', '#3f6e8c', '#e4dcc4', '#4d7a4c', '#7b4a7f', '#c8763a'][Math.floor(r() * 7)], x, y + 42 - h, w, h);
        x += w + 1;
      }
    }
  });
  cell(PIC.posters, () => {
    fill('#cfc8b8');
    dirt(8);
    const poster = (x: number, y: number, w: number, h: number, back: string, draw: () => void) => {
      fill('rgba(0,0,0,0.35)', x + 3, y + 4, w, h);
      fill(back, x, y, w, h);
      draw();
    };
    poster(18, 22, 84, 118, '#141c38', () => {
      fill('#ff3f6c', 30, 62, 60, 30);
      fill('#ffd23f', 40, 104, 40, 8);
      fill('#7fe7ff', 34, 36, 52, 10);
    });
    poster(122, 14, 62, 84, '#d9412f', () => {
      fill('#fff3d6', 146, 30, 14, 44);
      fill('#fff3d6', 134, 82, 40, 6);
    });
    poster(134, 116, 96, 66, '#e9e4d2', () => {
      for (let i = 0; i < 6; i++) fill('#7c7767', 142, 126 + i * 8, 40 + r() * 38, 3);
    });
    poster(200, 24, 42, 60, '#2f7f6c', () => fill('#d9ffe9', 212, 38, 18, 30));
  });
  cell(PIC.rack, () => {
    fill('#06100e');
    for (let y = 8; y < CELL - 10; y += 24) {
      fill('#16312c', 8, y, CELL - 16, 18);
      for (let x = 14; x < CELL - 18; x += 11) if (r() < 0.8) fill(r() < 0.72 ? '#49ffb0' : r() < 0.6 ? '#ffb43d' : '#ff4a4a', x, y + 7, 5, 4);
    }
  });
  cell(PIC.screens, () => {
    fill('#0b1118');
    for (const [x, y, w, h, hue] of [[10, 12, 112, 80, 190], [132, 12, 112, 80, 160], [10, 102, 76, 62, 205], [94, 102, 150, 92, 185], [10, 174, 76, 66, 30]] as const) {
      fill(`hsl(${hue} 80% 20%)`, x, y, w, h);
      for (let i = 6; i < h - 6; i += 7) fill(`hsl(${hue} 90% ${58 + r() * 24}%)`, x + 7, y + i, (w - 18) * (0.25 + r() * 0.7), 3);
    }
  });
  cell(PIC.pegboard, () => {
    fill('#b08a58');
    for (let y = 12; y < CELL; y += 16) for (let x = 12; x < CELL; x += 16) fill('#6b4f2c', x, y, 3, 3);
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const x = 24 + i * 25;
      g.strokeStyle = ['#2b333b', '#8d98a3', '#9b2c22'][i % 3];
      g.lineWidth = 7 + (i % 3) * 3;
      g.beginPath();
      g.moveTo(x, 44 + (i % 2) * 20);
      g.lineTo(x + (i % 4) - 2, 120 + r() * 50);
      g.stroke();
      if (i % 3 !== 1) fill('#39434d', x - 11, 38 + (i % 2) * 20, 22, 14);
    }
  });
  cell(PIC.telly, () => {
    const d = g.createLinearGradient(0, 0, 0, CELL);
    d.addColorStop(0, '#5fd0ff');
    d.addColorStop(1, '#20548f');
    g.fillStyle = d;
    g.fillRect(0, 0, CELL, CELL);
    fill('#ffe0c2', 96, 70, 62, 78);
    fill('#1c2a5c', 62, 146, 132, 110);
    fill('#d3203c', 0, 196, CELL, 34);
    for (let i = 0; i < 5; i++) fill('#fff', 12 + i * 48, 208, 34, 9);
  });
  cell(PIC.leaves, () => {
    fill('#1c2b16');
    for (let i = 0; i < 260; i++) {
      g.save();
      g.translate(r() * CELL, r() * CELL);
      g.rotate(r() * 6.3);
      g.fillStyle = ['#4f8a35', '#3b6e2c', '#77ad4a', '#2a5426'][Math.floor(r() * 4)];
      g.beginPath();
      g.ellipse(0, 0, 5 + r() * 7, 16 + r() * 14, 0, 0, 7);
      g.fill();
      g.restore();
    }
  });
  cell(PIC.tank, () => {
    const d = g.createLinearGradient(0, 0, 0, CELL);
    d.addColorStop(0, '#8ff4ff');
    d.addColorStop(1, '#1664a8');
    g.fillStyle = d;
    g.fillRect(0, 0, CELL, CELL);
    fill('#c9b27a', 0, 222, CELL, 34);
    g.lineWidth = 7;
    for (let i = 0; i < 9; i++) {
      g.strokeStyle = i % 2 ? '#2e8f4e' : '#57c26a';
      const x = 14 + i * 29;
      g.beginPath();
      g.moveTo(x, 228);
      g.bezierCurveTo(x - 16, 180, x + 18, 150, x + (r() - 0.5) * 24, 90 + r() * 60);
      g.stroke();
    }
    for (const [x, y, s, color] of [[60, 70, 1, '#ff8a2a'], [150, 110, -1.2, '#ffcf3f'], [206, 56, -0.8, '#ff4f6e'], [110, 168, 1.1, '#f7f2ff']] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(x, y, 16 * Math.abs(s), 9, 0, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(x - 13 * s, y);
      g.lineTo(x - 27 * s, y - 10);
      g.lineTo(x - 27 * s, y + 10);
      g.fill();
    }
  });
  cell(PIC.door, () => {
    fill('#8a6a46');
    fill('#6e5234', 22, 20, 212, 92);
    fill('#6e5234', 22, 130, 212, 106);
    fill('#d9b25a', 214, 118, 16, 10);
  });
  cell(PIC.sheer, () => {
    for (let x = 0; x < CELL; x++) fill(`hsl(40 30% ${78 + Math.sin(x / 7) * 9 + Math.sin(x / 2.9) * 4}%)`, x, 0, 1, CELL);
  });
  cell(PIC.stairs, () => {
    // Glass bricks, three by ten, and the flight of stairs behind them
    for (let y = 0; y < 10; y++) for (let x = 0; x < 3; x++) {
      const k = 66 + r() * 12 - (Math.abs(x * 3 + y - 7) < 2 ? 26 : 0);
      fill(`hsl(${44 + r() * 14} 14% ${k}%)`, x * 85.3, y * 25.6, 85.3, 25.6);
      fill('rgba(255,255,240,0.28)', x * 85.3 + 14, y * 25.6 + 5, 40, 4);
    }
    for (let x = 0; x <= 3; x++) fill('#39413c', x * 85.3 - 5, 0, 10, CELL);
    for (let y = 0; y <= 10; y++) fill('#39413c', 0, y * 25.6 - 2, CELL, 4);
  });
  atlas = new THREE.CanvasTexture(c);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4;
  return atlas;
}

let inside: THREE.MeshBasicMaterial | null = null;
const insideMaterial = () => (inside ??= new THREE.MeshBasicMaterial({ map: roomAtlas(), vertexColors: true }));

let sheen: THREE.MeshBasicMaterial | null = null;
/** What the night leaves on the panes. */
function glassMaterial(): THREE.MeshBasicMaterial {
  if (sheen) return sheen;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const d = g.createLinearGradient(0, 0, 128, 128);
  for (const [at, v] of [[0, 30], [0.28, 12], [0.3, 46], [0.44, 40], [0.46, 10], [0.6, 8], [0.62, 26], [0.68, 22], [0.7, 6], [1, 16]] as const) d.addColorStop(at, `rgb(${v * 0.7},${v * 0.85},${v})`);
  g.fillStyle = d;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (sheen = new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
}

// ── Light painted into the corners ───────────────────────────────────────────────────────────────

interface Lamp {
  at: THREE.Vector3;
  color: THREE.Color;
  /** What the walls give back. */
  soft: number;
}

/** Builds in a room: x to the right, y up from its floor, z out of the window. */
class Inside {
  constructor(private readonly batch: GeometryBatcher, private readonly x: number, private readonly y: number, private readonly z: number, private readonly lamp: Lamp, private readonly squeeze = 1, private readonly band: [number, number] | null = null) {}

  /** `own`: shines itself, this bright; else the lamp of the room falls on it. */
  part(geo: THREE.BufferGeometry, hex: number, x: number, y: number, z: number, { ry = 0, rz = 0, rx = 0, pic = PIC.plain as number, own = 0, shell = false } = {}): void {
    let g = geo;
    if (g.index) {
      g = geo.toNonIndexed();
      geo.dispose();
    }
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    const color = new Float32Array(pos.count * 3);
    const base = new THREE.Color(hex);
    const to = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      let k = own;
      if (!own) {
        to.fromBufferAttribute(pos, i).negate().add(this.lamp.at);
        const far = to.lengthSq();
        const turned = Math.max(0, n.fromBufferAttribute(nor, i).dot(to.normalize()) * 0.75 + 0.25);
        k = this.lamp.soft + turned / (1 + far * 0.75);
      }
      const tone = own ? WHITE : this.lamp.color;
      color[i * 3] = Math.min(1, base.r * tone.r * k);
      color[i * 3 + 1] = Math.min(1, base.g * tone.g * k);
      color[i * 3 + 2] = Math.min(1, base.b * tone.b * k);
      const inset = 0.006;
      uv.setXY(i, ((pic % 4) + inset + uv.getX(i) * (1 - 2 * inset)) / 4, 1 - (Math.floor(pic / 4) + 1 - inset - uv.getY(i) * (1 - 2 * inset)) / 4);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    if (this.squeeze !== 1) g.scale(this.squeeze, 1, 1);
    if (this.band) g = pressed(g, this.band, shell);
    if (!g.getAttribute('position').count) return;
    g.translate(this.x, this.y, this.z);
    this.batch.add(g, insideMaterial(), { x: 0, y: 0, z: 0 });
  }

  box(w: number, h: number, d: number, hex: number, x: number, y: number, z: number, more = {}): void {
    this.part(new THREE.BoxGeometry(w, h, d), hex, x, y, z, more);
  }

  plane(w: number, h: number, hex: number, x: number, y: number, z: number, more = {}): void {
    this.part(new THREE.PlaneGeometry(w, h), hex, x, y, z, more);
  }

  cyl(top: number, low: number, h: number, hex: number, x: number, y: number, z: number, more = {}): void {
    this.part(new THREE.CylinderGeometry(top, low, h, 10), hex, x, y, z, more);
  }

  ball(r: number, hex: number, x: number, y: number, z: number, more = {}): void {
    this.part(new THREE.SphereGeometry(r, 8, 6), hex, x, y, z, more);
  }
}
const WHITE = new THREE.Color(1, 1, 1);

/** What lies above or below the band goes; `keep`: it is pressed flat onto its edge instead. */
function pressed(geo: THREE.BufferGeometry, [low, high]: [number, number], keep: boolean): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const stays: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const ys = [0, 1, 2].map((k) => pos.getY(i + k));
    if (keep || (Math.max(...ys) > low && Math.min(...ys) < high)) stays.push(i, i + 1, i + 2);
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) {
    out.setAttribute(name, new THREE.Float32BufferAttribute(stays.flatMap((i) => Array.from({ length: a.itemSize }, (_, c) => (name === 'position' && c === 1 ? Math.min(high, Math.max(low, a.getY(i))) : a.getComponent(i, c)))), a.itemSize));
  }
  return out;
}

interface Style {
  light: number;
  power: number;
  soft: number;
  /** Where the lamp hangs, from the middle of the room at its ceiling. */
  lamp?: [number, number, number];
  wall: number;
  wallPic: number;
  floor: number;
  furnish: (p: Inside, W: number, D: number, r: () => number) => void;
}

const H = 2.5;

function shelf(p: Inside, x: number, y: number, z: number, w: number, r: () => number): void {
  p.box(w, 0.04, 0.22, 0x8a5c34, x, y, z);
  for (let at = x - w / 2 + 0.08; at < x + w / 2 - 0.06; at += 0.1 + r() * 0.06) {
    const h = 0.1 + r() * 0.16;
    if (r() < 0.85) p.cyl(0.035 + r() * 0.02, 0.05, h, [0xc05b3a, 0xd9c27a, 0x5e8f7e, 0xe6dfcf, 0x4a6f9b][Math.floor(r() * 5)], at, y + 0.02 + h / 2, z);
  }
}

function plant(p: Inside, x: number, y: number, z: number, size: number, r: () => number): void {
  p.part(new THREE.CylinderGeometry(0.11 * size, 0.08 * size, 0.18 * size, 7, 1, true), 0xa5573a, x, y + 0.09 * size, z);
  for (let i = 0; i < 9; i++) {
    const g = new THREE.ConeGeometry(0.045 * size, (0.35 + r() * 0.35) * size, 3, 1, true);
    g.translate(0, 0.24 * size, 0);
    p.part(g, [0x5d9a3e, 0x3f7a30, 0x86b552][i % 3], x, y + 0.14 * size, z, { rx: (r() - 0.5) * 1.5, rz: (r() - 0.5) * 1.7 });
  }
}

const STYLES: Record<RoomKind, Style> = {
  kitchen: {
    light: 0xffd394, power: 1.25, soft: 0.2, wall: 0xffffff, wallPic: PIC.tiles, floor: 0x8a6c50,
    furnish: (p, W, D, r) => {
      p.box(W - 0.9, 0.88, 0.5, 0xd8cfb8, -0.4, 0.44, -D + 0.27);
      p.box(W - 0.86, 0.05, 0.56, 0x5a4636, -0.4, 0.9, -D + 0.28);
      p.box(W - 0.9, 0.55, 0.3, 0xb9744a, -0.4, 1.98, -D + 0.17);
      for (let x = -1.2; x < 0.4; x += 0.45) {
        p.box(0.4, 0.5, 0.02, 0xcf8a5c, x, 1.98, -D + 0.33);
        p.box(0.03, 0.12, 0.03, 0xe9e2cf, x + 0.15, 1.8, -D + 0.35);
      }
      p.box(0.62, 1.75, 0.56, 0xf1efe6, 1, 0.88, -D + 0.3);
      p.box(0.6, 0.02, 0.57, 0x9aa09a, 1, 1.2, -D + 0.3);
      p.plane(0.22, 0.28, 0xffffff, 0.95, 1.48, -D + 0.6, { pic: PIC.posters });
      for (const x of [-1, -0.68]) p.cyl(0.13, 0.12, 0.16, x < -0.8 ? 0xb33426 : 0x8f9aa2, x, 1.01, -D + 0.3);
      shelf(p, -0.35, 1.5, -D + 0.14, 1.3, r);
      // the lamp over the table
      p.cyl(0.01, 0.01, 0.45, 0x2a2018, 0, H - 0.22, -0.75);
      p.cyl(0.07, 0.24, 0.18, 0xd8632f, 0, H - 0.52, -0.75, { own: 0.55 });
      p.ball(0.075, 0xffe7b8, 0, H - 0.63, -0.75, { own: 1 });
    },
  },
  telly: {
    light: 0x62b4ff, power: 0.62, soft: 0.07, lamp: [0.75, -1.35, 0.35], wall: 0xc9c4d6, wallPic: PIC.stripes, floor: 0x3e4050,
    furnish: (p, _W, D) => {
      p.box(1.1, 0.5, 0.4, 0x6a4b36, 0.72, 0.25, -D + 0.25);
      p.box(0.92, 0.66, 0.34, 0x1c1f26, 0.72, 0.88, -D + 0.25);
      p.plane(0.8, 0.54, 0xffffff, 0.72, 0.9, -D + 0.43, { pic: PIC.telly, own: 0.85 });
      p.box(1.3, 0.55, 0.5, 0x7b3a40, -0.55, 0.55, -0.55);
      p.box(1.34, 0.4, 0.14, 0x8f474c, -0.55, 0.92, -0.38);
      p.plane(0.62, 0.62, 0xffffff, -0.6, 1.65, -D + 0.02, { pic: PIC.posters });
    },
  },
  jungle: {
    light: 0xffe6b0, power: 1.15, soft: 0.22, wall: 0xf2ead8, wallPic: PIC.plain, floor: 0x7a6248,
    furnish: (p, W, D, r) => {
      p.plane(W, 1.5, 0xffffff, 0, 1.5, -D + 0.02, { pic: PIC.leaves });
      for (let i = 0; i < 4; i++) plant(p, -1.1 + i * 0.72, 0.2 + r() * 0.5, -D + 0.5 + r() * 0.3, 1.4 + r(), r);
      for (const x of [-0.7, 0.05, 0.62]) plant(p, x, 0.86, -0.24, 0.8 + r() * 0.5, r);
      for (const x of [-0.9, 0.4]) {
        p.cyl(0.008, 0.008, 0.5, 0x6b5a3a, x, H - 0.25, -0.5);
        plant(p, x, H - 0.72, -0.5, 0.9, r);
      }
      p.ball(0.1, 0xfff0cc, 0.1, H - 0.14, -0.9, { own: 1 });
    },
  },
  grow: {
    light: 0xd36bff, power: 1.3, soft: 0.16, wall: 0xe8e8f2, wallPic: PIC.plain, floor: 0x55506a,
    furnish: (p, W, D, r) => {
      for (const y of [0.62, 1.42]) {
        p.box(W - 0.4, 0.05, 0.6, 0x9aa0a8, 0, y, -D + 0.42);
        for (let x = -1.05; x <= 1.1; x += 0.3) plant(p, x, y, -D + 0.45, 0.85 + r() * 0.3, r);
        p.box(W - 0.5, 0.05, 0.16, 0xffb0ff, 0, y + 0.72, -D + 0.42, { own: 1 });
      }
      for (const x of [-1.2, 1.2]) p.box(0.05, 2.3, 0.05, 0x6d7480, x, 1.15, -D + 0.72);
      p.cyl(0.14, 0.14, 2.2, 0xb9bec4, 1.18, H - 0.3, -0.55, { rz: Math.PI / 2 });
    },
  },
  miners: {
    light: 0x3dffb0, power: 0.7, soft: 0.06, lamp: [0, -1.2, 0.2], wall: 0x9aa6a0, wallPic: PIC.brick, floor: 0x30383a,
    furnish: (p, _W, D, r) => {
      for (const x of [-0.95, 0, 0.95]) {
        p.box(0.86, 2.1, 0.5, 0x2b3438, x, 1.05, -D + 0.3);
        p.plane(0.78, 1.96, 0xffffff, x, 1.06, -D + 0.56, { pic: PIC.rack, own: 0.8 });
      }
      p.cyl(0.3, 0.3, 0.1, 0x77828a, 0.55, 2.2, -0.4, { rx: Math.PI / 2 });
      for (let i = 0; i < 5; i++) p.box(0.02, 0.9 + r() * 0.5, 0.02, 0x14181a, -1 + i * 0.47, H - 0.4, -D + 0.62, { rz: (r() - 0.5) * 0.4 });
    },
  },
  workshop: {
    light: 0xe4f1ff, power: 1.2, soft: 0.17, lamp: [0.2, -0.35, 0.1], wall: 0xffffff, wallPic: PIC.paint, floor: 0x5d5a55,
    furnish: (p, _W, D, r) => {
      p.plane(1.7, 1, 0xffffff, -0.35, 1.62, -D + 0.03, { pic: PIC.pegboard });
      p.box(2.2, 0.07, 0.62, 0xa8814f, -0.2, 0.9, -D + 0.36);
      for (const x of [-1.2, 0.8]) p.box(0.08, 0.88, 0.55, 0x4a5560, x, 0.44, -D + 0.36);
      p.box(0.4, 0.3, 0.3, 0x8b969c, 0.45, 1.08, -D + 0.3);
      p.plane(0.2, 0.17, 0x6dffb0, 0.38, 1.1, -D + 0.46, { own: 0.9 });
      for (let i = 0; i < 6; i++) p.box(0.1 + r() * 0.14, 0.08 + r() * 0.1, 0.12, [0xc73b2b, 0xe0b23a, 0x3d6b8c][i % 3], -1.05 + i * 0.2, 0.98, -D + 0.5, { ry: r() });
      p.box(0.5, 1.2, 0.4, 0x3f6d52, 1.05, 0.6, -D + 0.25);
      p.box(1.15, 0.06, 0.12, 0xf4fbff, 0.1, H - 0.18, -0.8, { own: 1 });
    },
  },
  library: {
    light: 0xffc27a, power: 1.05, soft: 0.16, lamp: [-0.6, -0.95, 0.35], wall: 0xb98a66, wallPic: PIC.plain, floor: 0x6a4630,
    furnish: (p, _W, D) => {
      for (const x of [-0.85, 0.35]) {
        p.box(1.14, 2.15, 0.3, 0x5b3720, x, 1.08, -D + 0.18);
        p.plane(1.08, 2.05, 0xffffff, x, 1.1, -D + 0.34, { pic: PIC.books });
      }
      p.box(0.7, 0.45, 0.66, 0x3c6652, 0.75, 0.42, -0.7);
      p.box(0.7, 0.75, 0.16, 0x467a61, 0.75, 0.85, -1);
      // the standard lamp by the armchair
      p.cyl(0.015, 0.015, 1.5, 0xc9a35a, -0.6, 0.75, -0.62);
      p.cyl(0.11, 0.2, 0.24, 0xffcf8c, -0.6, 1.55, -0.62, { own: 0.95 });
    },
  },
  bunks: {
    light: 0xffa866, power: 1.1, soft: 0.16, wall: 0xffffff, wallPic: PIC.posters, floor: 0x5a4238,
    furnish: (p, _W, D) => {
      for (const y of [0.5, 1.55]) {
        p.box(1.5, 0.16, 0.8, 0x54616d, -0.6, y, -D + 0.45);
        p.box(1.44, 0.1, 0.72, y < 1 ? 0x9b3b46 : 0x3a6280, -0.6, y + 0.12, -D + 0.45);
        p.box(0.34, 0.12, 0.5, 0xe8e0d0, -1.1, y + 0.2, -D + 0.45);
      }
      for (const x of [-1.34, 0.14]) p.box(0.07, 2.1, 0.07, 0x3d4852, x, 1.05, -D + 0.86);
      p.box(0.7, 0.75, 0.42, 0x8a5c34, 0.95, 0.38, -D + 0.25);
      p.ball(0.12, 0xffb872, 0.95, 0.92, -D + 0.28, { own: 1 });
    },
  },
  aquarium: {
    light: 0x5fe0ff, power: 0.85, soft: 0.08, lamp: [0, -1.25, 0.25], wall: 0xbcc8d0, wallPic: PIC.stripes, floor: 0x2c3640,
    furnish: (p, _W, D) => {
      p.box(2, 0.7, 0.5, 0x4a3324, 0, 0.35, -D + 0.3);
      p.box(1.94, 0.06, 0.48, 0x171d22, 0, 1.52, -D + 0.3);
      p.plane(1.86, 0.78, 0xffffff, 0, 1.1, -D + 0.53, { pic: PIC.tank, own: 0.9 });
      p.box(0.5, 0.9, 0.5, 0x3d5d7a, -0.7, 0.45, -0.5);
    },
  },
  cat: {
    light: 0xffb26a, power: 1.05, soft: 0.2, wall: 0xf0dcc0, wallPic: PIC.stripes, floor: 0x6c4a34,
    furnish: (p, _W, D) => {
      p.box(1.2, 1.9, 0.5, 0x7a4f2e, -0.7, 0.95, -D + 0.3);
      p.plane(0.8, 0.8, 0xffffff, 0.6, 1.55, -D + 0.03, { pic: PIC.posters });
      p.ball(0.13, 0xffd9a0, 0.2, H - 0.2, -0.8, { own: 1 });
    },
  },
  boarded: {
    light: 0x8fa0b8, power: 0.12, soft: 0.05, wall: 0x77736c, wallPic: PIC.brick, floor: 0x3a3630,
    furnish: () => undefined,
  },
  laundry: {
    light: 0xd6ecff, power: 1.05, soft: 0.18, wall: 0xffffff, wallPic: PIC.tiles, floor: 0x7d8688,
    furnish: (p, W, D, r) => {
      p.box(0.62, 0.85, 0.56, 0xeceae2, 0.9, 0.43, -D + 0.3);
      p.cyl(0.2, 0.2, 0.03, 0x2b3a46, 0.9, 0.46, -D + 0.59, { rx: Math.PI / 2 });
      for (const z of [-0.55, -0.95]) {
        p.box(W - 0.1, 0.012, 0.012, 0xcfd4d8, 0, 2.18, z);
        for (let x = -1.1; x < 1.1; x += 0.34 + r() * 0.1) p.box(0.28, 0.5 + r() * 0.45, 0.02, [0xb8433a, 0xe9e6da, 0x3f6f95, 0xd9a441, 0x59785a][Math.floor(r() * 5)], x, 1.84, z + r() * 0.05, { rz: (r() - 0.5) * 0.06 });
      }
      p.box(1, 0.05, 0.1, 0xffffff, 0, H - 0.12, -0.75, { own: 1 });
    },
  },
  screens: {
    light: 0x58d8ff, power: 0.8, soft: 0.06, lamp: [0.1, -1.1, 0.35], wall: 0x8d98a6, wallPic: PIC.posters, floor: 0x262c36,
    furnish: (p, _W, D) => {
      p.box(2.1, 0.06, 0.66, 0x5c4432, 0.1, 0.78, -D + 0.4);
      for (const x of [-0.85, 1.05]) p.box(0.06, 0.78, 0.6, 0x2a333c, x, 0.39, -D + 0.4);
      p.box(1.6, 1.06, 0.12, 0x14181e, 0.15, 1.42, -D + 0.24);
      p.plane(1.52, 0.98, 0xffffff, 0.15, 1.42, -D + 0.31, { pic: PIC.screens, own: 0.85 });
      p.box(0.5, 0.03, 0.18, 0x222830, 0.15, 0.83, -D + 0.6);
    },
  },
  party: {
    light: 0xff5fb0, power: 1.15, soft: 0.14, wall: 0xe6dcec, wallPic: PIC.posters, floor: 0x4a3850,
    furnish: (p, W, D) => {
      p.box(0.5, 1.05, 0.45, 0x1b1d24, -1.05, 0.52, -D + 0.3);
      for (const y of [0.32, 0.76]) p.cyl(0.16, 0.16, 0.03, 0x4b525e, -1.05, y, -D + 0.54, { rx: Math.PI / 2 });
      for (let i = 0; i < 14; i++) {
        const u = i / 13;
        p.ball(0.04, [0xffd23f, 0x4fe3ff, 0xff4f8a, 0x7dff6a][i % 4], (u - 0.5) * (W - 0.2), H - 0.18 - Math.sin(u * Math.PI * 2) ** 2 * 0.2, -0.45, { own: 1 });
      }
      p.box(0.9, 0.5, 0.5, 0x6c3a78, 0.85, 0.25, -D + 0.3);
    },
  },
  moving: {
    light: 0xffdca8, power: 1.1, soft: 0.2, wall: 0xffffff, wallPic: PIC.paint, floor: 0x86694a,
    furnish: (p, _W, D, r) => {
      for (const [x, y, z, s] of [[-0.95, 0, -D + 0.4, 0.55], [-0.9, 0.55, -D + 0.42, 0.42], [-0.3, 0, -D + 0.38, 0.5], [1, 0, -0.55, 0.45]] as const) {
        p.box(s, s, s * 0.9, 0xb98a55, x, y + s / 2, z, { ry: (r() - 0.5) * 0.4 });
        p.box(s * 0.16, s * 1.01, s * 0.91, 0xd9c08a, x, y + s / 2, z);
      }
      for (const x of [0.55, 0.95]) p.box(0.05, 2, 0.05, 0xc9a24a, x, 1, -D + 0.3, { rx: -0.14 });
      for (let y = 0.3; y < 1.9; y += 0.32) p.box(0.42, 0.04, 0.05, 0xd8b45c, 0.75, y, -D + 0.2 + y * 0.12);
      p.cyl(0.006, 0.006, 0.4, 0x222222, 0.1, H - 0.2, -0.8);
      p.ball(0.07, 0xfff0cf, 0.1, H - 0.44, -0.8, { own: 1 });
    },
  },
  dark: {
    light: 0x7f9cc8, power: 0.1, soft: 0.05, wall: 0x8a8f98, wallPic: PIC.stripes, floor: 0x30343c,
    furnish: (p, _W, D) => {
      p.box(1.1, 1.7, 0.45, 0x5a4a3c, 0.6, 0.85, -D + 0.26);
      p.ball(0.016, 0xff3030, -0.5, 1.1, -D + 0.3, { own: 1 });
    },
  },
};

/** What kind of room a window belongs to lights what stands in it. */
export const roomLight = (kind: RoomKind): number => STYLES[kind].light;

/** A curtain in soft folds. */
function folds(w: number, h: number, deep: number): THREE.BufferGeometry {
  const n = Math.max(6, Math.round(w * 26));
  const g = new THREE.PlaneGeometry(w, h, n, 1);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((i % (n + 1)) * 1.25) * deep * (p.getY(i) > 0 ? 0.6 : 1));
  g.computeVertexNormals();
  return g;
}

// ── The openings ─────────────────────────────────────────────────────────────────────────────────

export class WindowRooms {
  private readonly rooms = new GeometryBatcher();
  private readonly panes = new GeometryBatcher();

  /** `walls`: batch of the wall itself, for frames and sills. */
  constructor(private readonly walls: GeometryBatcher, private readonly k: KitMats) {}

  open(o: Opening): void {
    const s = STYLES[o.kind];
    const r = mulberry32((o.seed ?? 1) * 977 + 13);
    const D = o.depth ?? 1.7;
    const W = Math.max(o.w + 0.5, 2.7);
    const at = s.lamp ?? [0, -0.5, 0.05];
    const lamp: Lamp = {
      at: new THREE.Vector3(at[0], H + at[1], -D / 2 + at[2]),
      color: new THREE.Color(s.light).multiplyScalar(s.power),
      soft: s.soft,
    };
    const squeeze = (o.wide ?? W) / W;
    const p = new Inside(this.rooms, o.x, o.y - o.sill, o.z - 0.14, lamp, squeeze, o.low ? [o.sill - o.h / 2 - 0.12, o.sill + o.h / 2 + 0.2] : null);
    // The shell: back wall, floor, ceiling, sides
    p.part(new THREE.PlaneGeometry(W, H, 6, 5), s.wall, 0, H / 2, -D, { pic: s.wallPic, shell: true });
    p.part(new THREE.PlaneGeometry(W, D, 6, 4), s.floor, 0, 0, -D / 2, { rx: -Math.PI / 2, shell: true });
    p.part(new THREE.PlaneGeometry(W, D, 6, 4), 0xd8d4ca, 0, H, -D / 2, { rx: Math.PI / 2, shell: true });
    for (const side of [-1, 1]) p.part(new THREE.PlaneGeometry(D, H, 4, 5), s.wall, (side * W) / 2, H / 2, -D / 2, { ry: (-side * Math.PI) / 2, shell: true });
    s.furnish(p, W, D, r);
    this.dress(new Inside(this.rooms, o.x, o.y - o.sill, o.z - 0.14, lamp), o, o.sill);
    // The inner side of the wall round the opening, and the wall's own thickness
    const v = new Placer(this.walls, worldFrame(o.x, o.y, o.z));
    for (const side of [-1, 1]) {
      v.box(0.05, o.h + 0.1, 0.16, this.k.concrete, side * (o.w / 2 + 0.02), 0, -0.07);
      v.box(o.w + 0.1, 0.05, 0.16, this.k.concrete, 0, side * (o.h / 2 + 0.02), -0.07);
    }
    this.frame(v, o);
    if (o.kind === 'boarded') this.nailUp(v, o, r);
    if (o.grille) grille(v, this.k, o.w, o.h);
    this.panes.add(quad(o.w, o.h), glassMaterial(), { x: o.x, y: o.y, z: o.z - 0.045 });
  }

  private frame(v: Placer, o: Opening): void {
    const m = o.kind === 'boarded' || o.kind === 'miners' ? this.k.darkWood : this.k.plasticWhite;
    const t = 0.055;
    for (const side of [-1, 1]) {
      v.box(t, o.h, 0.07, m, side * (o.w / 2 - t / 2), 0, -0.05);
      v.box(o.w, t, 0.07, m, 0, side * (o.h / 2 - t / 2), -0.05);
    }
    v.box(t, o.h, 0.06, m, 0, 0, -0.05);
    // The small panes over the large ones
    if (o.h > 1.2) v.box(o.w, 0.035, 0.05, m, 0, o.h / 2 - 0.4, -0.05);
    v.box(0.02, 0.1, 0.04, this.k.steel, 0.045, -0.1, 0);
    v.box(o.w + 0.2, 0.045, 0.2, this.k.galvanized, 0, -o.h / 2 - 0.03, 0.06, 0.12);
  }

  private nailUp(v: Placer, o: Opening, r: () => number): void {
    for (let i = 0; i < 4; i++) {
      v.box(o.w + 0.16, 0.2, 0.03, i % 2 ? this.k.plywood : this.k.wood, (r() - 0.5) * 0.1, -o.h / 2 + 0.2 + i * (o.h / 4), 0.025 + i * 0.006, 0, 0, (r() - 0.5) * 0.16);
    }
  }

  /** What hangs in the window, lit from behind. */
  private dress(p: Inside, { dressing = 'none', down = 0.5, kind, w, h, seed = 0 }: Opening, sill: number): void {
    const warm = new THREE.Color(STYLES[kind].light);
    const through = (k: number, hex: number) => warm.clone().multiply(new THREE.Color(hex)).multiplyScalar(k).getHex();
    const top = sill + h / 2;
    const own = 0.9;
    if (dressing === 'open' || dressing === 'half') {
      const wide = dressing === 'open' ? w * 0.2 : w * 0.42;
      for (const side of [-1, 1]) {
        const broad = dressing === 'half' && side > 0 ? w * 0.16 : wide;
        p.part(folds(broad, h + 0.2, 0.035), through(0.5, [0xb8432e, 0x7f9a52, 0x4f7f95, 0xd9b36a, 0x8a5f9a][(seed * 3) % 5]), side * (w / 2 - broad / 2 + 0.03), sill, -0.08, { own, pic: PIC.sheer });
      }
      p.box(w + 0.3, 0.03, 0.03, 0x8a6a46, 0, top + 0.1, -0.07);
    } else if (dressing === 'sheer') {
      p.part(folds(w + 0.16, h + 0.16, 0.025), through(0.62, 0xffffff), 0, sill, -0.1, { own, pic: PIC.sheer });
    } else if (dressing === 'blinds') {
      for (let y = top - 0.05; y > top - h * down; y -= 0.075) p.part(new THREE.PlaneGeometry(w, 0.06), through(0.4, 0xe9dcc0), 0, y, -0.07, { rx: -0.5, own });
      p.box(w, 0.05, 0.05, 0xd8d2c0, 0, top - 0.02, -0.07);
      p.box(0.012, h * 0.7, 0.012, 0xe8e2d0, w / 2 - 0.16, top - h * 0.35, -0.05);
    } else if (dressing === 'roller') {
      const long = h * down;
      p.plane(w, long, through(0.5, 0xf2d9a8), 0, top - long / 2, -0.07, { own });
      p.box(w, 0.04, 0.03, 0x8a7a5c, 0, top - long, -0.06);
    }
  }

  flush(group: THREE.Group): void {
    this.rooms.flush(group);
    this.panes.flush(group, { renderOrder: 4 });
  }
}

/** A picture behind glass where there is no room to look into: staircases, houses further off. */
export function addPicture(batch: GeometryBatcher, pic: 'stairs', w: number, h: number, x: number, y: number, z: number, hex: number): void {
  const p = new Inside(batch, x, y, z, { at: new THREE.Vector3(), color: WHITE, soft: 0 });
  p.plane(w, h, hex, 0, 0, 0, { pic: PIC[pic], own: 1 });
}

// ── The block ────────────────────────────────────────────────────────────────────────────────────

export type Outside =
  | 'plain'
  | 'aircon'
  | 'dish'
  | 'flowers'
  | 'bars'
  /** Balconies, by what their front is made of. */
  | 'ribs'
  | 'sheet'
  | 'slats';
export const BALCONIES: readonly Outside[] = ['ribs', 'sheet', 'slats'];

/** What people keep on a balcony. */
export type Kept = 'washing' | 'bike' | 'lights' | 'chair' | 'flowers' | 'dish';

export interface Flat extends WindowSpec {
  outside: Outside;
  kept?: readonly Kept[];
}

const STOREY = 3;
const PANEL = 3;

/** Opening of a flat: middle and size. A balcony has a door down to its floor. */
export function openingOf(x0: number, y0: number, floor: number, column: number, flat: Flat): { x: number; y: number; w: number; h: number; sill: number } {
  const balcony = BALCONIES.includes(flat.outside);
  const low = balcony ? 0.16 : 0.9;
  const h = 2.4 - low;
  return { x: x0 + (column + 0.5) * PANEL, y: y0 + floor * STOREY + low + h / 2, w: 1.8, h, sill: low + h / 2 - 0.1 };
}

interface Hole {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A wall from (x0, y0) to (x1, y1) with holes in it; `uv` says what its material shows where. */
export function wallWithHoles(batch: GeometryBatcher, mat: THREE.Material, [x0, y0, x1, y1]: [number, number, number, number], z: number, holes: readonly Hole[], uv: (x: number, y: number) => [number, number]): void {
  const cuts = (from: number, to: number, at: number[]) => [...new Set([from, ...at.filter((v) => v > from && v < to), to])].sort((a, b) => a - b);
  const ys = cuts(y0, y1, holes.flatMap((o) => [o.y - o.h / 2, o.y + o.h / 2]));
  for (let j = 1; j < ys.length; j++) {
    const [low, high] = [ys[j - 1], ys[j]];
    const open = holes.filter((o) => Math.abs((low + high) / 2 - o.y) < o.h / 2);
    const xs = cuts(x0, x1, open.flatMap((o) => [o.x - o.w / 2, o.x + o.w / 2]));
    for (let i = 1; i < xs.length; i++) {
      const [a, b] = [xs[i - 1], xs[i]];
      if (open.some((o) => Math.abs((a + b) / 2 - o.x) < o.w / 2)) continue;
      batch.add(quad(b - a, high - low, ...uv(a, low), ...uv(b, high)), mat, { x: (a + b) / 2, y: (low + high) / 2, z });
    }
  }
}

function grille(v: Placer, k: KitMats, w: number, h: number): void {
  const n = Math.round(w / 0.18);
  for (let i = 0; i <= n; i++) v.box(0.02, h + 0.06, 0.02, k.darkSteel, -w / 2 - 0.02 + (i * (w + 0.04)) / n, 0, 0.1);
  for (const s of [-1, 0, 1]) v.box(w + 0.08, 0.022, 0.022, k.darkSteel, 0, s * h * 0.42, 0.1);
}

function airCon(p: Placer, k: KitMats, x: number, y: number, z: number): void {
  p.box(0.8, 0.55, 0.3, k.plasticWhite, x, y, z + 0.24);
  p.cyl(0.215, 0.215, 0.02, k.darkSteel, x - 0.14, y, z + 0.4, Math.PI / 2, 0, 0, 18);
  for (const r of [0.07, 0.13, 0.19]) p.part(new THREE.TorusGeometry(r, 0.006, 4, 16), k.plasticGrey, x - 0.14, y, z + 0.415);
  for (let i = 0; i < 4; i++) p.box(0.4, 0.008, 0.008, k.plasticGrey, x - 0.14, y, z + 0.418, 0, 0, (i * Math.PI) / 4);
  for (let i = 0; i < 6; i++) p.box(0.16, 0.012, 0.01, k.plasticGrey, x + 0.28, y - 0.15 + i * 0.06, z + 0.395);
  for (const s of [-0.3, 0.3]) {
    p.box(0.04, 0.04, 0.42, k.darkSteel, x + s, y - 0.3, z + 0.2);
    p.box(0.03, 0.36, 0.03, k.darkSteel, x + s, y - 0.42, z + 0.13, 0.75);
  }
  p.cable([[x + 0.4, y + 0.1, z + 0.24], [x + 0.55, y + 0.16, z + 0.16], [x + 0.56, y + 0.5, z + 0.05], [x + 0.6, y + 0.9, z + 0.03]], 0.022, k.plasticGrey, 10);
  p.cable([[x + 0.34, y - 0.27, z + 0.3], [x + 0.36, y - 0.5, z + 0.12], [x + 0.34, y - 1.1, z + 0.03]], 0.012, k.plasticGrey, 10);
}

function flowerBox(p: Placer, k: KitMats, x: number, y: number, z: number, r: () => number): void {
  p.box(1.5, 0.2, 0.22, k.darkWood, x, y, z + 0.16);
  for (let i = 0; i < 34; i++) {
    const at = x - 0.7 + i * 0.0425;
    const tall = 0.14 + r() * 0.2;
    p.part(new THREE.ConeGeometry(0.02, tall, 4), r() < 0.7 ? k.greenPaint : k.fabricOlive, at, y + 0.1 + tall / 2, z + 0.1 + r() * 0.13, (r() - 0.3) * 0.8, 0, (r() - 0.5) * 0.9);
    if (r() < 0.45) {
      const petals = r() < 0.5 ? k.redPaint : k.yellowPaint;
      for (let n = 0; n < 3; n++) p.part(new THREE.SphereGeometry(0.014, 4, 3), petals, at + (r() - 0.5) * 0.04, y + 0.16 + tall * 0.8 + r() * 0.03, z + 0.18 + r() * 0.06);
    }
  }
}

function bicycle(p: Placer, k: KitMats, x: number, y: number, z: number): void {
  for (const dx of [-0.42, 0.42]) p.part(new THREE.TorusGeometry(0.27, 0.018, 5, 18), k.rubber, x + dx, y + 0.28, z);
  for (const [a, b, c, d] of [[-0.42, 0.28, -0.1, 0.3], [-0.42, 0.28, -0.16, 0.68], [-0.1, 0.3, 0.32, 0.66], [-0.16, 0.66, 0.32, 0.68], [-0.1, 0.3, -0.18, 0.78], [0.42, 0.28, 0.3, 0.82]]) {
    const long = Math.hypot(c - a, d - b);
    p.cyl(0.016, 0.016, long, k.redPaint, x + (a + c) / 2, y + (b + d) / 2, z, 0, 0, Math.atan2(a - c, d - b), 6);
  }
  p.box(0.2, 0.04, 0.09, k.rubber, x - 0.18, y + 0.8, z);
  p.cyl(0.012, 0.012, 0.4, k.steel, x + 0.3, y + 0.84, z, Math.PI / 2, 0, 0, 6);
}

/** Somebody's half a square metre of outdoors. */
function balcony(p: Placer, over: Placer, k: KitMats, kind: Outside, x: number, y: number, z: number, r: () => number, kept: readonly Kept[]): void {
  const out = 1.13;
  p.box(2.6, 0.14, 1.15, k.concrete, x, y + 0.07, z + 0.58);
  p.box(2.64, 0.06, 0.05, k.concrete, x, y + 0.17, z + out);
  for (const s of [-1, 1]) {
    p.box(0.04, 0.04, 1.1, k.darkSteel, x + s * 1.28, y + 1.12, z + 0.58);
    p.cyl(0.022, 0.022, 1, k.darkSteel, x + s * 1.28, y + 0.64, z + out);
  }
  p.box(2.62, 0.05, 0.07, k.darkSteel, x, y + 1.14, z + out);
  if (kind === 'ribs') {
    for (let i = 0; i <= 24; i++) p.box(0.018, 0.94, 0.018, k.paintedSteel, x - 1.28 + i * (2.56 / 24), y + 0.64, z + out);
    for (const s of [-1, 1]) for (let i = 1; i < 9; i++) p.box(0.018, 0.94, 0.018, k.paintedSteel, x + s * 1.28, y + 0.64, z + 0.06 + i * 0.12);
  } else if (kind === 'sheet') {
    // Corrugated sheet, and rust coming down from its rivets
    for (let i = 0; i < 16; i++) p.box(0.165, 0.9, 0.02, k.galvanized, x - 1.22 + i * 0.163, y + 0.64, z + out + 0.012, 0, i % 2 ? 0.42 : -0.42, 0);
    for (const s of [-1, 1]) p.box(0.02, 0.9, 1.08, k.galvanized, x + s * 1.28, y + 0.64, z + 0.58);
    for (const dx of [-0.9, -0.1, 0.75]) over.decal(DECAL.rustDrip, 0.4, 0.7, k.decal, x + dx, y + 0.72, z + out + 0.06);
  } else {
    for (let i = 0; i < 6; i++) p.box(2.56, 0.11, 0.025, i % 3 === 1 ? k.plywood : k.wood, x, y + 0.28 + i * 0.145, z + out + 0.01, 0, 0, (r() - 0.5) * 0.012);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) p.box(0.025, 0.11, 1.08, k.wood, x + s * 1.28, y + 0.28 + i * 0.145, z + 0.58);
  }
  // the walls between the flats
  p.box(0.1, 2.6, 1.15, k.concrete, x - 1.35, y + 1.3, z + 0.58);
  over.decal(DECAL.rustDrip, 0.5, 0.6, k.decal, x + 0.8, y - 0.02, z + out + 0.04);
  if (kept.includes('washing')) {
    // Washing, on two lines
    for (const [dz, n] of [[0.9, 5], [0.6, 4]] as const) {
      p.pipeX(x - 1.25, x + 1.25, y + 2.05, z + dz, 0.005, k.plasticWhite, 4);
      for (let c = 0; c < n; c++) {
        if (r() < 0.25) continue;
        const w = 0.2 + r() * 0.2;
        const h = 0.35 + r() * 0.3;
        const m = [k.fabricRed, k.fabricOlive, k.plasticWhite, k.bluePaint, k.fabricDark][Math.floor(r() * 5)];
        const cx = x - 1 + c * 0.48;
        p.box(w, h, 0.012, m, cx, y + 2.04 - h / 2, z + dz, 0, 0, (r() - 0.5) * 0.07);
        // sleeves make a shirt of it
        if (w > 0.28) for (const s of [-1, 1]) p.box(0.11, 0.2, 0.011, m, cx + s * (w / 2 + 0.03), y + 1.96, z + dz, 0, 0, s * 0.5);
        for (const s of [-1, 1]) p.box(0.015, 0.05, 0.02, k.yellowPaint, cx + s * w * 0.35, y + 2.05, z + dz);
      }
    }
  }
  if (kept.includes('bike')) bicycle(p, k, x + 0.55, y + 0.15, z + 0.9);
  if (kept.includes('lights')) {
    // lights along the rail
    const points = Array.from({ length: 9 }, (_, i) => [x - 1.25 + i * 0.3125, y + (i % 2 ? 1.02 : 1.16), z + out + 0.06] as [number, number, number]);
    p.cable(points, 0.006, k.plasticBlack, 30);
    points.forEach((q, i) => p.part(new THREE.SphereGeometry(0.026, 6, 5), [k.ledAmber, k.ledCyan, k.ledMagenta, k.ledAmber][i % 4], q[0], q[1] - 0.03, q[2]));
  }
  if (kept.includes('chair')) {
    p.box(0.44, 0.04, 0.42, k.plasticWhite, x - 0.75, y + 0.56, z + 0.5);
    p.box(0.44, 0.5, 0.03, k.plasticWhite, x - 0.75, y + 0.82, z + 0.3, -0.15);
    for (const a of [-0.19, 0.19]) for (const b of [0.32, 0.68]) p.box(0.03, 0.42, 0.03, k.plasticWhite, x - 0.75 + a, y + 0.35, z + b);
    p.box(0.42, 0.3, 0.32, k.cardboard, x + 1, y + 0.29, z + 0.35);
  }
  if (kept.includes('flowers')) flowerBox(p, k, x + 0.2, y + 1.22, z + out - 0.16, r);
  if (kept.includes('dish')) {
    p.cyl(0.32, 0.3, 0.03, k.plasticGrey, x - 0.7, y + 1.3, z + out + 0.06, Math.PI / 2.6, 0, 0, 16);
    p.cyl(0.02, 0.02, 0.4, k.steel, x - 0.7, y + 1.3, z + out + 0.2, Math.PI / 2);
  }
}

export interface LivedIn {
  x0: number;
  y0: number;
  /** Plane of the front; it looks along +z. */
  z: number;
  /** From the lowest storey up, each from left to right. */
  flats: readonly (readonly Flat[])[];
  /** Lighted staircases, by the joint of the panels they run up. */
  stairs?: readonly number[];
  depth?: number;
}

/**
 * A prefab block with people in it: the same panels as `prefabTower`, with rooms behind its windows,
 * balconies that are used, and the staircase between the flats.
 */
export function buildLivedInTower(batch: GeometryBatcher, over: GeometryBatcher, rooms: WindowRooms, k: KitMats, t: LivedIn): void {
  const { x0, y0, z, flats, stairs = [], depth = 1.7 } = t;
  const cols = flats[0].length;
  const W = cols * PANEL;
  const high = flats.length * STOREY;
  const mid = x0 + W / 2;
  const set = getPrefabFacadeSet(true);
  const repeat = (t: THREE.Texture) => {
    const c = t.clone();
    c.wrapS = c.wrapT = THREE.RepeatWrapping;
    return c;
  };
  const panels = new THREE.MeshStandardMaterial({ map: repeat(set.map), normalMap: repeat(set.normalMap), roughnessMap: repeat(set.roughnessMap), color: 0x9a9a9a, roughness: 1, metalness: 0.02, envMapIntensity: 0.2 });
  const holes = flats.flatMap((row, f) => row.map((flat, c) => openingOf(x0, y0, f, c, flat)));
  wallWithHoles(batch, panels, [x0, y0, x0 + W, y0 + high], z, holes, (x, y) => [(x - x0) / set.meters[0], (y - y0) / STOREY]);
  const dark = new THREE.MeshStandardMaterial({ color: 0x23272c, roughness: 0.95, metalness: 0.02, envMapIntensity: 0.1 });
  const back = depth + 0.3;
  for (const [w, d, x, dz] of [[W, 10, mid, -back - 5], [0.1, back, x0 + 0.05, -back / 2], [0.1, back, x0 + W - 0.05, -back / 2]]) batch.add(new THREE.BoxGeometry(w, high, d), dark, { x, y: y0 + high / 2, z: z + dz });
  const p = new Placer(batch, worldFrame(0, 0, 0));
  const o = new Placer(over, worldFrame(0, 0, 0));
  const r = mulberry32(404);
  flats.forEach((row, f) => {
    const fy = y0 + f * STOREY;
    p.box(W, 0.12, 0.08, k.concrete, mid, fy + 0.03, z + 0.04);
    row.forEach((flat, c) => {
      const at = openingOf(x0, y0, f, c, flat);
      rooms.open({ ...flat, ...at, z, depth, seed: f * 7 + c + 1 });
      const { x } = at;
      if (BALCONIES.includes(flat.outside)) balcony(p, o, k, flat.outside, x, fy, z, r, flat.kept ?? []);
      else {
        // rain off the ends of the sill
        for (const s of [-1, 1]) if (r() < 0.7) o.decal(DECAL.rustDrip, 0.3, 0.8, k.decal, x + s * 0.92, fy + 0.5, z + 0.012);
        if (flat.outside === 'aircon') airCon(p, k, x + 0.5, fy + 0.5, z);
        if (flat.outside === 'dish') {
          p.cyl(0.3, 0.28, 0.03, k.plasticWhite, x - 1.12, fy + 2.3, z + 0.36, Math.PI / 2.3, 0.4, 0, 16);
          p.cyl(0.015, 0.015, 0.36, k.steel, x - 1.12, fy + 2.3, z + 0.18, Math.PI / 2);
          p.cyl(0.01, 0.01, 0.3, k.steel, x - 1.02, fy + 2.3, z + 0.48, Math.PI / 2.3, 0.4);
          p.cable([[x - 1.12, fy + 2.25, z + 0.1], [x - 1.06, fy + 1.9, z + 0.03], [x - 1, fy + 1.3, z + 0.03]], 0.01, k.plasticBlack, 8);
        }
        if (flat.outside === 'flowers') flowerBox(p, k, x, fy + 0.72, z, r);
        if (flat.outside === 'bars') {
          grille(new Placer(batch, worldFrame(x, at.y, z)), k, at.w, at.h);
        }
      }
      // the vent of the kitchen behind, and what its fumes did to the panel
      if (r() < 0.6) {
        p.box(0.22, 0.22, 0.03, k.plasticGrey, x + 1.22, fy + 2.55, z + 0.015);
        for (let i = 0; i < 4; i++) p.box(0.18, 0.014, 0.02, k.plasticBlack, x + 1.22, fy + 2.49 + i * 0.045, z + 0.032, 0.5);
        o.decal(DECAL.rustDrip, 0.3, 0.55, k.decal, x + 1.22, fy + 2.2, z + 0.013);
      }
    });
  });
  for (const joint of stairs) {
    const x = x0 + joint * PANEL;
    for (let f = 0; f < flats.length; f++) {
      const y = y0 + f * STOREY + 1.6;
      addPicture(batch, 'stairs', 0.62, 2.1, x, y, z + 0.05, [0x6e685a, 0x7c7260, 0x26292a, 0x746c5a][(f * 5) % 4]);
      for (const s of [-1, 1]) {
        p.box(0.05, 2.2, 0.1, k.paintedSteel, x + s * 0.335, y, z + 0.05);
        p.box(0.72, 0.05, 0.1, k.paintedSteel, x, y + s * 1.08, z + 0.05);
      }
    }
  }
  // Drain pipes with their clips, and the cables that were never put inside the wall
  for (const x of [x0 + 0.3, x0 + W - 0.3]) {
    p.cyl(0.06, 0.06, high, k.galvanized, x, y0 + high / 2, z + 0.1);
    for (let y = y0 + 0.8; y < y0 + high; y += 1.5) p.cyl(0.078, 0.078, 0.06, k.darkSteel, x, y, z + 0.1);
  }
  for (let c = 1; c < cols; c++) {
    if (stairs.includes(c)) continue;
    const x = x0 + c * PANEL;
    p.cable([[x + 0.05, y0 + 0.2, z + 0.03], [x - 0.04, y0 + high * 0.3, z + 0.04], [x + 0.06, y0 + high * 0.62, z + 0.03], [x, y0 + high, z + 0.03]], 0.016, k.plasticBlack, 40);
    for (let f = 1; f < flats.length; f += 2) {
      p.box(0.2, 0.28, 0.1, k.plasticGrey, x, y0 + f * STOREY + 0.5, z + 0.06);
      p.box(0.03, 0.015, 0.01, k.ledGreen, x + 0.05, y0 + f * STOREY + 0.58, z + 0.115);
    }
  }
  // Roof: parapet, lift house, aerials
  const roof = y0 + high;
  p.box(W, 0.6, 0.25, k.concrete, mid, roof + 0.3, z - 0.1);
  p.box(3.2, 2.2, 3, k.concrete, x0 + W * 0.3, roof + 1.1, z - 3);
  for (let i = 0; i < 4; i++) {
    const x = x0 + 1 + r() * (W - 2);
    const h = 2 + r() * 4;
    p.cyl(0.04, 0.05, h, k.steel, x, roof + h / 2, z - 1.2 - r() * 4);
    for (const u of [0.72, 0.8, 0.88]) p.box(1.1 - u * 0.5, 0.025, 0.025, k.steel, x, roof + h * u, z - 1.2);
  }
  p.part(new THREE.SphereGeometry(0.12, 8, 6), k.ledRed, x0 + W * 0.3, roof + 2.5, z - 3);
}
