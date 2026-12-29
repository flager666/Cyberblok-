import * as THREE from 'three';
import { scaleHex } from './shmupBackdrop';

/** Pixels → world units, the same as Cyberspace3DViewport's SCALE. */
const PX = 1 / 34;

export type ShmupBulletKind =
  | 'vulcan'
  | 'laser'
  | 'missile'
  | 'enemy_orb'
  | 'enemy_needle'
  | 'boss_plasma';

/**
 * How one bullet is drawn: a bright core (a unit sphere scaled to w × h × len, so an elongated
 * tracer for player shots) and an additive glow quad lying flat on the play plane. Player glows
 * use the comet texture and stretch behind the shot as its trail; enemy glows are round halos
 * pulled a little back along the flight so the direction reads.
 *
 * Lengths are world units. `yaw` follows the viewport's convention (atan2(vx, vy)): local +Z points
 * along the flight, and the glow's centre sits `back` units behind the bullet.
 */
export interface BulletLook {
  yaw: number;
  /** Height of the core above the world origin; the glow lies just below it. */
  y: number;
  core: { w: number; h: number; len: number; color: number };
  glow: { w: number; len: number; back: number; color: number };
}

/**
 * Where the comet texture's bright head sits, as a fraction of the quad's length measured from its
 * centre toward the front: offsetting the quad back by this much puts the head on the bullet.
 */
export const COMET_HEAD_OFFSET = 0.32;

/** Old flat colours of each kind (also their glow colour); the cores are a white-hot version. */
export const BULLET_GLOW_COLORS: Record<ShmupBulletKind, number> = {
  vulcan: 0xfb923c,
  laser: 0x38bdf8,
  missile: 0x4ade80,
  enemy_orb: 0xfb923c,
  enemy_needle: 0xf472b6,
  boss_plasma: 0xfef08a,
};

export const BULLET_CORE_COLORS: Record<ShmupBulletKind, number> = {
  vulcan: 0xffe2c2,
  laser: 0xe0f7ff,
  missile: 0xdcffe8,
  enemy_orb: 0xffe6cc,
  enemy_needle: 0xffe2f2,
  boss_plasma: 0xfff6c8,
};

/** A trail spans this much of the shot's recent flight, capped so slow shots keep a stub and fast ones stay tidy. */
function trailLength(speedPx: number, base: number, seconds: number, max: number): number {
  return Math.min(max, base + speedPx * PX * seconds);
}

export function bulletLook(
  kind: ShmupBulletKind,
  vx: number,
  vy: number,
  elapsed: number,
  id: number
): BulletLook {
  const speed = Math.hypot(vx, vy);
  const yaw = speed > 1e-3 ? Math.atan2(vx, vy) : 0;
  const glowHex = BULLET_GLOW_COLORS[kind];
  const coreHex = BULLET_CORE_COLORS[kind];

  switch (kind) {
    case 'vulcan': {
      const len = trailLength(speed, 0.55, 0.045, 2.2);
      return {
        yaw,
        y: 0.48,
        core: { w: 0.2, h: 0.18, len: 0.7, color: coreHex },
        glow: { w: 0.8, len, back: len * COMET_HEAD_OFFSET, color: glowHex },
      };
    }
    case 'laser': {
      const len = trailLength(speed, 0.9, 0.06, 2.8);
      return {
        yaw,
        y: 0.48,
        core: { w: 0.13, h: 0.12, len: 1.5, color: coreHex },
        glow: { w: 0.72, len, back: len * COMET_HEAD_OFFSET, color: glowHex },
      };
    }
    case 'missile': {
      // Exhaust plume: long and flickering, as the rocket's motor sputters.
      const flicker = 0.85 + 0.15 * Math.sin(elapsed * 40 + id * 1.7);
      const len = trailLength(speed, 0.6, 0.08, 2.1) * flicker;
      return {
        yaw,
        y: 0.48,
        core: { w: 0.22, h: 0.22, len: 0.52, color: coreHex },
        glow: { w: 0.66, len, back: len * COMET_HEAD_OFFSET, color: scaleHex(glowHex, flicker) },
      };
    }
    case 'enemy_orb': {
      const pulse = 1 + 0.12 * Math.sin(elapsed * 12 + id);
      const w = 1.0 * pulse;
      const len = w + trailLength(speed, 0, 0.03, 0.5);
      return {
        yaw,
        y: 0.52,
        core: { w: 0.32, h: 0.3, len: 0.32, color: coreHex },
        glow: { w, len, back: (len - w) * 0.5, color: glowHex },
      };
    }
    case 'enemy_needle': {
      const pulse = 1 + 0.1 * Math.sin(elapsed * 14 + id);
      const w = 0.78 * pulse;
      const len = w * 1.4 + trailLength(speed, 0, 0.03, 0.5);
      return {
        yaw,
        y: 0.52,
        core: { w: 0.16, h: 0.15, len: 0.56, color: coreHex },
        glow: { w, len, back: (len - w) * 0.5, color: glowHex },
      };
    }
    case 'boss_plasma': {
      // A boiling ball: the core wobbles and the halo throbs faster than the small orbs.
      const boil = Math.sin(elapsed * 20 + id * 2.3);
      const pulse = 1 + 0.14 * Math.sin(elapsed * 16 + id);
      const w = 1.35 * pulse;
      const len = w + trailLength(speed, 0, 0.03, 0.5);
      return {
        yaw,
        y: 0.52,
        core: { w: 0.44 * (1 + 0.08 * boil), h: 0.4, len: 0.44 * (1 - 0.08 * boil), color: coreHex },
        glow: { w, len, back: (len - w) * 0.5, color: glowHex },
      };
    }
  }
}

function alphaTexture(
  width: number,
  height: number,
  alpha: (u: number, t: number) => number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);
  for (let row = 0; row < height; row++) {
    const t = (row + 0.5) / height;
    for (let col = 0; col < width; col++) {
      const u = ((col + 0.5) / width) * 2 - 1;
      const a = Math.max(0, Math.min(1, alpha(u, t)));
      const i = (row * width + col) * 4;
      img.data[i] = 255;
      img.data[i + 1] = 255;
      img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * A comet: a bright head near the canvas bottom fading into a narrowing tail toward the top.
 * On `createGlowQuadGeometry` the canvas bottom is local +Z (the front of the shot).
 */
export function createCometTexture(): THREE.CanvasTexture {
  const head = 0.5 + COMET_HEAD_OFFSET; // canvas rows run top (tail) → bottom (front)
  return alphaTexture(64, 256, (u, t) => {
    // Tail fades evenly toward its end; the front edge rounds off quickly past the head.
    const along = t < head ? Math.pow(t / head, 1.15) : 1 - Math.pow((t - head) / (1 - head), 2);
    const halfW = Math.min(1, 0.35 + 0.65 * (t / head));
    const across = Math.exp(-((u / halfW) ** 2) * 1.8);
    // Hotter, narrower streak down the middle of the plume.
    const streak = Math.exp(-((u / (halfW * 0.4)) ** 2) * 2.5);
    return along * Math.min(1, across * 0.8 + streak * 0.6);
  });
}

/** A round halo: a solid bright middle with a soft falloff to the rim. */
export function createGlowTexture(): THREE.CanvasTexture {
  return alphaTexture(64, 64, (u, t) => {
    const v = t * 2 - 1;
    const r = Math.hypot(u, v);
    if (r >= 1) return 0;
    if (r < 0.3) return 1;
    return Math.pow((1 - r) / 0.7, 1.7);
  });
}

/** A thin bright ring with soft edges, for shockwaves and charging telegraphs. */
export function createRingTexture(): THREE.CanvasTexture {
  return alphaTexture(128, 128, (u, t) => {
    const v = t * 2 - 1;
    const r = Math.hypot(u, v);
    const d = (r - 0.82) / 0.1;
    return Math.exp(-d * d) + (r < 0.82 ? 0.12 * (r / 0.82) ** 3 : 0);
  });
}

/**
 * Danger lane for a mech dash: bright long edges and a faint fill, with chevrons along the length
 * (the texture's u axis) so the strip reads as "something will sweep through here".
 */
export function createLaneTexture(): THREE.CanvasTexture {
  return alphaTexture(256, 64, (u, t) => {
    const v = t * 2 - 1;
    const edge = Math.exp(-(((Math.abs(v) - 0.9) / 0.07) ** 2));
    const x = (u + 1) * 4; // four chevrons along the lane
    const chevron = Math.abs(((x + Math.abs(v) * 0.5) % 1) - 0.5) < 0.12 ? 0.35 : 0;
    return Math.min(1, edge + 0.14 + chevron * (1 - Math.abs(v)));
  });
}

/** The spot of the ship that takes hits: a bright dot in a thin dark-edged ring. */
export function createHitMarkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const disc = (r: number, style: string) => {
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.arc(32, 32, r, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(4,12,18,0.75)';
  ctx.beginPath();
  ctx.arc(32, 32, 25, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#7df9ff';
  ctx.stroke();
  disc(12, 'rgba(4,12,18,0.75)');
  disc(9, '#ffffff');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A unit quad lying flat on the XZ plane (normal +Y); texture top → -Z, bottom → +Z. */
export function createGlowQuadGeometry(): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function createGlowMaterial(map: THREE.Texture): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    map,
    color: 0xffffff,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}
