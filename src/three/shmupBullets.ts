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
 * use the comet texture and stretch behind the shot as its trail. For enemy balls `glow` is the
 * opaque rim: the same sphere a little bigger, drawn from the inside.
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

export type EnemyBulletKind = 'enemy_orb' | 'enemy_needle' | 'boss_plasma';

/**
 * Enemy shots are solid matte balls with a crisp rim and no glow, so a dense volley stays readable:
 * orange ones can be shot down, dark violet ones cannot. The two also differ in brightness (a light
 * ball in a dark rim, a dark ball in a light rim), so telling them apart does not hang on hue.
 */
export const ENEMY_BALL: Record<EnemyBulletKind, { body: number; rim: number; radius: number }> = {
  enemy_orb: { body: 0xff9d3c, rim: 0x2a0f04, radius: 6.5 },
  enemy_needle: { body: 0x3b1a63, rim: 0xf4eaff, radius: 5.8 },
  boss_plasma: { body: 0x3b1a63, rim: 0xf4eaff, radius: 7.1 },
};

/**
 * The flash that warns of a shot, in the colour of the ball about to leave. The violet is a light
 * one of the same hue: the flash is added onto the picture, where the ball's own would not show.
 */
export const WARNING_COLORS = { orb: 0xff9d3c, needle: 0x9d5cff, plasma: 0x9d5cff } as const;

/** The pale middle of an orange ball, facing the camera. */
export const ORB_HIGHLIGHT = 0xffe6cc;

/** Balls are drawn this much bigger than their hit circle: still well short of touching the ship's own. */
export const ENEMY_BALL_SCALE = 1.2;

/** How far the rim stands out around an enemy ball, in world units. */
export const ENEMY_RIM = 0.05;

export function isEnemyBullet(kind: ShmupBulletKind): kind is EnemyBulletKind {
  return kind in ENEMY_BALL;
}

/** Old flat colours of each kind (also their glow colour); the cores are a white-hot version.
 *  For enemy balls these are the darker and the brightest colour on them. */
export const BULLET_GLOW_COLORS: Record<ShmupBulletKind, number> = {
  vulcan: 0xfb923c,
  laser: 0x38bdf8,
  missile: 0x4ade80,
  enemy_orb: ENEMY_BALL.enemy_orb.rim,
  enemy_needle: ENEMY_BALL.enemy_needle.body,
  boss_plasma: ENEMY_BALL.boss_plasma.body,
};

export const BULLET_CORE_COLORS: Record<ShmupBulletKind, number> = {
  vulcan: 0xffe2c2,
  laser: 0xe0f7ff,
  missile: 0xdcffe8,
  enemy_orb: ORB_HIGHLIGHT,
  enemy_needle: ENEMY_BALL.enemy_needle.rim,
  boss_plasma: ENEMY_BALL.boss_plasma.rim,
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
    case 'enemy_orb':
    case 'enemy_needle':
    case 'boss_plasma': {
      // About as big as what really hits; a needle is drawn out along its flight.
      const ball = ENEMY_BALL[kind];
      const d = 2 * ball.radius * PX * ENEMY_BALL_SCALE;
      const w = kind === 'enemy_needle' ? d * 0.76 : d;
      const len = kind === 'enemy_needle' ? d * 1.6 : d;
      return {
        yaw,
        y: 0.52,
        core: { w, h: w, len, color: ball.body },
        glow: { w: w + 2 * ENEMY_RIM, len: len + 2 * ENEMY_RIM, back: 0, color: ball.rim },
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

/** A flat disc with a crisp edge: where an enemy ball is over the floor. */
export function createDiscTexture(): THREE.CanvasTexture {
  return alphaTexture(64, 64, (u, t) => (0.96 - Math.hypot(u, t * 2 - 1)) * 16);
}

/** A unit sphere shaded in its vertex colours, lit from above: matte whatever the scene's lights do. */
export function createMatteBallGeometry(): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(0.5, 16, 12);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = 0.62 + 0.38 * THREE.MathUtils.smoothstep(pos.getY(i), -0.35, 0.42);
    colors.fill(k, i * 3, i * 3 + 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** Opaque material of the enemy balls: orange ones get a pale middle on the side facing the camera. */
export function createEnemyBallMaterial(): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, fog: false, toneMapped: false });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHighlight = { value: new THREE.Color(ORB_HIGHLIGHT) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vFacing;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFacing = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal).z;'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFacing;\nuniform vec3 uHighlight;')
      .replace(
        '#include <color_fragment>',
        // (violet has next to no red in linear light, so it stays dark)
        '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, uHighlight, smoothstep(0.78, 0.94, vFacing) * step(0.3, diffuseColor.r));'
      );
  };
  return mat;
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
