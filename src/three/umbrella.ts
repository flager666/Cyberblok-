import * as THREE from 'three';

/** How much of somebody is left out of the picture, 0 to 1. */
export interface Veil {
  value: number;
}

/** Fragment shader of a thing that can thin out, pixel by pixel: it stays in the opaque pass and needs no sorting. */
export const VEIL_HEAD = '#include <common>\nuniform float uVeil;';
export const VEIL_TEST = `#include <clipping_planes_fragment>
if (uVeil > 0.0) {
  vec2 at4 = mod(floor(gl_FragCoord.xy), 4.0);
  vec2 at2 = mod(at4, 2.0);
  vec2 of2 = floor(at4 * 0.5);
  // Bayer's 4 by 4 pattern.
  float fine = mod(2.0 * at2.x + 3.0 * at2.y, 4.0);
  float coarse = mod(2.0 * of2.x + 3.0 * of2.y, 4.0);
  if ((4.0 * fine + coarse + 0.5) / 16.0 < uVeil) discard;
}`;

/** An umbrella with a lit shaft. Its origin is where the hand holds it; +Y runs up the shaft. */

const RIBS = 8;
export const UMBRELLA_RADIUS = 0.54;
/** From the hand up to the middle of the canopy. */
export const UMBRELLA_SHAFT = 0.612;
const DOME = 0.2;

/** Height of the canopy below its middle at a share `r` of its radius. */
const sag = (r: number) => DOME * (1 - Math.cos((r * Math.PI) / 2.15)) * 1.12;

/** Height of the canopy over the hand at this distance from the shaft; between the ribs it hangs lowest. */
export const canopyAt = (off: number) => UMBRELLA_SHAFT - sag(Math.min(1, off / (UMBRELLA_RADIUS * Math.cos(Math.PI / RIBS))));

function canopyGeometry(): THREE.BufferGeometry {
  const rings = 6;
  const across = 6;
  const position: number[] = [];
  const index: number[] = [];
  // Panel by panel, so the seams along the ribs stay sharp.
  for (let p = 0; p < RIBS; p++) {
    const base = position.length / 3;
    for (let i = 0; i <= rings; i++) {
      for (let k = 0; k <= across; k++) {
        const u = k / across;
        const angle = ((p + u) / RIBS) * Math.PI * 2;
        const slack = 4 * u * (1 - u);
        // Between the ribs the cloth is flat, and its edge is cut in an arc.
        const chord = Math.cos(Math.PI / RIBS) / Math.cos((u - 0.5) * ((2 * Math.PI) / RIBS));
        const r = (i / rings) * (chord - 0.05 * slack * (i / rings) ** 4);
        position.push(Math.sin(angle) * r * UMBRELLA_RADIUS, UMBRELLA_SHAFT - sag(i / rings) + 0.012 * slack * (i / rings), Math.cos(angle) * r * UMBRELLA_RADIUS);
      }
    }
    const row = across + 1;
    for (let i = 0; i < rings; i++) {
      for (let k = 0; k < across; k++) {
        const a = base + i * row + k;
        index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function ribGeometry(): THREE.BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  const steps = 5;
  const half = 0.004;
  for (let p = 0; p < RIBS; p++) {
    const angle = (p / RIBS) * Math.PI * 2;
    const x = Math.sin(angle);
    const z = Math.cos(angle);
    for (let i = 0; i <= steps; i++) {
      const r = (i / steps) * (UMBRELLA_RADIUS + 0.012);
      const y = UMBRELLA_SHAFT - sag(i / steps) - 0.006;
      const at = position.length / 3;
      position.push(x * r + z * half, y, z * r - x * half, x * r - z * half, y, z * r + x * half);
      if (i < steps) index.push(at, at + 2, at + 1, at + 1, at + 2, at + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The canopy again, seen from below: lit by the shaft, brightest round it. */
function liningGeometry(canopy: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = canopy.clone();
  const at = g.getAttribute('position');
  const colour = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    const off = Math.hypot(at.getX(i), at.getZ(i)) / UMBRELLA_RADIUS;
    colour.fill(0.04 + 0.96 / (1 + 14 * off * off), i * 3, i * 3 + 3);
    at.setY(i, at.getY(i) - 0.002);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  g.deleteAttribute('normal');
  return g;
}

/** Shapes and the materials that do not differ, shared by all umbrellas of a crowd. */
export class UmbrellaMaker {
  private readonly canopy = canopyGeometry();
  private readonly lining = liningGeometry(this.canopy);
  private readonly ribs = ribGeometry();
  private readonly shaft = new THREE.CylinderGeometry(0.0085, 0.0085, UMBRELLA_SHAFT - 0.05, 8).translate(0, UMBRELLA_SHAFT / 2 + 0.025, 0);
  private readonly tip = new THREE.CylinderGeometry(0.003, 0.006, 0.07, 6).translate(0, UMBRELLA_SHAFT + 0.03, 0);
  private readonly handle = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.05, 0),
      new THREE.Vector3(0, -0.1, 0),
      new THREE.Vector3(0, -0.135, 0.018),
      new THREE.Vector3(0, -0.135, 0.046),
      new THREE.Vector3(0, -0.112, 0.06),
    ]),
    14,
    0.013,
    8
  );
  private readonly own: THREE.Material[] = [];

  /** `cloth`: colour of the canopy, `light`: colour of the shaft. */
  make(cloth: number, light: number, veil: Veil = { value: 0 }): THREE.Group {
    const canopy = new THREE.MeshStandardMaterial({ color: cloth, roughness: 0.42, metalness: 0.1 });
    const glow = new THREE.MeshStandardMaterial({ color: 0x0b0d12, emissive: light, emissiveIntensity: 2.1, roughness: 0.5 });
    const lit = new THREE.Color(light).lerp(new THREE.Color(cloth), 0.35).multiplyScalar(0.34);
    const lining = new THREE.MeshBasicMaterial({ color: lit, vertexColors: true, side: THREE.BackSide });
    const dark = new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide });
    for (const m of [canopy, lining, glow, dark]) {
      m.onBeforeCompile = (shader) => {
        shader.uniforms.uVeil = veil;
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', VEIL_HEAD).replace('#include <clipping_planes_fragment>', VEIL_TEST);
      };
      m.customProgramCacheKey = () => 'umbrella';
      this.own.push(m);
    }
    const g = new THREE.Group();
    g.name = 'umbrella';
    for (const [shape, material] of [
      [this.canopy, canopy],
      [this.lining, lining],
      [this.ribs, dark],
      [this.tip, dark],
      [this.handle, dark],
      [this.shaft, glow],
    ] as const) {
      const m = new THREE.Mesh(shape, material);
      m.castShadow = shape === this.canopy;
      m.userData.keepStandardPBR = true;
      m.userData.noOutline = true;
      g.add(m);
    }
    return g;
  }

  dispose(): void {
    for (const g of [this.canopy, this.lining, this.ribs, this.shaft, this.tip, this.handle]) g.dispose();
    for (const m of this.own) m.dispose();
  }
}
