import * as THREE from 'three';
import {
  BARRIER_HALF_GAP,
  BARRIER_WARN,
  BEAM_FIRE,
  BEAM_HALF_WIDTH,
  BEAM_WARN,
  DEBRIS_WARN,
  type BarrierHazard,
  type BeamHazard,
  type DebrisHazard,
} from '../game/cyberHazards';
import type { CyberWorld } from '../game/cyberspaceEngine';
import { createLaserBeamMaterial, createLaserSightMaterial, createStripGeometry, hash } from './witekFx';

/**
 * How the stage hazards look: data firewalls (two humming curtains with bright posts at the gap),
 * orbital scrap (tumbling plates that heat up as they are shot) and WITEK's beams, plus his short
 * interference at the edges of the screen. Everything comes from small pools that share geometry.
 */

const PX = 1 / 34;
const Y = 0.55;
const WALLS = 3;
const PLATES = 7;
const BEAMS = 4;
const BEAM_LENGTH = 1500;

const WALL_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uAlpha;
uniform float uWidth;
uniform float uDir;
uniform vec3 uColor;
varying vec2 vUv;
float h(float n) { return fract(sin(n * 91.7) * 43758.5); }
void main() {
  float v = abs(vUv.y - 0.5) * 2.0;
  float cell = floor(vUv.x * uWidth * 3.2);
  float bit = step(0.4, h(cell + floor(uTime * 7.0 + h(cell) * 9.0)));
  float rails = exp(-pow((v - 0.72) / 0.1, 2.0));
  float body = (0.3 + 0.4 * bit) * step(v, 0.66);
  float glow = exp(-v * v * 1.6) * 0.22;
  // arrows running toward the gap, for when it is out of sight
  float run = fract((vUv.x * uWidth * uDir + v * 0.42) * 0.55 - uTime * 1.6);
  float arrow = smoothstep(0.0, 0.06, run) * (1.0 - smoothstep(0.2, 0.28, run)) * step(v, 0.6);
  vec3 col = uColor * (body + glow) + mix(uColor, vec3(1.0), 0.55) * rails;
  col += vec3(1.0, 0.82, 0.78) * arrow * 0.6;
  gl_FragColor = vec4(col * uAlpha, 1.0);
}`;

const UV_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const GLITCH_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uAmount;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
void main() {
  float side = min(vUv.x, 1.0 - vUv.x);
  float edge = 1.0 - smoothstep(0.02, 0.15, side);
  float t = floor(uTime * 14.0);
  float row = floor(vUv.y * 46.0);
  float bar = step(0.78, h(vec2(row, t))) * step(side, 0.15 * h(vec2(row, t + 3.0)));
  float grain = h(floor(vUv * vec2(150.0, 230.0)) + t);
  vec3 tint = mix(vec3(1.0, 0.16, 0.14), vec3(0.2, 0.85, 1.0), step(0.6, h(vec2(row, t + 7.0))));
  gl_FragColor = vec4(tint * (bar * 0.6 + grain * 0.12) * edge * uAmount, 1.0);
}`;

function additive(uniforms: Record<string, THREE.IUniform>, vertexShader: string, fragmentShader: string) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
}

/** An irregular slab of hull plating, about 1 unit in radius seen from above. */
function plateGeometry(seed: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 0.84 + 0.2 * hash(seed * 13 + i);
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

interface Wall {
  sides: [THREE.Mesh, THREE.Mesh];
  mats: [THREE.ShaderMaterial, THREE.ShaderMaterial];
  posts: [THREE.Mesh, THREE.Mesh];
  /** the same wall standing up, for the views from behind the ship */
  fences: [THREE.Mesh, THREE.Mesh];
}
interface Plate {
  group: THREE.Group;
  hull: THREE.MeshStandardMaterial;
  loot: THREE.Mesh;
  mark: THREE.Mesh;
}
interface Beam {
  sight: THREE.Mesh;
  sightMat: THREE.ShaderMaterial;
  lane: THREE.Mesh;
  beam: THREE.Mesh;
  beamMat: THREE.ShaderMaterial;
  /** sight and beam again, turned on edge, for the views from behind the ship */
  sightEdge: THREE.Mesh;
  beamEdge: THREE.Mesh;
}

export class ShmupHazardsFx {
  readonly root = new THREE.Group();
  private readonly walls: Wall[] = [];
  private readonly plates: Plate[] = [];
  private readonly beams: Beam[] = [];
  private readonly glitch: THREE.Mesh;
  private readonly glitchMat: THREE.ShaderMaterial;
  private readonly postMat = new THREE.MeshBasicMaterial({ color: 0x86efac, toneMapped: false });
  private readonly markMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  private readonly laneMat = new THREE.MeshBasicMaterial({
    color: 0xff2424,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly calm =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  private time = 0;
  /** 0 seen from above, 1 from behind the ship */
  private low = 0;

  constructor(
    private readonly arenaW: number,
    private readonly arenaD: number
  ) {
    this.root.name = 'ShmupHazardsFx';
    const quad = this.own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
    const upright = this.own(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0));
    const post = this.own(new THREE.BoxGeometry(0.16, 0.5, 0.95));
    const strip = this.own(createStripGeometry());
    const mark = this.own(new THREE.ConeGeometry(0.28, 0.5, 3).rotateX(Math.PI / 2));
    const lootGeo = this.own(new THREE.OctahedronGeometry(0.34));
    const ribGeo = this.own(new THREE.BoxGeometry(1.3, 0.1, 0.1));
    const boxGeo = this.own(new THREE.BoxGeometry(0.46, 0.2, 0.34));
    const plateGeos = [1, 2, 3].map((s) => this.own(plateGeometry(s)));
    const plateEdges = plateGeos.map((g) => this.own(new THREE.EdgesGeometry(g, 30)));
    // a warm rim keeps the dark plates readable against the deck
    const rimMat = new THREE.LineBasicMaterial({ color: 0xd99a4e, toneMapped: false });
    const lootMat = new THREE.MeshBasicMaterial({ color: 0xfde047, toneMapped: false });

    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, order: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = order;
      m.visible = false;
      m.frustumCulled = false;
      this.root.add(m);
      return m;
    };
    for (let i = 0; i < WALLS; i++) {
      const mat = (dir: 1 | -1) =>
        additive(
          { uTime: { value: 0 }, uAlpha: { value: 1 }, uWidth: { value: 1 }, uDir: { value: dir }, uColor: { value: new THREE.Color(0xff3b5c) } },
          UV_VERTEX,
          WALL_FRAGMENT
        );
      const mats: Wall['mats'] = [mat(1), mat(-1)];
      this.walls.push({
        mats,
        sides: [add(quad, mats[0], 5), add(quad, mats[1], 5)],
        posts: [add(post, this.postMat, 5), add(post, this.postMat, 5)],
        fences: [add(upright, mats[0], 5), add(upright, mats[1], 5)],
      });
    }
    for (let i = 0; i < PLATES; i++) {
      const hull = new THREE.MeshStandardMaterial({
        color: 0x4a5562,
        metalness: 0.45,
        roughness: 0.62,
        emissive: 0x000000,
        flatShading: true,
      });
      const group = new THREE.Group();
      group.visible = false;
      group.add(new THREE.Mesh(plateGeos[i % plateGeos.length], hull));
      group.add(new THREE.LineSegments(plateEdges[i % plateEdges.length], rimMat));
      const rib = new THREE.Mesh(ribGeo, hull);
      rib.position.set(0.05, 0.34, -0.25);
      rib.rotation.y = 0.35;
      const box = new THREE.Mesh(boxGeo, hull);
      box.position.set(-0.25, 0.36, 0.3);
      box.rotation.y = 0.6;
      const loot = new THREE.Mesh(lootGeo, lootMat);
      loot.position.set(0.15, 0.55, 0.1);
      group.add(rib, box, loot);
      this.root.add(group);
      this.plates.push({ group, hull, loot, mark: add(mark, this.markMat, 6) });
    }
    for (let i = 0; i < BEAMS; i++) {
      const sightMat = createLaserSightMaterial();
      const beamMat = createLaserBeamMaterial();
      this.beams.push({
        sightMat,
        beamMat,
        lane: add(strip, this.laneMat, 5),
        sight: add(strip, sightMat, 6),
        beam: add(strip, beamMat, 7),
        sightEdge: add(strip, sightMat, 6),
        beamEdge: add(strip, beamMat, 7),
      });
    }
    this.glitchMat = additive(
      { uTime: { value: 0 }, uAmount: { value: 0 } },
      /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      GLITCH_FRAGMENT
    );
    this.glitch = add(this.own(new THREE.PlaneGeometry(2, 2)), this.glitchMat, 998);
  }

  private own<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  update(world: CyberWorld, dt: number, low = 0) {
    this.low = low;
    this.time = (this.time + dt) % 1000;
    let w = 0;
    let p = 0;
    let b = 0;
    for (const h of world.hazards) {
      if (h.kind === 'barrier' && w < WALLS) this.drawWall(this.walls[w++], h, world);
      else if (h.kind === 'debris' && p < PLATES) this.drawPlate(this.plates[p++], h, world);
      else if (h.kind === 'beam' && b < BEAMS) this.drawBeam(this.beams[b++], h, world);
    }
    for (; w < WALLS; w++) {
      const v = this.walls[w];
      for (const m of [...v.sides, ...v.posts, ...v.fences]) m.visible = false;
    }
    for (; p < PLATES; p++) {
      this.plates[p].group.visible = false;
      this.plates[p].mark.visible = false;
    }
    for (; b < BEAMS; b++) {
      const v = this.beams[b];
      v.lane.visible = v.sight.visible = v.beam.visible = v.sightEdge.visible = v.beamEdge.visible = false;
    }
    const glitch = this.calm ? 0 : Math.min(1, world.glitch * 3);
    this.glitch.visible = glitch > 0;
    this.glitchMat.uniforms.uAmount.value = glitch;
    this.glitchMat.uniforms.uTime.value = this.time % 50;
  }

  private drawWall(v: Wall, h: BarrierHazard, world: CyberWorld) {
    const warned = 1 - Math.max(0, h.warn) / BARRIER_WARN;
    const waiting = h.warn > 0;
    // while it is only announced it blinks at the top edge, already showing where the gap is
    const z = ((waiting ? 34 : h.y) - world.height / 2) * PX;
    const alpha = waiting ? (0.25 + 0.45 * warned) * (0.6 + 0.4 * Math.sin(this.time * 18)) : 1;
    const cx = world.width / 2;
    const left = (h.gapX - BARRIER_HALF_GAP - cx) * PX;
    const right = (h.gapX + BARRIER_HALF_GAP - cx) * PX;
    const edges = [
      [-this.arenaW / 2, left],
      [right, this.arenaW / 2],
    ];
    edges.forEach(([a, c], i) => {
      const width = Math.max(0.01, c - a);
      const m = v.sides[i];
      m.visible = true;
      m.position.set((a + c) / 2, Y, z);
      m.scale.set(width, 1, waiting ? 0.4 : 0.95);
      const u = v.mats[i].uniforms;
      u.uTime.value = this.time % 50;
      u.uAlpha.value = alpha;
      u.uWidth.value = width;
      const post = v.posts[i];
      post.visible = true;
      post.position.set(i === 0 ? left : right, Y, z);
      post.scale.setScalar(waiting ? 0.6 : 1);
      const fence = v.fences[i];
      fence.visible = this.low > 0.02;
      if (fence.visible) {
        fence.position.set((a + c) / 2, Y - 0.75, z);
        fence.scale.set(width, 1.5 * this.low, 1);
        post.scale.y = (waiting ? 0.6 : 1) * (1 + 2.4 * this.low);
      }
    });
  }

  private drawPlate(v: Plate, h: DebrisHazard, world: CyberWorld) {
    const x = (h.x - world.width / 2) * PX;
    v.group.visible = h.warn <= 0;
    // a marker at the top edge until the plate itself comes into view
    v.mark.visible = h.y < -h.radius * 0.4;
    if (v.mark.visible) {
      const k = 0.7 + 0.3 * Math.sin(this.time * 12 + h.id);
      v.mark.position.set(x, Y, -this.arenaD / 2 + 0.9);
      v.mark.scale.setScalar(k * (0.6 + 0.4 * (1 - Math.max(0, h.warn) / DEBRIS_WARN)));
    }
    const dir = h.id % 2 === 0 ? 1 : -1;
    v.group.position.set(x, 0.1, (h.y - world.height / 2) * PX);
    v.group.rotation.set(Math.sin(h.age * 0.7 + h.id) * 0.16, h.age * 0.32 * dir + h.id, Math.cos(h.age * 0.6) * 0.14);
    v.group.scale.setScalar(h.radius * PX);
    const worn = 1 - h.hp / h.maxHp;
    v.hull.emissive.setHex(h.hitFlash > 0 ? 0xffe0c0 : 0xff5a1f);
    v.hull.emissiveIntensity = h.hitFlash > 0 ? 0.3 : worn * worn * 0.6;
    v.loot.visible = h.loot > 0;
    v.loot.rotation.y = this.time * 2.4;
  }

  private drawBeam(v: Beam, h: BeamHazard, world: CyberWorld) {
    const back = 200; // starts off the arena so its soft end is never seen
    const x = (h.x - h.dx * back - world.width / 2) * PX;
    const z = (h.y - h.dy * back - world.height / 2) * PX;
    const yaw = Math.atan2(h.dx, h.dy);
    const len = BEAM_LENGTH * PX;
    const waiting = h.warn > 0;
    for (const m of [v.lane, v.sight, v.beam, v.sightEdge, v.beamEdge]) {
      m.position.set(x, Y + 0.08, z);
      m.rotation.set(0, yaw, m === v.sightEdge || m === v.beamEdge ? Math.PI / 2 : 0, 'YXZ');
    }
    v.lane.visible = v.sight.visible = waiting;
    v.beam.visible = !waiting;
    v.sightEdge.visible = waiting && this.low > 0.02;
    v.beamEdge.visible = !waiting && this.low > 0.02;
    if (waiting) {
      const k = 1 - h.warn / BEAM_WARN;
      const hot = k > 0.7;
      v.lane.scale.set(BEAM_HALF_WIDTH * 2 * PX, 1, len);
      v.sight.scale.set(hot ? 0.36 : 0.2, 1, len);
      v.sightEdge.scale.set((hot ? 0.36 : 0.2) * this.low, 1, len);
      const u = v.sightMat.uniforms;
      u.uTime.value = this.time % 50;
      u.uLength.value = len;
      u.uLocked.value = hot ? 1 : 0;
      u.uIntensity.value = (0.6 + 0.6 * k) * (hot && Math.sin(this.time * 50) < 0 ? 0.5 : 1);
    } else {
      const age = BEAM_FIRE - h.fire;
      const end = Math.min(1, h.fire / 0.14);
      const surge = 1 + 0.35 * Math.exp(-age * 11);
      v.beam.scale.set(BEAM_HALF_WIDTH * 2 * 2.8 * PX * surge * (0.25 + 0.75 * end), 1, len);
      v.beamEdge.scale.copy(v.beam.scale);
      v.beamEdge.scale.x *= 0.6 * this.low;
      const u = v.beamMat.uniforms;
      u.uTime.value = this.time % 50;
      u.uLength.value = len;
      u.uFront.value = Math.min(1, age / 0.07);
      u.uIntensity.value = 0.58 * surge * end;
    }
  }

  dispose() {
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) (o.material as THREE.Material).dispose();
    });
    for (const g of this.geometries) g.dispose();
  }
}
