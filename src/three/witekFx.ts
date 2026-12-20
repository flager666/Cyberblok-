import * as THREE from 'three';

/**
 * Shader effects for WITEK-OMEGA: the heavy cannon's laser, jet flames, the hull's glowing cracks
 * and dissolve (the transformation's morph and the death burn-out) and the arcs of energy that tie
 * the loose pieces to the core. Everything here is additive light except the surface patch, which
 * extends the GLB's own standard materials.
 */

// --- Small procedural textures (white, the alpha carries the shape) ---

/** An RGBA texture whose alpha is `fn(x, y)` with x and y running -1 → 1 across it. */
export function makeAlphaTexture(width: number, height: number, fn: (x: number, y: number) => number): THREE.DataTexture {
  const data = new Uint8Array(width * height * 4);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const x = ((i + 0.5) / width) * 2 - 1;
      const y = ((j + 0.5) / height) * 2 - 1;
      const a = Math.max(0, Math.min(1, fn(x, y)));
      const k = (j * width + i) * 4;
      data[k] = 255;
      data[k + 1] = 255;
      data[k + 2] = 255;
      data[k + 3] = Math.round(a * 255);
    }
  }
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** A long thin horizontal glint, for the lens streak across a charging or firing muzzle. */
export function createStreakTexture(): THREE.DataTexture {
  return makeAlphaTexture(128, 32, (x, y) => {
    const along = Math.exp(-x * x * 2.2);
    return along * Math.exp(-(y * y) / 0.06) + Math.exp(-(x * x + y * y) / 0.05) * 0.6;
  });
}

/** Targeting reticle: a ring broken at the diagonals, four ticks pointing in and a centre dot. */
export function createReticleTexture(): THREE.DataTexture {
  return makeAlphaTexture(128, 128, (x, y) => {
    const r = Math.hypot(x, y);
    const ang = Math.atan2(y, x);
    const ring = Math.exp(-(((r - 0.8) / 0.045) ** 2)) * (Math.abs(Math.sin(2 * ang)) < 0.8 ? 1 : 0);
    const tick =
      (Math.abs(x) < 0.035 && Math.abs(y) > 0.42 && Math.abs(y) < 0.66) ||
      (Math.abs(y) < 0.035 && Math.abs(x) > 0.42 && Math.abs(x) < 0.66)
        ? 1
        : 0;
    const dot = Math.exp(-((r / 0.08) ** 2));
    return Math.min(1, ring + tick * 0.9 + dot);
  });
}

/** A soft lumpy puff, for smoke and dust. */
export function createPuffTexture(): THREE.DataTexture {
  return makeAlphaTexture(64, 64, (x, y) => {
    const r = Math.hypot(x, y);
    if (r >= 1) return 0;
    const ang = Math.atan2(y, x);
    // a soft, slightly lumpy cloud: few, shallow lobes so a small puff never reads as a star
    const lump = 0.88 + 0.06 * Math.sin(ang * 3 + 1.3) + 0.04 * Math.sin(ang * 7 + 0.4);
    const k = Math.max(0, 1 - r / lump);
    const swirl = 0.85 + 0.15 * Math.sin(x * 9.1 + Math.sin(y * 7.3) * 2);
    return k * k * swirl * 0.85;
  });
}

// --- GLSL ---

/** Cheap 2D value noise (for the beam, sight, scorch and flames). */
const VALUE_NOISE_GLSL = /* glsl */ `
float wfx_hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float wfx_vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = wfx_hash(i);
  float b = wfx_hash(i + vec2(1.0, 0.0));
  float c = wfx_hash(i + vec2(0.0, 1.0));
  float d = wfx_hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
`;

/** 3D simplex noise (Ashima Arts / Ian McEwan, MIT), for the surface patterns on the hull. */
const SIMPLEX_GLSL = /* glsl */ `
vec3 wfx_mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 wfx_mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 wfx_permute(vec4 x) { return wfx_mod289(((x * 34.0) + 10.0) * x); }
vec4 wfx_taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float wfx_snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = wfx_mod289(i);
  vec4 p = wfx_permute(wfx_permute(wfx_permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0)) +
      i.y + vec4(0.0, i1.y, i2.y, 1.0)) +
      i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = wfx_taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

const STRIP_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/**
 * A unit strip lying flat on the deck: x runs -0.5 → 0.5 across, z runs 0 → 1 along it. uv.x goes
 * across, uv.y along (0 at the strip's origin).
 */
export function createStripGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 1, -0.5, 0, 1], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 2, 1, 0, 3, 2]);
  return geo;
}

function additiveShader(uniforms: Record<string, THREE.IUniform>, vertexShader: string, fragmentShader: string) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

/**
 * The cannon's beam: a white-hot core inside a red glow, energy streaming out along it, two strands
 * twisting round it and a bright head while it shoots out to `uFront`.
 */
export function createLaserBeamMaterial(): THREE.ShaderMaterial {
  return additiveShader(
    {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uFront: { value: 1 },
      uLength: { value: 40 },
      uCoreW: { value: 0.33 },
      uCore: { value: new THREE.Color(0xfff4f0) },
      uGlow: { value: new THREE.Color(0xff2a1a) },
    },
    STRIP_VERTEX,
    /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uFront;
uniform float uLength;
uniform float uCoreW;
uniform vec3 uCore;
uniform vec3 uGlow;
varying vec2 vUv;
${VALUE_NOISE_GLSL}
void main() {
  float a = (vUv.x - 0.5) * 2.0;
  float aa = abs(a);
  float s = vUv.y * uLength;
  float t = uTime;
  float n1 = wfx_vnoise(vec2(s * 0.9 - t * 46.0, a * 2.5));
  float n2 = wfx_vnoise(vec2(s * 2.3 - t * 71.0, a * 6.0 + 4.0));
  float energy = 0.6 + 0.4 * (n1 * 0.6 + n2 * 0.4);
  float pulse = 0.85 + 0.15 * sin(s * 1.7 - t * 60.0);
  float w = uCoreW;
  float core = exp(-pow(aa / (w * 0.42), 2.0));
  float inner = exp(-pow(aa / w, 2.0));
  float glow = exp(-pow(aa / 0.62, 2.0)) * 0.5 + exp(-aa * 3.2) * 0.22;
  float tw = sin(s * 1.25 - t * 24.0);
  float h1 = exp(-pow((a - tw * w * 0.95) / (w * 0.12), 2.0));
  float h2 = exp(-pow((a + tw * w * 0.95) / (w * 0.12), 2.0));
  float strands = (h1 + h2) * 0.5;
  float past = smoothstep(uFront, uFront - 0.015, vUv.y);
  float head = exp(-pow((vUv.y - uFront) / 0.012, 2.0)) * step(uFront, 0.999);
  float ends = smoothstep(1.0, 0.8, vUv.y) * smoothstep(0.0, 0.004, vUv.y);
  vec3 col = uCore * core * 1.6
    + mix(uGlow, uCore, 0.45) * inner * energy * pulse
    + uGlow * glow * energy
    + uGlow * strands * 0.9;
  col += uCore * head * inner * 2.0;
  col *= 0.92 + 0.08 * sin(t * 140.0 + s * 3.0);
  gl_FragColor = vec4(col * uIntensity * past * ends, 1.0);
}
`
  );
}

/**
 * The laser sight drawn while the cannon aims: dashes running out of the muzzle and a scan pulse
 * while it tracks (`uLocked` 0), a solid hot line once it has locked (1).
 */
export function createLaserSightMaterial(): THREE.ShaderMaterial {
  return additiveShader(
    {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uLocked: { value: 0 },
      uLength: { value: 40 },
      uColor: { value: new THREE.Color(0xff2424) },
    },
    STRIP_VERTEX,
    /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uLocked;
uniform float uLength;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  float a = abs(vUv.x - 0.5) * 2.0;
  float s = vUv.y * uLength;
  float line = exp(-a * a * 7.0);
  float core = exp(-a * a * 55.0);
  float ph = fract(s * 0.55 - uTime * 3.2);
  float dash = smoothstep(0.3, 0.42, ph) * smoothstep(1.0, 0.88, ph);
  float pattern = mix(0.3 + 0.7 * dash, 1.0, uLocked);
  float scan = exp(-pow(fract(s * 0.045 - uTime * 0.85) - 0.5, 2.0) * 70.0) * (1.0 - uLocked);
  float ends = smoothstep(1.0, 0.72, vUv.y) * smoothstep(0.0, 0.006, vUv.y);
  vec3 col = uColor * line * pattern
    + vec3(1.0, 0.86, 0.84) * core * pattern * (0.55 + 0.45 * uLocked)
    + uColor * scan * line * 1.4;
  gl_FragColor = vec4(col * uIntensity * ends, 1.0);
}
`
  );
}

/** The line the beam burned into the deck: embers along a glowing band, cooling with `uHeat`. */
export function createScorchMaterial(): THREE.ShaderMaterial {
  const mat = additiveShader(
    {
      uTime: { value: 0 },
      uHeat: { value: 0 },
      uLength: { value: 40 },
    },
    STRIP_VERTEX,
    /* glsl */ `
uniform float uTime;
uniform float uHeat;
uniform float uLength;
varying vec2 vUv;
${VALUE_NOISE_GLSL}
void main() {
  float a = abs(vUv.x - 0.5) * 2.0;
  float s = vUv.y * uLength;
  float n = wfx_vnoise(vec2(s * 1.3, a * 3.0 + 1.0)) * 0.6 + wfx_vnoise(vec2(s * 4.1, a * 7.0)) * 0.4;
  float band = exp(-pow(a / (0.3 + 0.18 * n), 2.0));
  float embers = smoothstep(0.62, 0.9, n) * exp(-a * a * 6.0);
  float h = uHeat;
  vec3 hot = vec3(1.0, 0.5, 0.14);
  vec3 dim = vec3(0.55, 0.06, 0.02);
  vec3 col = mix(dim, hot, clamp(h * 1.2 - 0.2 + embers * 0.5, 0.0, 1.0)) * band * (0.45 + 0.55 * n) * h;
  col += vec3(1.0, 0.78, 0.45) * embers * h * h * (0.7 + 0.3 * sin(uTime * 20.0 + s * 9.0));
  float ends = smoothstep(1.0, 0.75, vUv.y) * smoothstep(0.0, 0.02, vUv.y);
  gl_FragColor = vec4(col * ends, 1.0);
}
`
  );
  mat.depthTest = true;
  return mat;
}

/** A flash over the whole screen (clip-space quad): `uAmount` of `uColor` added on top. */
export function createScreenFlash(): THREE.Mesh {
  const mat = additiveShader(
    { uAmount: { value: 0 }, uColor: { value: new THREE.Color(0xffd6d0) } },
    /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    /* glsl */ `
uniform float uAmount;
uniform vec3 uColor;
void main() { gl_FragColor = vec4(uColor * uAmount, 1.0); }
`
  );
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 999;
  mesh.visible = false;
  return mesh;
}

// --- Jet flames ---

/** Flame quad: z 0 → 1 from the nozzle to the tip, turned about its axis to face the camera. */
function createFlameGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 1, -0.5, 0, 1], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 2, 1, 0, 3, 2]);
  // the shader places the vertices itself; a generous box keeps the flame from being culled
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0.5), 1.5);
  return geo;
}

let sharedFlameGeometry: THREE.BufferGeometry | null = null;

export interface JetFlameColors {
  hot: number;
  mid: number;
  cool: number;
}

export const JET_ORANGE: JetFlameColors = { hot: 0xfff6e0, mid: 0xffa040, cool: 0xd8320c };
export const JET_BLUE: JetFlameColors = { hot: 0xf0fbff, mid: 0x7cc8ff, cool: 0x2a4bd8 };

function createFlameMaterial(colors: JetFlameColors, seed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uThrottle: { value: 1 },
      uSeed: { value: seed },
      uHot: { value: new THREE.Color(colors.hot) },
      uMid: { value: new THREE.Color(colors.mid) },
      uCool: { value: new THREE.Color(colors.cool) },
    },
    vertexShader: /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 origin = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 axisW = (modelMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz;
  float len = length(axisW);
  vec3 axis = axisW / max(len, 1e-5);
  float width = length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
  vec3 toCam = normalize(cameraPosition - origin);
  vec3 side = cross(axis, toCam);
  float sl = length(side);
  side = sl > 1e-4 ? side / sl : vec3(1.0, 0.0, 0.0);
  vec3 p = origin + axis * (position.z * len) + side * (position.x * width);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`,
    fragmentShader: /* glsl */ `
uniform float uTime;
uniform float uThrottle;
uniform float uSeed;
uniform vec3 uHot;
uniform vec3 uMid;
uniform vec3 uCool;
varying vec2 vUv;
${VALUE_NOISE_GLSL}
void main() {
  float u = vUv.x * 2.0 - 1.0;
  float v = vUv.y;
  float t = uTime;
  float n1 = wfx_vnoise(vec2(u * 3.0 + uSeed, v * 6.0 - t * 16.0));
  float n2 = wfx_vnoise(vec2(u * 7.0 - uSeed, v * 13.0 - t * 27.0));
  float n = n1 * 0.65 + n2 * 0.35;
  float w = mix(0.9, 0.12, pow(v, 0.75)) * (0.85 + 0.3 * n);
  float body = 1.0 - smoothstep(w * 0.35, w, abs(u));
  float fade = pow(max(0.0, 1.0 - v), 1.4) * smoothstep(0.0, 0.05, v);
  float coreW = w * 0.33;
  float core = exp(-(u * u) / (coreW * coreW)) * (1.0 - smoothstep(0.05, 0.6, v));
  float diamonds = (0.5 + 0.5 * cos(v * 42.0 - t * 3.0)) * exp(-v * 3.0) * smoothstep(0.55, 1.0, uThrottle)
    * exp(-(u * u) / (coreW * coreW * 1.6));
  float heat = clamp(core + diamonds * 0.6, 0.0, 1.0);
  float a = body * fade * (0.55 + 0.6 * n);
  vec3 col = mix(uCool, uMid, clamp(a * 1.6, 0.0, 1.0));
  col = mix(col, uHot, heat);
  float bright = (0.35 + 0.85 * uThrottle) * (a + heat * 0.9);
  gl_FragColor = vec4(col * bright, 1.0);
}
`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

/**
 * A jet: a flame streaming along the group's +Z out of the nozzle at its origin, with a glow on the
 * nozzle. `throttle` 0 puts it out; 1 is full thrust.
 */
export class JetFlame {
  readonly root = new THREE.Group();
  throttle = 0;
  private readonly flame: THREE.Mesh;
  private readonly glow: THREE.Sprite;
  private readonly material: THREE.ShaderMaterial;
  private readonly seed: number;

  constructor(
    private readonly radius: number,
    private readonly length: number,
    colors: JetFlameColors,
    glowTex: THREE.Texture,
    seed = Math.random() * 10
  ) {
    this.seed = seed;
    sharedFlameGeometry ??= createFlameGeometry();
    this.material = createFlameMaterial(colors, seed);
    this.flame = new THREE.Mesh(sharedFlameGeometry, this.material);
    this.flame.userData.sharedGlbGeometry = true;
    this.flame.renderOrder = 3;
    this.flame.frustumCulled = false;
    this.glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: colors.mid,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.glow.renderOrder = 3;
    this.root.add(this.flame, this.glow);
    this.root.visible = false;
  }

  update(elapsed: number) {
    const th = this.throttle;
    this.root.visible = th > 0.02;
    if (!this.root.visible) return;
    const flick = 0.9 + 0.1 * Math.sin(elapsed * 57 + this.seed * 7) + 0.05 * Math.sin(elapsed * 131 + this.seed);
    const lenK = (0.22 + 0.78 * Math.min(1.3, th)) * flick;
    this.flame.scale.set(this.radius * 2 * (0.75 + 0.25 * Math.min(1, th)), 1, this.length * lenK);
    this.material.uniforms.uThrottle.value = Math.min(1, th);
    this.material.uniforms.uTime.value = elapsed % 100;
    this.glow.scale.setScalar(this.radius * (2.4 + 2.2 * Math.min(1, th)) * flick);
    this.glow.material.opacity = Math.min(1, 0.25 + 0.75 * th);
  }

  dispose() {
    this.material.dispose();
    this.glow.material.dispose();
  }
}

// --- Surface patch: glowing cracks and dissolve on the GLB's standard materials ---

export interface SurfaceFx {
  /** 0 solid → 1 gone; the surface eats away along noise with a glowing edge */
  uDissolve: THREE.IUniform<number>;
  uEdgeColor: THREE.IUniform<THREE.Color>;
  uEdgeWidth: THREE.IUniform<number>;
  /** 0..1 glowing cracks across the plating */
  uCrack: THREE.IUniform<number>;
  uCrackColor: THREE.IUniform<THREE.Color>;
  uFxTime: THREE.IUniform<number>;
  /** noise frequency in the mesh's own units */
  uNoiseScale: THREE.IUniform<number>;
}

/**
 * Adds dissolve and crack glow to a standard material (in place). Each material keeps its own
 * values; all patched materials share one shader program per material setup.
 */
export function applySurfaceFx(mat: THREE.MeshStandardMaterial, noiseScale: number): SurfaceFx {
  const existing = mat.userData.surfaceFx as SurfaceFx | undefined;
  if (existing) {
    existing.uNoiseScale.value = noiseScale;
    return existing;
  }
  const fx: SurfaceFx = {
    uDissolve: { value: 0 },
    uEdgeColor: { value: new THREE.Color(0xf0abfc) },
    uEdgeWidth: { value: 0.09 },
    uCrack: { value: 0 },
    uCrackColor: { value: new THREE.Color(0xff8a3d) },
    uFxTime: { value: 0 },
    uNoiseScale: { value: noiseScale },
  };
  mat.userData.surfaceFx = fx;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, fx);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFxPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFxPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vFxPos;
uniform float uDissolve;
uniform vec3 uEdgeColor;
uniform float uEdgeWidth;
uniform float uCrack;
uniform vec3 uCrackColor;
uniform float uFxTime;
uniform float uNoiseScale;
${SIMPLEX_GLSL}`
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
float fxN = 1.0;
if (uDissolve > 0.0) {
  fxN = wfx_snoise(vFxPos * uNoiseScale) * 0.5 + 0.5;
  if (fxN < uDissolve * 1.02) discard;
}`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
if (uDissolve > 0.0) {
  float fxEdge = 1.0 - smoothstep(0.0, uEdgeWidth, fxN - uDissolve * 1.02);
  totalEmissiveRadiance += uEdgeColor * fxEdge * 3.5;
}
if (uCrack > 0.0) {
  float fxC = abs(wfx_snoise(vFxPos * uNoiseScale * 0.7 + vec3(7.1, 3.3, 1.7)));
  float fxLine = 1.0 - smoothstep(0.0, 0.035 + 0.09 * uCrack, fxC);
  float fxPulse = 0.75 + 0.25 * sin(uFxTime * 26.0 + vFxPos.y * uNoiseScale * 0.9);
  totalEmissiveRadiance += uCrackColor * fxLine * uCrack * 2.6 * fxPulse;
}`
      );
  };
  mat.customProgramCacheKey = () => 'witek-surface-fx-1';
  mat.needsUpdate = true;
  return fx;
}

// --- Lightning arcs ---

/**
 * Up to `count` jagged bolts of light drawn as camera-facing ribbons, re-shaped every frame. Set
 * each with `setBolt` (brightness 0 hides it), then `commit`.
 */
export class ArcBolts {
  readonly mesh: THREE.Mesh;
  private readonly positions: Float32Array;
  private readonly bright: Float32Array;
  private readonly geo: THREE.BufferGeometry;
  private readonly segs: number;
  private readonly material: THREE.ShaderMaterial;
  private readonly pts: THREE.Vector3[];

  constructor(
    readonly count: number,
    segs = 10,
    color = 0xd8b4fe
  ) {
    this.segs = segs;
    const verts = count * (segs + 1) * 2;
    this.positions = new Float32Array(verts * 3);
    this.bright = new Float32Array(verts);
    const uvs = new Float32Array(verts * 2);
    const index: number[] = [];
    for (let b = 0; b < count; b++) {
      for (let j = 0; j <= segs; j++) {
        const v = (b * (segs + 1) + j) * 2;
        uvs.set([0, j / segs, 1, j / segs], v * 2);
        if (j < segs) index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geo.setAttribute('aBright', new THREE.BufferAttribute(this.bright, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setIndex(index);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) } },
      vertexShader: /* glsl */ `
attribute float aBright;
varying vec2 vUv;
varying float vBright;
void main() {
  vUv = uv;
  vBright = aBright;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,
      fragmentShader: /* glsl */ `
uniform vec3 uColor;
varying vec2 vUv;
varying float vBright;
void main() {
  float a = abs(vUv.x - 0.5) * 2.0;
  float core = exp(-a * a * 20.0);
  float glow = exp(-a * a * 3.0);
  vec3 col = mix(uColor, vec3(1.0), core) * (core * 1.2 + glow * 0.45);
  gl_FragColor = vec4(col * vBright, 1.0);
}
`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.mesh = new THREE.Mesh(this.geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.pts = Array.from({ length: segs + 1 }, () => new THREE.Vector3());
  }

  /**
   * Bolt `i` from `a` to `b` (world), `amp` of jaggedness, `width` across, `k` brightness. `seed`
   * picks the shape: change it a few times a second for the crackle.
   */
  setBolt(i: number, a: THREE.Vector3, b: THREE.Vector3, k: number, width: number, amp: number, seed: number, camPos: THREE.Vector3) {
    const segs = this.segs;
    const base = i * (segs + 1) * 2;
    if (k <= 0.001) {
      for (let j = 0; j <= segs; j++) {
        this.bright[base + j * 2] = 0;
        this.bright[base + j * 2 + 1] = 0;
      }
      return;
    }
    dir.subVectors(b, a);
    const len = dir.length();
    if (len < 1e-4) return;
    dir.divideScalar(len);
    perpA.set(0, 1, 0).cross(dir);
    if (perpA.lengthSq() < 1e-6) perpA.set(1, 0, 0).cross(dir);
    perpA.normalize();
    perpB.crossVectors(dir, perpA).normalize();
    for (let j = 0; j <= segs; j++) {
      const f = j / segs;
      const taper = Math.sin(Math.PI * f);
      const r1 = hash(seed * 13.1 + j * 7.7 + i * 3.3) * 2 - 1;
      const r2 = hash(seed * 5.9 + j * 11.3 + i * 1.7) * 2 - 1;
      this.pts[j]
        .copy(a)
        .addScaledVector(dir, len * f)
        .addScaledVector(perpA, r1 * amp * taper)
        .addScaledVector(perpB, r2 * amp * taper * 0.6);
    }
    for (let j = 0; j <= segs; j++) {
      const p = this.pts[j];
      const prev = this.pts[Math.max(0, j - 1)];
      const next = this.pts[Math.min(segs, j + 1)];
      seg.subVectors(next, prev).normalize();
      toCam.subVectors(camPos, p).normalize();
      side.crossVectors(seg, toCam);
      if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
      side.normalize().multiplyScalar(width * (0.55 + 0.45 * Math.sin(Math.PI * (j / segs) + 0.4)));
      const v = base + j * 2;
      this.positions.set([p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z], v * 3);
      const flick = 0.8 + 0.2 * hash(seed + j * 0.37);
      this.bright[v] = k * flick;
      this.bright[v + 1] = k * flick;
    }
  }

  commit() {
    (this.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.getAttribute('aBright') as THREE.BufferAttribute).needsUpdate = true;
  }

  hideAll() {
    this.bright.fill(0);
    (this.geo.getAttribute('aBright') as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose() {
    this.geo.dispose();
    this.material.dispose();
  }
}

const dir = new THREE.Vector3();
const perpA = new THREE.Vector3();
const perpB = new THREE.Vector3();
const seg = new THREE.Vector3();
const toCam = new THREE.Vector3();
const side = new THREE.Vector3();

/** Deterministic 0..1 hash. */
export function hash(x: number): number {
  const s = Math.sin(x * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
