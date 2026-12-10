import * as THREE from 'three';

/**
 * Procedural PBR texture sets for the location kit (walls, floors, ceilings, facades, decals).
 * Everything is painted once per session on 2D canvases and cached: rebuilding a location
 * (map change, flag change) reuses the GPU uploads.
 */

export interface PbrSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  /** Real-world size covered by one texture repeat, in metres (u, v). */
  meters: [number, number];
}

export type WallStyle = 'capsule' | 'corridor' | 'basement' | 'den' | 'server' | 'shed';
export type FloorStyle = 'vinyl' | 'terrazzo' | 'basementConcrete' | 'serverTile' | 'shedPlanks';

type Ctx = CanvasRenderingContext2D;

const cache = new Map<string, unknown>();
function cached<T>(key: string, make: () => T): T {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as T;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w: number, h: number): { c: HTMLCanvasElement; g: Ctx } {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d', { willReadFrequently: true })! };
}

function toTex(c: HTMLCanvasElement, color: boolean, repeat = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  t.anisotropy = 4;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Tileable value-noise grain canvas (256²), reused as a pattern for grit overlays. */
function grainCanvas(seed: number, size = 256): HTMLCanvasElement {
  return cached(`grain_${seed}_${size}`, () => {
    const { c, g } = canvas(size, size);
    const img = g.createImageData(size, size);
    const r = mulberry32(seed);
    // two octaves: fine pixel grain + soft 8px blotches
    const coarse = 8;
    const cw = size / coarse;
    const grid: number[] = [];
    for (let i = 0; i < cw * cw; i++) grid.push(r());
    const cg = (x: number, y: number) => grid[((y + cw) % cw) * cw + ((x + cw) % cw)];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const gx = x / coarse;
        const gy = y / coarse;
        const x0 = Math.floor(gx);
        const y0 = Math.floor(gy);
        const fx = gx - x0;
        const fy = gy - y0;
        const sx = fx * fx * (3 - 2 * fx);
        const sy = fy * fy * (3 - 2 * fy);
        const a = cg(x0, y0) + (cg(x0 + 1, y0) - cg(x0, y0)) * sx;
        const b = cg(x0, y0 + 1) + (cg(x0 + 1, y0 + 1) - cg(x0, y0 + 1)) * sx;
        const v = (a + (b - a) * sy) * 0.55 + r() * 0.45;
        const i = (y * size + x) * 4;
        const n = Math.round(v * 255);
        img.data[i] = n;
        img.data[i + 1] = n;
        img.data[i + 2] = n;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  });
}

function overlayGrain(g: Ctx, w: number, h: number, seed: number, alpha: number, op: GlobalCompositeOperation = 'overlay') {
  const pat = g.createPattern(grainCanvas(seed), 'repeat');
  if (!pat) return;
  g.save();
  g.globalCompositeOperation = op;
  g.globalAlpha = alpha;
  g.fillStyle = pat;
  g.fillRect(0, 0, w, h);
  g.restore();
}

function blob(g: Ctx, x: number, y: number, rx: number, ry: number, color: string, alpha: number) {
  const grad = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
  g.translate(-x, -y);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, Math.max(rx, ry), 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function crack(g: Ctx, r: () => number, x: number, y: number, len: number, color: string, width = 1) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x, y);
  let a = r() * Math.PI * 2;
  for (let i = 0; i < len; i++) {
    a += (r() - 0.5) * 0.9;
    x += Math.cos(a) * 4;
    y += Math.sin(a) * 4;
    g.lineTo(x, y);
    if (r() < 0.06) {
      crack(g, r, x, y, Math.floor(len * 0.35), color, Math.max(0.5, width * 0.6));
    }
  }
  g.stroke();
  g.restore();
}

/** Height canvas (grey = 0.5) → tangent-space normal map. */
function heightToNormal(h: HTMLCanvasElement, strength: number, wrap = true): HTMLCanvasElement {
  const w = h.width;
  const hh = h.height;
  const src = h.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, hh).data;
  const { c, g } = canvas(w, hh);
  const out = g.createImageData(w, hh);
  const at = (x: number, y: number) => {
    if (wrap) {
      x = (x + w) % w;
      y = (y + hh) % hh;
    } else {
      x = Math.min(w - 1, Math.max(0, x));
      y = Math.min(hh - 1, Math.max(0, y));
    }
    return src[(y * w + x) * 4] / 255;
  };
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y - 1) - at(x, y + 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      out.data[i] = Math.round((dx / len * 0.5 + 0.5) * 255);
      out.data[i + 1] = Math.round((-dy / len * 0.5 + 0.5) * 255);
      out.data[i + 2] = Math.round((1 / len * 0.5 + 0.5) * 255);
      out.data[i + 3] = 255;
    }
  }
  g.putImageData(out, 0, 0);
  return c;
}

// ---------------------------------------------------------------------------------------------
// WALLS — 4 m wide × 2.55 m tall atlas: each wall edge samples a different 1 m slice.
// ---------------------------------------------------------------------------------------------

interface LamperiaPalette {
  upper: string;
  lower: string;
  stripe: string;
  chip: string;
  grime: string;
  /** Wainscot height in metres (painted oil band). */
  dado: number;
}

const LAMPERIA: Record<'capsule' | 'corridor' | 'basement' | 'den', LamperiaPalette> = {
  capsule: { upper: '#646e73', lower: '#1b4450', stripe: '#0c1f25', chip: '#6f7876', grime: '#231f1a', dado: 1.08 },
  corridor: { upper: '#8f866f', lower: '#2f5642', stripe: '#2e2117', chip: '#8f8a78', grime: '#2e271d', dado: 1.08 },
  basement: { upper: '#5f5c55', lower: '#4a2f23', stripe: '#1d120c', chip: '#77726a', grime: '#221b14', dado: 1.08 },
  // the old drying room: bruised grey plaster over plum oil paint (Danek's violet light)
  den: { upper: '#55535e', lower: '#3b2440', stripe: '#150b17', chip: '#6c6875', grime: '#1d171e', dado: 1.08 },
};

export const WALL_HEIGHT = 2.55;

function paintLamperia(style: 'capsule' | 'corridor' | 'basement' | 'den'): PbrSet {
  const W = 1024;
  const H = 512;
  const p = LAMPERIA[style];
  const pxPerM = H / WALL_HEIGHT;
  const yDado = H - p.dado * pxPerM;
  const r = mulberry32(style.length * 977 + 31);

  const col = canvas(W, H);
  const hgt = canvas(W, H);
  const rough = canvas(W, H);
  const g = col.g;
  const hg = hgt.g;
  const rg = rough.g;

  // base fills
  g.fillStyle = p.upper;
  g.fillRect(0, 0, W, yDado);
  g.fillStyle = p.lower;
  g.fillRect(0, yDado, W, H - yDado);
  hg.fillStyle = '#808080';
  hg.fillRect(0, 0, W, H);
  rg.fillStyle = '#e0e0e0'; // matte plaster
  rg.fillRect(0, 0, W, yDado);
  rg.fillStyle = '#5a5a5a'; // oil paint sheen
  rg.fillRect(0, yDado, W, H - yDado);

  // plaster grain (upper) + brush streaks (lower)
  overlayGrain(g, W, yDado, 11, 0.16);
  overlayGrain(hg, W, H, 11, 0.22, 'source-over');
  g.save();
  g.beginPath();
  g.rect(0, yDado, W, H - yDado);
  g.clip();
  for (let i = 0; i < 260; i++) {
    const y = yDado + r() * (H - yDado);
    g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    g.lineWidth = 1 + r() * 2;
    g.beginPath();
    const x = r() * W;
    g.moveTo(x, y);
    g.lineTo(x + 40 + r() * 160, y + (r() - 0.5) * 2);
    g.stroke();
  }
  g.restore();

  // big damp stains & grime on plaster
  for (let i = 0; i < 9; i++) {
    blob(g, r() * W, r() * yDado * 0.9, 40 + r() * 110, 30 + r() * 80, p.grime, 0.16 + r() * 0.14);
  }
  // ceiling soot gradient
  const top = g.createLinearGradient(0, 0, 0, 70);
  top.addColorStop(0, 'rgba(20,16,12,0.55)');
  top.addColorStop(1, 'rgba(20,16,12,0)');
  g.fillStyle = top;
  g.fillRect(0, 0, W, 70);
  // floor grime gradient over the paint
  const bot = g.createLinearGradient(0, H - 90, 0, H);
  bot.addColorStop(0, 'rgba(12,10,8,0)');
  bot.addColorStop(1, 'rgba(12,10,8,0.6)');
  g.fillStyle = bot;
  g.fillRect(0, H - 90, W, 90);

  // water streaks running down from the ceiling
  for (let i = 0; i < 22; i++) {
    const x = r() * W;
    const len = 60 + r() * (yDado * 0.8);
    const grad = g.createLinearGradient(0, 0, 0, len);
    grad.addColorStop(0, 'rgba(30,24,16,0.28)');
    grad.addColorStop(1, 'rgba(30,24,16,0)');
    g.fillStyle = grad;
    g.fillRect(x, 0, 2 + r() * 5, len);
  }

  // hairline cracks in plaster
  for (let i = 0; i < 7; i++) {
    const x = r() * W;
    const y = 20 + r() * (yDado - 40);
    crack(g, r, x, y, 14 + Math.floor(r() * 26), 'rgba(25,20,15,0.55)', 1.2);
    crack(hg, mulberry32(i * 7 + 3), x, y, 14, '#4a4a4a', 2);
  }

  // painted dado stripe (dark oil line) + its gloss
  const stripeH = Math.max(4, 0.035 * pxPerM);
  g.fillStyle = p.stripe;
  g.fillRect(0, yDado - stripeH, W, stripeH);
  rg.fillStyle = '#4c4c4c';
  rg.fillRect(0, yDado - stripeH, W, stripeH);
  hg.fillStyle = '#9a9a9a';
  hg.fillRect(0, yDado - 2, W, 3); // paint edge ridge

  // chipped paint showing plaster underneath (lower band)
  for (let i = 0; i < 9; i++) {
    const x = r() * W;
    const y = yDado + 8 + r() * (H - yDado - 14);
    const s = 3 + r() * (r() < 0.2 ? 16 : 6);
    g.save();
    g.fillStyle = p.chip;
    g.beginPath();
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      const rr = s * (0.6 + r() * 0.6);
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr * 0.7;
      if (k === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 1;
    g.stroke();
    g.restore();
    hg.fillStyle = '#5e5e5e';
    hg.beginPath();
    hg.arc(x, y, s * 0.8, 0, Math.PI * 2);
    hg.fill();
    rg.fillStyle = '#dadada';
    rg.beginPath();
    rg.arc(x, y, s * 0.8, 0, Math.PI * 2);
    rg.fill();
  }

  // shoe scuffs & trolley scrapes at kick height
  for (let i = 0; i < 34; i++) {
    const x = r() * W;
    const y = H - 20 - r() * 110;
    g.strokeStyle = `rgba(8,8,8,${0.2 + r() * 0.35})`;
    g.lineWidth = 1 + r() * 3;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 10 + r() * 20, y - 4 + r() * 8, x + 20 + r() * 50, y + (r() - 0.5) * 6);
    g.stroke();
  }
  // a few paint drips under the stripe
  for (let i = 0; i < 14; i++) {
    const x = r() * W;
    const len = 6 + r() * 26;
    g.fillStyle = p.stripe;
    g.globalAlpha = 0.7;
    g.fillRect(x, yDado, 2, len);
    g.beginPath();
    g.arc(x + 1, yDado + len, 2, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }

  // vertical prefab-panel joints every 1.2 m-ish (subtle, offset per slice)
  for (let j = 0; j < 4; j++) {
    const x = j * 256 + 40 + r() * 170;
    if (r() < 0.55) {
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(x, 0, 2, H);
      hg.fillStyle = '#5a5a5a';
      hg.fillRect(x - 1, 0, 3, H);
    }
  }
  overlayGrain(rg, W, H, 23, 0.25, 'source-over');

  const map = toTex(col.c, true);
  const normalMap = toTex(heightToNormal(hgt.c, 1.8), false);
  const roughnessMap = toTex(rough.c, false);
  return { map, normalMap, roughnessMap, meters: [4, WALL_HEIGHT] };
}

function paintServerPanels(): PbrSet {
  const W = 1024;
  const H = 512;
  const r = mulberry32(4242);
  const col = canvas(W, H);
  const hgt = canvas(W, H);
  const rough = canvas(W, H);
  const g = col.g;
  const hg = hgt.g;
  const rg = rough.g;
  g.fillStyle = '#20262f';
  g.fillRect(0, 0, W, H);
  hg.fillStyle = '#808080';
  hg.fillRect(0, 0, W, H);
  rg.fillStyle = '#6e6e6e';
  rg.fillRect(0, 0, W, H);
  overlayGrain(g, W, H, 5, 0.18);
  const pw = 128; // 0.5 m panels
  const ph = H / 3;
  for (let x = 0; x < W; x += pw) {
    for (let y = 0; y < H; y += ph) {
      const shade = 0.9 + r() * 0.2;
      g.fillStyle = `rgba(${Math.round(40 * shade)},${Math.round(48 * shade)},${Math.round(58 * shade)},1)`;
      g.fillRect(x + 4, y + 4, pw - 8, ph - 8);
      // perforation field
      g.fillStyle = 'rgba(5,8,12,0.75)';
      hg.fillStyle = '#505050';
      for (let py = y + 18; py < y + ph - 18; py += 7) {
        for (let px = x + 16; px < x + pw - 16; px += 7) {
          g.fillRect(px, py, 3, 3);
          hg.fillRect(px, py, 3, 3);
        }
      }
      // seams
      hg.fillStyle = '#3a3a3a';
      hg.fillRect(x, y, pw, 4);
      hg.fillRect(x, y, 4, ph);
      g.fillStyle = '#0a0d12';
      g.fillRect(x, y, pw, 3);
      g.fillRect(x, y, 3, ph);
      // screws
      for (const [sx, sy] of [[10, 10], [pw - 12, 10], [10, ph - 12], [pw - 12, ph - 12]]) {
        g.fillStyle = '#7b8794';
        g.beginPath();
        g.arc(x + sx, y + sy, 2.5, 0, Math.PI * 2);
        g.fill();
        hg.fillStyle = '#c0c0c0';
        hg.beginPath();
        hg.arc(x + sx, y + sy, 2.5, 0, Math.PI * 2);
        hg.fill();
      }
      if (r() < 0.25) {
        g.fillStyle = r() < 0.5 ? '#facc15' : '#e2e8f0';
        g.fillRect(x + 14, y + ph - 30, 34, 10);
        g.fillStyle = '#111';
        g.font = 'bold 8px monospace';
        g.fillText(`R${Math.floor(r() * 90 + 10)}`, x + 17, y + ph - 22);
      }
    }
  }
  for (let i = 0; i < 8; i++) blob(g, r() * W, H - r() * 60, 60, 30, '#050608', 0.35);
  const bot = g.createLinearGradient(0, H - 80, 0, H);
  bot.addColorStop(0, 'rgba(0,0,0,0)');
  bot.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = bot;
  g.fillRect(0, H - 80, W, 80);
  overlayGrain(rg, W, H, 9, 0.3, 'source-over');
  return {
    map: toTex(col.c, true),
    normalMap: toTex(heightToNormal(hgt.c, 2.6), false),
    roughnessMap: toTex(rough.c, false),
    meters: [4, WALL_HEIGHT],
  };
}

function paintCorrugated(): PbrSet {
  const W = 1024;
  const H = 512;
  const r = mulberry32(777);
  const col = canvas(W, H);
  const hgt = canvas(W, H);
  const rough = canvas(W, H);
  const g = col.g;
  const hg = hgt.g;
  const rg = rough.g;
  // galvanised base with ribs (period 0.076 m ≈ 19.5 px)
  const period = 19.5;
  for (let x = 0; x < W; x++) {
    const s = Math.sin((x / period) * Math.PI * 2);
    const v = Math.round(128 + s * 90);
    hg.fillStyle = `rgb(${v},${v},${v})`;
    hg.fillRect(x, 0, 1, H);
    const lum = 92 + s * 22;
    g.fillStyle = `rgb(${Math.round(lum * 0.95)},${Math.round(lum)},${Math.round(lum * 1.02)})`;
    g.fillRect(x, 0, 1, H);
  }
  rg.fillStyle = '#7a7a7a';
  rg.fillRect(0, 0, W, H);
  overlayGrain(g, W, H, 17, 0.35);
  // sheet overlaps every ~0.9 m with rust bleeding from the bolts
  for (let sx = 0; sx < W; sx += 230) {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(sx, 0, 3, H);
    for (let by = 30; by < H; by += 120) {
      g.fillStyle = '#2b2b2b';
      g.beginPath();
      g.arc(sx + 8, by, 3, 0, Math.PI * 2);
      g.fill();
      const grad = g.createLinearGradient(0, by, 0, by + 90);
      grad.addColorStop(0, 'rgba(120,56,22,0.75)');
      grad.addColorStop(1, 'rgba(120,56,22,0)');
      g.fillStyle = grad;
      g.fillRect(sx + 5, by, 6, 90);
    }
  }
  // rust patches, heavier towards the bottom
  for (let i = 0; i < 26; i++) {
    const y = H - Math.pow(r(), 1.8) * H;
    const x = r() * W;
    blob(g, x, y, 20 + r() * 70, 15 + r() * 50, r() < 0.5 ? '#7a3a16' : '#4d2410', 0.35 + r() * 0.35);
    blob(rg, x, y, 34, 30, '#e8e8e8', 0.5);
  }
  const bot = g.createLinearGradient(0, H - 110, 0, H);
  bot.addColorStop(0, 'rgba(40,20,8,0)');
  bot.addColorStop(1, 'rgba(40,20,8,0.7)');
  g.fillStyle = bot;
  g.fillRect(0, H - 110, W, 110);
  return {
    map: toTex(col.c, true),
    normalMap: toTex(heightToNormal(hgt.c, 4.5), false),
    roughnessMap: toTex(rough.c, false),
    meters: [4, WALL_HEIGHT],
  };
}

export function getWallSet(style: WallStyle): PbrSet {
  return cached(`wall_${style}`, () => {
    if (style === 'server') return paintServerPanels();
    if (style === 'shed') return paintCorrugated();
    return paintLamperia(style);
  });
}

// ---------------------------------------------------------------------------------------------
// FLOORS
// ---------------------------------------------------------------------------------------------

function paintTerrazzo(): PbrSet {
  const S = 1024; // 2 m × 2 m
  const r = mulberry32(1951);
  const col = canvas(S, S);
  const hgt = canvas(S, S);
  const rough = canvas(S, S);
  const g = col.g;
  const hg = hgt.g;
  const rg = rough.g;
  g.fillStyle = '#5e5a52';
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#808080';
  hg.fillRect(0, 0, S, S);
  rg.fillStyle = '#7a7a7a';
  rg.fillRect(0, 0, S, S);
  overlayGrain(g, S, S, 29, 0.35);
  const chips = ['#b9b4a8', '#22201c', '#7a4a32', '#9d9686', '#3d483c', '#161513', '#8f7f63'];
  for (let i = 0; i < 9000; i++) {
    const x = r() * S;
    const y = r() * S;
    const s = r() < 0.08 ? 3 + r() * 5 : 0.8 + r() * 2.2;
    g.fillStyle = chips[Math.floor(r() * chips.length)];
    g.beginPath();
    const n = 5;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + r();
      const rr = s * (0.6 + r() * 0.5);
      if (k === 0) g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
  }
  // brass dividing strips forming 1 m bays
  for (const p of [0, S / 2]) {
    g.fillStyle = '#5b4a2e';
    g.fillRect(p, 0, 4, S);
    g.fillRect(0, p, S, 4);
    hg.fillStyle = '#a0a0a0';
    hg.fillRect(p, 0, 3, S);
    hg.fillRect(0, p, S, 3);
    rg.fillStyle = '#3a3a3a';
    rg.fillRect(p, 0, 4, S);
    rg.fillRect(0, p, S, 4);
  }
  // worn walking path (dull, darker) and dirt blotches
  for (let i = 0; i < 14; i++) {
    const x = r() * S;
    const y = r() * S;
    blob(g, x, y, 60 + r() * 140, 40 + r() * 100, '#2e2a22', 0.12 + r() * 0.12);
    blob(rg, x, y, 90, 70, '#a0a0a0', 0.35);
  }
  for (let i = 0; i < 10; i++) {
    crack(g, r, r() * S, r() * S, 10 + Math.floor(r() * 30), 'rgba(30,26,20,0.6)', 1.3);
  }
  // scratches
  for (let i = 0; i < 160; i++) {
    const x = r() * S;
    const y = r() * S;
    const a = r() * Math.PI;
    const l = 8 + r() * 40;
    g.strokeStyle = 'rgba(255,255,255,0.08)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  overlayGrain(rg, S, S, 31, 0.2, 'source-over');
  overlayGrain(hg, S, S, 31, 0.25, 'source-over');
  return {
    map: toTex(col.c, true),
    normalMap: toTex(heightToNormal(hgt.c, 2.0), false),
    roughnessMap: toTex(rough.c, false),
    meters: [2, 2],
  };
}

function paintVinyl(): PbrSet {
  const S = 1024; // 2 m, 0.5 m tiles
  const r = mulberry32(2031);
  const col = canvas(S, S);
  const hgt = canvas(S, S);
  const rough = canvas(S, S);
  const g = col.g;
  const hg = hgt.g;
  const rg = rough.g;
  hg.fillStyle = '#808080';
  hg.fillRect(0, 0, S, S);
  const t = S / 4;
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const dark = (tx + ty) % 2 === 0;
      const v = (r() - 0.5) * 10;
      g.fillStyle = dark
        ? `rgb(${26 + v},${31 + v},${38 + v})`
        : `rgb(${46 + v},${52 + v},${60 + v})`;
      g.fillRect(tx * t, ty * t, t, t);
      rg.fillStyle = dark ? '#a0a0a0' : '#909090';
      rg.fillRect(tx * t, ty * t, t, t);
      // marbled vinyl swirls
      for (let k = 0; k < 6; k++) {
        g.strokeStyle = dark ? 'rgba(120,130,140,0.08)' : 'rgba(10,12,16,0.1)';
        g.lineWidth = 2 + r() * 6;
        g.beginPath();
        const sx = tx * t + r() * t;
        const sy = ty * t + r() * t;
        g.moveTo(sx, sy);
        g.bezierCurveTo(sx + r() * 80 - 40, sy + r() * 80 - 40, sx + r() * 120 - 60, sy + r() * 120 - 60, sx + r() * 160 - 80, sy + r() * 160 - 80);
        g.stroke();
      }
      // seams
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillRect(tx * t, ty * t, t, 2);
      g.fillRect(tx * t, ty * t, 2, t);
      hg.fillStyle = '#5a5a5a';
      hg.fillRect(tx * t, ty * t, t, 2);
      hg.fillRect(tx * t, ty * t, 2, t);
      // lifted corner on some tiles
      if (r() < 0.2) {
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.beginPath();
        g.moveTo(tx * t + t, ty * t);
        g.lineTo(tx * t + t - 26, ty * t);
        g.lineTo(tx * t + t, ty * t + 26);
        g.fill();
      }
    }
  }
  overlayGrain(g, S, S, 41, 0.22);
  for (let i = 0; i < 120; i++) {
    const x = r() * S;
    const y = r() * S;
    g.strokeStyle = `rgba(0,0,0,${0.15 + r() * 0.3})`;
    g.lineWidth = 1 + r() * 2.5;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + r() * 30, y + r() * 10, x + r() * 50 - 10, y + r() * 20 - 10);
    g.stroke();
  }
  for (let i = 0; i < 10; i++) blob(g, r() * S, r() * S, 50 + r() * 100, 40 + r() * 70, '#0a0b0d', 0.15 + r() * 0.15);
  overlayGrain(rg, S, S, 43, 0.22, 'source-over');
  return {
    map: toTex(col.c, true),
    normalMap: toTex(heightToNormal(hgt.c, 2.0), false),
    roughnessMap: toTex(rough.c, false),
    meters: [2, 2],
  };
}

function paintBasementConcrete(): PbrSet {
  const S = 1024; // 3 m
  const r = mulberry32(606);
  const col = canvas(S, S);
  const hgt = canvas(S, S);
  const rough = canvas(S, S);
  const g = col.g;
  const hg = hgt.g;
  const rg = rough.g;
  g.fillStyle = '#403e39';
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#808080';
  hg.fillRect(0, 0, S, S);
  rg.fillStyle = '#c8c8c8';
  rg.fillRect(0, 0, S, S);
  overlayGrain(g, S, S, 51, 0.5);
  overlayGrain(hg, S, S, 51, 0.6, 'source-over');
  for (let i = 0; i < 30; i++) blob(g, r() * S, r() * S, 40 + r() * 160, 30 + r() * 120, r() < 0.5 ? '#2b2620' : '#7a7466', 0.15 + r() * 0.2);
  // oil stains (glossy)
  for (let i = 0; i < 6; i++) {
    const x = r() * S;
    const y = r() * S;
    const s = 30 + r() * 70;
    blob(g, x, y, s, s * 0.8, '#0c0b0a', 0.55);
    blob(rg, x, y, s * 0.8, s * 0.65, '#5a5a5a', 0.6);
  }
  // saw-cut control joints every 1.5 m
  for (const p of [0, S / 2]) {
    g.fillStyle = 'rgba(10,10,10,0.7)';
    g.fillRect(p, 0, 3, S);
    g.fillRect(0, p, S, 3);
    hg.fillStyle = '#404040';
    hg.fillRect(p, 0, 3, S);
    hg.fillRect(0, p, S, 3);
  }
  for (let i = 0; i < 14; i++) crack(g, r, r() * S, r() * S, 20 + Math.floor(r() * 40), 'rgba(15,12,10,0.7)', 1.5);
  return {
    map: toTex(col.c, true),
    normalMap: toTex(heightToNormal(hgt.c, 2.6), false),
    roughnessMap: toTex(rough.c, false),
    meters: [3, 3],
  };
}

function paintServerTile(): PbrSet {
  const S = 1024; // 2 m, 0.6 m raised-floor tiles ~ use 0.5 m
  const r = mulberry32(8080);
  const col = canvas(S, S);
  const hgt = canvas(S, S);
  const rough = canvas(S, S);
  const g = col.g;
  const hg = hgt.g;
  const rg = rough.g;
  hg.fillStyle = '#808080';
  hg.fillRect(0, 0, S, S);
  const t = S / 4;
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const perforated = (tx + ty * 3) % 5 === 0;
      g.fillStyle = '#20262e';
      g.fillRect(tx * t, ty * t, t, t);
      rg.fillStyle = '#c4c4c4';
      rg.fillRect(tx * t, ty * t, t, t);
      if (perforated) {
        for (let py = ty * t + 20; py < ty * t + t - 16; py += 12) {
          for (let px = tx * t + 20; px < tx * t + t - 16; px += 12) {
            g.fillStyle = '#07090c';
            g.fillRect(px, py, 6, 6);
            hg.fillStyle = '#404040';
            hg.fillRect(px, py, 6, 6);
          }
        }
      }
      g.fillStyle = '#11151b';
      g.fillRect(tx * t, ty * t, t, 4);
      g.fillRect(tx * t, ty * t, 4, t);
      hg.fillStyle = '#3c3c3c';
      hg.fillRect(tx * t, ty * t, t, 4);
      hg.fillRect(tx * t, ty * t, 4, t);
      g.fillStyle = 'rgba(180,190,200,0.08)';
      g.fillRect(tx * t + 4, ty * t + 4, t - 8, 3);
    }
  }
  overlayGrain(g, S, S, 61, 0.2);
  for (let i = 0; i < 8; i++) blob(g, r() * S, r() * S, 80, 60, '#05070a', 0.25);
  overlayGrain(rg, S, S, 63, 0.2, 'source-over');
  return {
    map: toTex(col.c, true),
    normalMap: toTex(heightToNormal(hgt.c, 2.4), false),
    roughnessMap: toTex(rough.c, false),
    meters: [2, 2],
  };
}

function paintShedPlanks(): PbrSet {
  const S = 1024; // 2 m
  const r = mulberry32(1410);
  const col = canvas(S, S);
  const hgt = canvas(S, S);
  const rough = canvas(S, S);
  const g = col.g;
  const hg = hgt.g;
  const rg = rough.g;
  const plank = S / 10; // 0.2 m boards
  for (let i = 0; i < 10; i++) {
    const base = 70 + r() * 30;
    g.fillStyle = `rgb(${Math.round(base)},${Math.round(base * 0.72)},${Math.round(base * 0.5)})`;
    g.fillRect(i * plank, 0, plank, S);
    // grain lines
    for (let k = 0; k < 26; k++) {
      g.strokeStyle = `rgba(30,18,8,${0.12 + r() * 0.2})`;
      g.lineWidth = 0.6 + r() * 1.6;
      g.beginPath();
      const x = i * plank + r() * plank;
      g.moveTo(x, 0);
      for (let y = 0; y <= S; y += 64) g.lineTo(x + Math.sin(y * 0.01 + k) * 3 + (r() - 0.5) * 2, y);
      g.stroke();
    }
    // knots
    for (let k = 0; k < 2; k++) {
      const kx = i * plank + 15 + r() * (plank - 30);
      const ky = r() * S;
      blob(g, kx, ky, 10, 14, '#2a170a', 0.8);
    }
    // butt joint
    const jy = r() * S;
    g.fillStyle = 'rgba(10,6,2,0.8)';
    g.fillRect(i * plank, jy, plank, 3);
    hg.fillStyle = '#808080';
    hg.fillRect(i * plank, 0, plank, S);
    hg.fillStyle = '#3a3a3a';
    hg.fillRect(i * plank, 0, 3, S);
    hg.fillRect(i * plank, jy, plank, 3);
    g.fillStyle = 'rgba(8,5,2,0.85)';
    g.fillRect(i * plank, 0, 3, S);
    // nails
    for (let y = 40; y < S; y += 200) {
      g.fillStyle = '#1c1c1c';
      g.fillRect(i * plank + 10, y, 4, 4);
      g.fillRect(i * plank + plank - 14, y, 4, 4);
    }
  }
  rg.fillStyle = '#d0d0d0';
  rg.fillRect(0, 0, S, S);
  overlayGrain(g, S, S, 71, 0.25);
  for (let i = 0; i < 12; i++) blob(g, r() * S, r() * S, 50 + r() * 120, 40 + r() * 80, '#120c06', 0.25);
  // oil puddles (glossy)
  for (let i = 0; i < 3; i++) {
    const x = r() * S;
    const y = r() * S;
    blob(g, x, y, 60, 45, '#050403', 0.55);
    blob(rg, x, y, 50, 40, '#606060', 0.6);
  }
  return {
    map: toTex(col.c, true),
    normalMap: toTex(heightToNormal(hgt.c, 2.4), false),
    roughnessMap: toTex(rough.c, false),
    meters: [2, 2],
  };
}

export function getFloorSet(style: FloorStyle): PbrSet {
  return cached(`floor_${style}`, () => {
    switch (style) {
      case 'terrazzo':
        return paintTerrazzo();
      case 'vinyl':
        return paintVinyl();
      case 'basementConcrete':
        return paintBasementConcrete();
      case 'serverTile':
        return paintServerTile();
      case 'shedPlanks':
        return paintShedPlanks();
    }
  });
}

// ---------------------------------------------------------------------------------------------
// CEILING
// ---------------------------------------------------------------------------------------------

export function getCeilingSet(): PbrSet {
  return cached('ceiling', () => {
    const S = 1024; // 3 m
    const r = mulberry32(3030);
    const col = canvas(S, S);
    const hgt = canvas(S, S);
    const g = col.g;
    const hg = hgt.g;
    g.fillStyle = '#8a8d8c';
    g.fillRect(0, 0, S, S);
    hg.fillStyle = '#808080';
    hg.fillRect(0, 0, S, S);
    overlayGrain(g, S, S, 81, 0.35);
    overlayGrain(hg, S, S, 81, 0.5, 'source-over');
    // prefab slab joints (wielka płyta) every 1.5 m
    for (const p of [0, S / 2]) {
      g.fillStyle = 'rgba(20,18,15,0.55)';
      g.fillRect(p, 0, 4, S);
      g.fillRect(0, p, S, 4);
      hg.fillStyle = '#404040';
      hg.fillRect(p, 0, 4, S);
      hg.fillRect(0, p, S, 4);
    }
    // water leak rings and soot
    for (let i = 0; i < 7; i++) {
      const x = r() * S;
      const y = r() * S;
      const s = 40 + r() * 120;
      blob(g, x, y, s, s * 0.8, '#5c4a30', 0.25);
      g.strokeStyle = 'rgba(70,52,30,0.35)';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(x, y, s * 0.8, s * 0.65, r(), 0, Math.PI * 2);
      g.stroke();
    }
    for (let i = 0; i < 8; i++) crack(g, r, r() * S, r() * S, 20, 'rgba(30,26,20,0.5)', 1.2);
    return {
      map: toTex(col.c, true),
      normalMap: toTex(heightToNormal(hgt.c, 2.0), false),
      roughnessMap: toTex(canvas(4, 4).c, false),
      meters: [3, 3],
    };
  });
}

// ---------------------------------------------------------------------------------------------
// FACADES (street / alley)
// ---------------------------------------------------------------------------------------------

/** Wielka płyta (large-panel prefab) facade: 6 m wide × 3 m storey, window + spandrel panels. */
export function getPrefabFacadeSet(withWindows = true): PbrSet & { emissiveMap: THREE.CanvasTexture } {
  return cached(`prefab_${withWindows}`, () => {
    const W = 1024;
    const H = 512;
    const r = mulberry32(1975);
    const col = canvas(W, H);
    const hgt = canvas(W, H);
    const rough = canvas(W, H);
    const em = canvas(W, H);
    const g = col.g;
    const hg = hgt.g;
    const rg = rough.g;
    const eg = em.g;
    g.fillStyle = '#7c7f80';
    g.fillRect(0, 0, W, H);
    hg.fillStyle = '#808080';
    hg.fillRect(0, 0, W, H);
    rg.fillStyle = '#d8d8d8';
    rg.fillRect(0, 0, W, H);
    eg.fillStyle = '#000';
    eg.fillRect(0, 0, W, H);
    overlayGrain(g, W, H, 91, 0.4);
    // pebble-dash panel texture (lastryko płyt elewacyjnych)
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(40,40,40,0.25)' : 'rgba(220,220,215,0.18)';
      g.fillRect(r() * W, r() * H, 1.5, 1.5);
    }
    const panelW = W / 2; // 3 m panels
    for (let px = 0; px < W; px += panelW) {
      // panel joints (dark sealant)
      g.fillStyle = '#2a2a28';
      g.fillRect(px, 0, 5, H);
      g.fillRect(0, 0, W, 5);
      hg.fillStyle = '#303030';
      hg.fillRect(px, 0, 5, H);
      hg.fillRect(0, 0, W, 5);
      if (!withWindows) {
        // blank spandrel panel: horizontal joint at mid-height + rust from the anchors
        g.fillStyle = '#2a2a28';
        g.fillRect(px, H / 2, panelW, 4);
        hg.fillStyle = '#303030';
        hg.fillRect(px, H / 2, panelW, 4);
        for (const ax of [px + 30, px + panelW - 30]) {
          const gr = g.createLinearGradient(0, H / 2, 0, H / 2 + 120);
          gr.addColorStop(0, 'rgba(110,52,20,0.5)');
          gr.addColorStop(1, 'rgba(110,52,20,0)');
          g.fillStyle = gr;
          g.fillRect(ax, H / 2 + 4, 4, 120);
        }
        continue;
      }
      // window opening (1.8 m × 1.5 m) at sill 0.9 m
      const ww = panelW * 0.6;
      const wh = H * 0.5;
      const wx = px + (panelW - ww) / 2;
      const wy = H * 0.2;
      const lit = r() < 0.55;
      const tint = ['#ffcf8a', '#9fd7ff', '#f0a0ff', '#ffe9c2', '#7cf3d0'][Math.floor(r() * 5)];
      g.fillStyle = '#0e1218';
      g.fillRect(wx, wy, ww, wh);
      if (lit) {
        const gr = g.createLinearGradient(0, wy, 0, wy + wh);
        gr.addColorStop(0, tint);
        gr.addColorStop(1, '#3a2a1a');
        g.fillStyle = gr;
        g.globalAlpha = 0.85;
        g.fillRect(wx + 6, wy + 6, ww - 12, wh - 12);
        g.globalAlpha = 1;
        eg.fillStyle = tint;
        eg.fillRect(wx + 6, wy + 6, ww - 12, wh - 12);
        // curtain / blinds silhouette
        eg.fillStyle = 'rgba(0,0,0,0.55)';
        for (let b = wy + 10; b < wy + wh - 6; b += 9) eg.fillRect(wx + 6, b, ww - 12, 3);
        if (r() < 0.5) {
          eg.fillStyle = 'rgba(0,0,0,0.8)';
          eg.fillRect(wx + 6, wy + 6, ww * 0.3, wh - 12);
        }
      }
      // frame + mullion
      g.strokeStyle = '#d6d3c8';
      g.lineWidth = 5;
      g.strokeRect(wx + 3, wy + 3, ww - 6, wh - 6);
      g.fillStyle = '#d6d3c8';
      g.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      eg.fillStyle = '#000';
      eg.fillRect(wx + ww / 2 - 3, wy, 6, wh);
      hg.fillStyle = '#404040';
      hg.fillRect(wx, wy, ww, wh);
      rg.fillStyle = '#202020';
      rg.fillRect(wx, wy, ww, wh);
      // sill + rust/grime streaks dripping from it
      g.fillStyle = '#4a4d50';
      g.fillRect(wx - 8, wy + wh, ww + 16, 7);
      for (let s = 0; s < 6; s++) {
        const sx = wx + r() * ww;
        const len = 40 + r() * 110;
        const gr = g.createLinearGradient(0, wy + wh, 0, wy + wh + len);
        gr.addColorStop(0, 'rgba(30,26,22,0.45)');
        gr.addColorStop(1, 'rgba(30,26,22,0)');
        g.fillStyle = gr;
        g.fillRect(sx, wy + wh + 6, 3 + r() * 6, len);
      }
    }
    // dark rain staining from top joint
    for (let i = 0; i < 30; i++) {
      const x = r() * W;
      const len = 30 + r() * 120;
      const gr = g.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, 'rgba(20,20,20,0.35)');
      gr.addColorStop(1, 'rgba(20,20,20,0)');
      g.fillStyle = gr;
      g.fillRect(x, 4, 2 + r() * 4, len);
    }
    return {
      map: toTex(col.c, true),
      normalMap: toTex(heightToNormal(hgt.c, 2.4), false),
      roughnessMap: toTex(rough.c, false),
      emissiveMap: toTex(em.c, true),
      meters: [6, 3],
    };
  });
}

/** Ground-floor concrete plinth with tiles (lower 3 m of the block on the street side). */
export function getPlinthSet(): PbrSet {
  return cached('plinth', () => {
    const W = 1024;
    const H = 512;
    const r = mulberry32(2222);
    const col = canvas(W, H);
    const hgt = canvas(W, H);
    const rough = canvas(W, H);
    const g = col.g;
    const hg = hgt.g;
    const rg = rough.g;
    hg.fillStyle = '#808080';
    hg.fillRect(0, 0, W, H);
    // small glazed ceramic tiles (PRL-era mosaic), 0.1 m
    const t = W / 40;
    for (let y = 0; y < H; y += t) {
      for (let x = 0; x < W; x += t) {
        const v = r();
        const base = v < 0.7 ? [52, 64, 74] : v < 0.9 ? [64, 78, 88] : [40, 48, 56];
        g.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
        g.fillRect(x, y, t, t);
        g.fillStyle = 'rgba(255,255,255,0.06)';
        g.fillRect(x + 2, y + 2, t - 6, 3);
        if (r() < 0.03) {
          g.fillStyle = '#1b1f23';
          g.fillRect(x + 1, y + 1, t - 2, t - 2);
        }
      }
    }
    g.fillStyle = 'rgba(15,17,20,0.85)';
    hg.fillStyle = '#505050';
    for (let y = 0; y < H; y += t) {
      g.fillRect(0, y, W, 2);
      hg.fillRect(0, y, W, 2);
    }
    for (let x = 0; x < W; x += t) {
      g.fillRect(x, 0, 2, H);
      hg.fillRect(x, 0, 2, H);
    }
    rg.fillStyle = '#4a4a4a';
    rg.fillRect(0, 0, W, H);
    // grime + soot towards the pavement
    const bot = g.createLinearGradient(0, H * 0.55, 0, H);
    bot.addColorStop(0, 'rgba(10,10,10,0)');
    bot.addColorStop(1, 'rgba(10,10,10,0.7)');
    g.fillStyle = bot;
    g.fillRect(0, H * 0.55, W, H * 0.45);
    for (let i = 0; i < 10; i++) blob(g, r() * W, r() * H, 60, 50, '#0a0a0a', 0.25);
    overlayGrain(g, W, H, 93, 0.25);
    return {
      map: toTex(col.c, true),
      normalMap: toTex(heightToNormal(hgt.c, 2.0), false),
      roughnessMap: toTex(rough.c, false),
      meters: [4, 2],
    };
  });
}

export function getBrickSet(): PbrSet {
  return cached('brick', () => {
    const W = 1024;
    const H = 512;
    const r = mulberry32(1900);
    const col = canvas(W, H);
    const hgt = canvas(W, H);
    const rough = canvas(W, H);
    const g = col.g;
    const hg = hgt.g;
    const rg = rough.g;
    g.fillStyle = '#3a3633';
    g.fillRect(0, 0, W, H);
    hg.fillStyle = '#404040';
    hg.fillRect(0, 0, W, H);
    rg.fillStyle = '#e0e0e0';
    rg.fillRect(0, 0, W, H);
    const bw = 64; // 0.25 m (4 m wide atlas)
    const bh = 18; // ~0.07 m (2 m tall)
    for (let row = 0; row * bh < H; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let x = -bw; x < W + bw; x += bw) {
        const v = r();
        const rr = 96 + v * 50;
        g.fillStyle = `rgb(${Math.round(rr)},${Math.round(rr * 0.48)},${Math.round(rr * 0.36)})`;
        g.fillRect(x + off + 2, row * bh + 2, bw - 4, bh - 4);
        hg.fillStyle = `rgb(${150 + Math.round(v * 30)},${150 + Math.round(v * 30)},${150 + Math.round(v * 30)})`;
        hg.fillRect(x + off + 2, row * bh + 2, bw - 4, bh - 4);
      }
    }
    overlayGrain(g, W, H, 101, 0.35);
    // soot & efflorescence
    for (let i = 0; i < 18; i++) blob(g, r() * W, r() * H, 60 + r() * 120, 40 + r() * 80, r() < 0.7 ? '#0c0a09' : '#c8c2b5', 0.2 + r() * 0.2);
    const bot = g.createLinearGradient(0, H * 0.6, 0, H);
    bot.addColorStop(0, 'rgba(5,5,5,0)');
    bot.addColorStop(1, 'rgba(5,5,5,0.6)');
    g.fillStyle = bot;
    g.fillRect(0, H * 0.6, W, H * 0.4);
    return {
      map: toTex(col.c, true),
      normalMap: toTex(heightToNormal(hgt.c, 3.0), false),
      roughnessMap: toTex(rough.c, false),
      meters: [4, 2],
    };
  });
}

/** Concrete pavement slabs (płyty chodnikowe 50×50) for sidewalks. */
export function getPavementSet(): PbrSet {
  return cached('pavement', () => {
    const S = 1024; // 2 m
    const r = mulberry32(5050);
    const col = canvas(S, S);
    const hgt = canvas(S, S);
    const rough = canvas(S, S);
    const g = col.g;
    const hg = hgt.g;
    const rg = rough.g;
    hg.fillStyle = '#808080';
    hg.fillRect(0, 0, S, S);
    const t = S / 4;
    for (let ty = 0; ty < 4; ty++) {
      for (let tx = 0; tx < 4; tx++) {
        const v = (r() - 0.5) * 18;
        g.fillStyle = `rgb(${84 + v},${86 + v},${88 + v})`;
        g.fillRect(tx * t, ty * t, t, t);
        rg.fillStyle = r() < 0.3 ? '#686868' : '#9a9a9a'; // some slabs wet
        rg.fillRect(tx * t, ty * t, t, t);
        if (r() < 0.25) crack(g, r, tx * t + r() * t, ty * t + r() * t, 12, 'rgba(10,10,10,0.7)', 1.5);
        if (r() < 0.15) {
          // sunk slab edge shadow
          g.fillStyle = 'rgba(0,0,0,0.25)';
          g.fillRect(tx * t, ty * t, t, 8);
        }
      }
    }
    overlayGrain(g, S, S, 111, 0.45);
    g.fillStyle = 'rgba(12,12,12,0.9)';
    hg.fillStyle = '#3a3a3a';
    for (let p = 0; p < S; p += t) {
      g.fillRect(p, 0, 4, S);
      g.fillRect(0, p, S, 4);
      hg.fillRect(p, 0, 4, S);
      hg.fillRect(0, p, S, 4);
    }
    // chewing gum dots & dirt
    for (let i = 0; i < 90; i++) {
      g.fillStyle = 'rgba(25,25,25,0.6)';
      g.beginPath();
      g.arc(r() * S, r() * S, 2 + r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 12; i++) blob(g, r() * S, r() * S, 60, 50, '#111', 0.2);
    return {
      map: toTex(col.c, true),
      normalMap: toTex(heightToNormal(hgt.c, 2.2), false),
      roughnessMap: toTex(rough.c, false),
      meters: [2, 2],
    };
  });
}

// ---------------------------------------------------------------------------------------------
// MASKS & DECALS
// ---------------------------------------------------------------------------------------------

/** Linear AO falloff: opaque black at v = 0 fading to transparent at v = 1 (alpha in the map). */
export function getAoGradient(): THREE.CanvasTexture {
  return cached('ao', () => {
    const { c, g } = canvas(4, 128);
    const grad = g.createLinearGradient(0, 128, 0, 0);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.35, 'rgba(0,0,0,0.45)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 128);
    const t = toTex(c, false, false);
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  });
}

/** Soft radial falloff (white centre → black edge) for additive light pools and glows. */
export function getRadialFalloff(): THREE.CanvasTexture {
  return cached('radial', () => {
    const { c, g } = canvas(128, 128);
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(200,200,200,1)');
    grad.addColorStop(0.6, 'rgba(70,70,70,1)');
    grad.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return toTex(c, true, false);
  });
}

/** Decal atlas, 4×4 cells of 256 px. Index → see DECAL constants. */
export const DECAL = {
  waterStain: 0,
  grime: 1,
  crack: 2,
  oil: 3,
  tagA: 4,
  tagB: 5,
  stickers: 6,
  notice: 7,
  noSmoking: 8,
  propaganda: 9,
  footprints: 10,
  rustDrip: 11,
  arrow4A: 12,
  hazard: 13,
  flyerGpu: 14,
  mold: 15,
} as const;

export function getDecalAtlas(): THREE.CanvasTexture {
  return cached('decals', () => {
    const S = 1024;
    const C = 256;
    const { c, g } = canvas(S, S);
    g.clearRect(0, 0, S, S);
    const r = mulberry32(4040);
    const cell = (i: number, draw: (x: number, y: number) => void) => {
      const x = (i % 4) * C;
      const y = Math.floor(i / 4) * C;
      g.save();
      g.beginPath();
      g.rect(x, y, C, C);
      g.clip();
      draw(x, y);
      g.restore();
    };
    cell(DECAL.waterStain, (x, y) => {
      for (let k = 0; k < 5; k++) {
        g.strokeStyle = `rgba(90,66,36,${0.25 + k * 0.08})`;
        g.lineWidth = 3 + k;
        g.beginPath();
        g.ellipse(x + 128 + (r() - 0.5) * 10, y + 128, 100 - k * 16, 80 - k * 12, r(), 0, Math.PI * 2);
        g.stroke();
      }
      blob(g, x + 128, y + 128, 100, 80, '#6b5434', 0.35);
    });
    cell(DECAL.grime, (x, y) => {
      for (let k = 0; k < 8; k++) blob(g, x + 60 + r() * 136, y + 60 + r() * 136, 40 + r() * 60, 30 + r() * 50, '#0b0907', 0.4);
    });
    cell(DECAL.crack, (x, y) => {
      for (let k = 0; k < 3; k++) crack(g, r, x + 128, y + 128, 30, 'rgba(10,8,6,0.85)', 2.2 - k * 0.5);
    });
    cell(DECAL.oil, (x, y) => {
      blob(g, x + 128, y + 128, 110, 90, '#030303', 0.8);
      blob(g, x + 90, y + 150, 40, 30, '#1a1030', 0.4);
    });
    const tag = (x: number, y: number, text: string, color: string, outline: string, rot: number) => {
      g.save();
      g.translate(x + 128, y + 128);
      g.rotate(rot);
      g.font = 'italic 900 64px Impact, "Arial Black", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 10;
      g.strokeStyle = outline;
      g.strokeText(text, 0, 0);
      g.fillStyle = color;
      g.fillText(text, 0, 0);
      // drips
      g.fillStyle = color;
      for (let k = 0; k < 6; k++) g.fillRect(-90 + r() * 180, 22, 3, 10 + r() * 30);
      g.restore();
    };
    cell(DECAL.tagA, (x, y) => tag(x, y, 'BLOK4', '#e879f9', '#1e0726', -0.12));
    cell(DECAL.tagB, (x, y) => tag(x, y, 'NO LAG', '#22d3ee', '#04161c', 0.08));
    cell(DECAL.stickers, (x, y) => {
      const cols = ['#facc15', '#f43f5e', '#38bdf8', '#a3e635', '#ffffff', '#fb923c'];
      for (let k = 0; k < 9; k++) {
        g.save();
        g.translate(x + 40 + r() * 176, y + 40 + r() * 176);
        g.rotate((r() - 0.5) * 0.8);
        g.fillStyle = cols[k % cols.length];
        const w = 40 + r() * 40;
        const h = 24 + r() * 30;
        if (r() < 0.4) {
          g.beginPath();
          g.arc(0, 0, h * 0.6, 0, Math.PI * 2);
          g.fill();
        } else g.fillRect(-w / 2, -h / 2, w, h);
        g.fillStyle = 'rgba(0,0,0,0.75)';
        g.font = 'bold 11px sans-serif';
        g.textAlign = 'center';
        g.fillText(['5G=?', 'PING', 'GG', 'LAN', '1080', 'PIONIZ.', 'XD', 'B4'][k % 8], 0, 4);
        g.restore();
      }
    });
    cell(DECAL.notice, (x, y) => {
      g.save();
      g.translate(x + 128, y + 128);
      g.rotate(-0.03);
      g.fillStyle = '#ece6d6';
      g.fillRect(-90, -115, 180, 230);
      g.fillStyle = '#1c1c1c';
      g.font = 'bold 20px serif';
      g.textAlign = 'center';
      g.fillText('OGŁOSZENIE', 0, -82);
      g.font = '11px serif';
      const lines = ['Administracja Spółdzielni', 'CyberBlok 4 informuje, że', 'w dniu 14.03.2031 nastąpi', 'PIONIZACJA LOKATORÓW.', 'Prosimy o wyłączenie', 'implantów i routerów.', '', 'Zarząd SM „Przyszłość”'];
      lines.forEach((l, i) => g.fillText(l, 0, -50 + i * 17));
      g.fillStyle = '#b91c1c';
      g.beginPath();
      g.arc(0, -112, 5, 0, Math.PI * 2);
      g.fill();
      // torn tear-off strips
      g.fillStyle = '#ece6d6';
      for (let k = 0; k < 7; k++) if (r() < 0.6) g.fillRect(-84 + k * 24, 116, 18, 30);
      g.restore();
    });
    cell(DECAL.noSmoking, (x, y) => {
      g.fillStyle = '#f5f5f5';
      g.fillRect(x + 48, y + 20, 160, 216);
      g.strokeStyle = '#dc2626';
      g.lineWidth = 14;
      g.beginPath();
      g.arc(x + 128, y + 100, 56, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#111';
      g.fillRect(x + 92, y + 94, 64, 14);
      g.fillStyle = '#f97316';
      g.fillRect(x + 156, y + 94, 10, 14);
      g.strokeStyle = '#dc2626';
      g.beginPath();
      g.moveTo(x + 88, y + 60);
      g.lineTo(x + 168, y + 140);
      g.stroke();
      g.fillStyle = '#111';
      g.font = 'bold 22px sans-serif';
      g.textAlign = 'center';
      g.fillText('ZAKAZ', x + 128, y + 190);
      g.fillText('PALENIA', x + 128, y + 216);
    });
    cell(DECAL.propaganda, (x, y) => {
      const gr = g.createLinearGradient(x, y, x, y + C);
      gr.addColorStop(0, '#0f172a');
      gr.addColorStop(1, '#7f1d1d');
      g.fillStyle = gr;
      g.fillRect(x + 28, y + 8, 200, 240);
      g.fillStyle = '#fde68a';
      g.beginPath();
      g.arc(x + 128, y + 96, 52, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#0f172a';
      g.fillRect(x + 118, y + 60, 20, 90);
      g.fillStyle = '#fef3c7';
      g.font = 'bold 30px Impact, sans-serif';
      g.textAlign = 'center';
      g.fillText('PIONIZACJA', x + 128, y + 192);
      g.font = '13px sans-serif';
      g.fillText('TO TWÓJ OBOWIĄZEK', x + 128, y + 216);
      g.fillText('— SM „PRZYSZŁOŚĆ” —', x + 128, y + 236);
    });
    cell(DECAL.footprints, (x, y) => {
      for (let k = 0; k < 6; k++) {
        const fx = x + 70 + (k % 2) * 60;
        const fy = y + 220 - k * 38;
        blob(g, fx, fy, 16, 26, '#0d0b08', 0.5);
      }
    });
    cell(DECAL.rustDrip, (x, y) => {
      for (let k = 0; k < 9; k++) {
        const sx = x + 60 + r() * 136;
        const gr = g.createLinearGradient(0, y + 10, 0, y + 240);
        gr.addColorStop(0, 'rgba(130,60,20,0.85)');
        gr.addColorStop(1, 'rgba(130,60,20,0)');
        g.fillStyle = gr;
        g.fillRect(sx, y + 10, 4 + r() * 8, 120 + r() * 110);
      }
    });
    cell(DECAL.arrow4A, (x, y) => {
      g.save();
      g.translate(x + 128, y + 128);
      g.rotate(0.04);
      g.fillStyle = 'rgba(250,204,21,0.9)';
      g.font = 'bold 60px "Arial Black", sans-serif';
      g.textAlign = 'center';
      g.fillText('4A', -30, 20);
      g.beginPath();
      g.moveTo(40, -10);
      g.lineTo(100, 10);
      g.lineTo(40, 30);
      g.closePath();
      g.fill();
      g.fillRect(10, 4, 40, 12);
      g.restore();
    });
    cell(DECAL.hazard, (x, y) => {
      g.fillStyle = '#facc15';
      g.beginPath();
      g.moveTo(x + 128, y + 30);
      g.lineTo(x + 228, y + 210);
      g.lineTo(x + 28, y + 210);
      g.closePath();
      g.fill();
      g.strokeStyle = '#111';
      g.lineWidth = 10;
      g.stroke();
      g.fillStyle = '#111';
      g.beginPath();
      g.moveTo(x + 136, y + 80);
      g.lineTo(x + 108, y + 140);
      g.lineTo(x + 130, y + 140);
      g.lineTo(x + 116, y + 190);
      g.lineTo(x + 152, y + 124);
      g.lineTo(x + 130, y + 124);
      g.closePath();
      g.fill();
    });
    cell(DECAL.flyerGpu, (x, y) => {
      g.save();
      g.translate(x + 128, y + 128);
      g.rotate(0.05);
      g.fillStyle = '#fef08a';
      g.fillRect(-80, -105, 160, 210);
      g.fillStyle = '#111';
      g.textAlign = 'center';
      g.font = 'bold 26px sans-serif';
      g.fillText('KUPIĘ', 0, -66);
      g.fillText('GPU', 0, -36);
      g.font = '12px sans-serif';
      g.fillText('każde, nawet spalone', 0, -10);
      g.fillText('płacę kredytami', 0, 8);
      g.font = 'bold 13px monospace';
      g.fillText('tel. 6O9-XXX-1O8', 0, 40);
      for (let k = 0; k < 6; k++) {
        g.save();
        g.translate(-70 + k * 28, 92);
        g.rotate(Math.PI / 2);
        g.font = '9px monospace';
        g.fillText('609-1080', 0, 0);
        g.restore();
      }
      g.restore();
    });
    cell(DECAL.mold, (x, y) => {
      for (let k = 0; k < 120; k++) {
        const a = r() * Math.PI * 2;
        const d = Math.pow(r(), 0.6) * 110;
        blob(g, x + 128 + Math.cos(a) * d, y + 128 + Math.sin(a) * d * 0.8, 4 + r() * 12, 4 + r() * 12, r() < 0.6 ? '#1d2a14' : '#0e130a', 0.5);
      }
    });
    const t = toTex(c, true, false);
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  });
}

/** Text sign texture (cached by label+colours). */
export function getSignTexture(label: string, fg: string, bg: string, w = 512, h = 128, font = 'bold 64px "Arial Black", sans-serif'): THREE.CanvasTexture {
  return cached(`sign_${label}_${fg}_${bg}_${w}_${h}`, () => {
    const { c, g } = canvas(w, h);
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const lines = label.split('\n');
    const lh = h / (lines.length + 0.2);
    lines.forEach((l, i) => g.fillText(l, w / 2, lh * (i + 0.6)));
    return toTex(c, true, false);
  });
}

/** Night skyline for the capsule's fake LED window panel (emissive). */
export function getSkylineScreen(): THREE.CanvasTexture {
  return cached('skyline', () => {
    const W = 512;
    const H = 256;
    const r = mulberry32(2077);
    const { c, g } = canvas(W, H);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0b0820');
    sky.addColorStop(0.6, '#3b1150');
    sky.addColorStop(1, '#f97316');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    // stars
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`;
      g.fillRect(r() * W, r() * H * 0.45, 1, 1);
    }
    // moon
    blob(g, 410, 60, 26, 26, '#fef3c7', 0.95);
    // far + near skyline layers
    for (const [layer, color, minH, maxH] of [
      [0, '#1b1030', 60, 130],
      [1, '#0c0716', 40, 190],
    ] as Array<[number, string, number, number]>) {
      let x = 0;
      while (x < W) {
        const bw = 18 + r() * 40;
        const bh = minH + r() * (maxH - minH);
        g.fillStyle = color;
        g.fillRect(x, H - bh, bw, bh);
        // windows
        for (let wy = H - bh + 6; wy < H - 4; wy += 7) {
          for (let wx = x + 3; wx < x + bw - 3; wx += 5) {
            if (r() < (layer ? 0.3 : 0.15)) {
              g.fillStyle = ['#fde68a', '#67e8f9', '#f0abfc'][Math.floor(r() * 3)];
              g.globalAlpha = layer ? 0.9 : 0.5;
              g.fillRect(wx, wy, 2, 3);
              g.globalAlpha = 1;
            }
          }
        }
        if (layer && r() < 0.25) {
          g.fillStyle = r() < 0.5 ? '#f472b6' : '#22d3ee';
          g.fillRect(x + 2, H - bh - 4, bw - 4, 3);
        }
        x += bw + (layer ? 2 : 6);
      }
    }
    // scanlines
    g.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
    return toTex(c, true, false);
  });
}

/** PRL-style patterned carpet ("dywan") for the capsule rug. */
export function getRugTexture(): THREE.CanvasTexture {
  return cached('rug', () => {
    const W = 512;
    const H = 352;
    const r = mulberry32(1983);
    const { c, g } = canvas(W, H);
    g.fillStyle = '#4a1418';
    g.fillRect(0, 0, W, H);
    // borders
    const border = (inset: number, color: string, wdt: number) => {
      g.strokeStyle = color;
      g.lineWidth = wdt;
      g.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
    };
    border(10, '#1d2a3a', 14);
    border(26, '#c49a5a', 4);
    border(36, '#1d2a3a', 8);
    // zig-zag band
    g.strokeStyle = '#b98a4c';
    g.lineWidth = 3;
    g.beginPath();
    for (let x = 46; x < W - 46; x += 12) {
      g.lineTo(x, 50 + ((x / 12) % 2) * 8);
    }
    g.stroke();
    g.beginPath();
    for (let x = 46; x < W - 46; x += 12) {
      g.lineTo(x, H - 50 - ((x / 12) % 2) * 8);
    }
    g.stroke();
    // central medallion
    const cx = W / 2;
    const cy = H / 2;
    for (let k = 5; k > 0; k--) {
      g.fillStyle = ['#1d2a3a', '#c49a5a', '#6b1d22', '#2f4a5a', '#d8c08a'][k - 1];
      g.beginPath();
      g.moveTo(cx, cy - k * 22);
      g.lineTo(cx + k * 34, cy);
      g.lineTo(cx, cy + k * 22);
      g.lineTo(cx - k * 34, cy);
      g.closePath();
      g.fill();
    }
    // corner motifs
    for (const [x, y] of [[90, 90], [W - 90, 90], [90, H - 90], [W - 90, H - 90]]) {
      g.fillStyle = '#c49a5a';
      g.beginPath();
      g.moveTo(x, y - 22);
      g.lineTo(x + 22, y);
      g.lineTo(x, y + 22);
      g.lineTo(x - 22, y);
      g.closePath();
      g.fill();
      g.fillStyle = '#1d2a3a';
      g.fillRect(x - 6, y - 6, 12, 12);
    }
    // wear & dirt
    overlayGrain(g, W, H, 121, 0.35);
    for (let i = 0; i < 8; i++) blob(g, r() * W, r() * H, 40 + r() * 80, 30 + r() * 60, '#120808', 0.3);
    blob(g, W * 0.5, H * 0.6, 140, 80, '#1a0c0c', 0.35);
    const t = toTex(c, true, false);
    return t;
  });
}
