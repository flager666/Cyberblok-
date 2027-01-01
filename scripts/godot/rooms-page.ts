/** Runs in Chromium (see export-rooms.mjs): builds the old game's rooms and hands them over as GLB. */
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EPILOGUE_BEATS } from '../../src/game/epilogue';
import { isInteractableVisible, MAPS } from '../../src/game/maps';
import { createInitialState } from '../../src/game/rules';
import type { ActNumber, MapId, MapInteractable, StoryFlags, TileMapDef } from '../../src/game/types';
import { BUNDLED_GLB_ASSETS } from '../../src/three/bundledGlbLoader';
import { instantiateCustomGlb, registerCustomGlbFromBuffer, type GlbTargetSlot } from '../../src/three/customGlbRegistry';
import { EpilogueSceneController } from '../../src/three/epilogueScene';
import { getLocationLook } from '../../src/three/kit/palette';
import { PrologueSceneController } from '../../src/three/prologueScene';
import { createTextureBank } from '../../src/three/textures';
import { buildPhysicalWorld3D, type BuiltWorldScene } from '../../src/three/worldScene';

const renderer = new THREE.WebGLRenderer();
const tex = createTextureBank(renderer);
/** Scale each slot's model has at its usual height; instances of other sizes are measured by it. */
const slotScale: Record<string, number> = {};

export async function loadModels(slots: string[]): Promise<void> {
  for (const a of BUNDLED_GLB_ASSETS.filter((x) => slots.includes(x.slot))) {
    const buffer = await (await fetch(a.url.replace('./', '/'))).arrayBuffer();
    await registerCustomGlbFromBuffer(a.slot, `bundled:${a.fileName}`, a.fileName, buffer, a.options);
    slotScale[a.slot] = instantiateCustomGlb(a.slot, tex)!.root.children[0].children[0].scale.x;
  }
}

// ── Which flags a thing depends on ───────────────────────────────────────────────────────────────

const VALUES: Record<string, unknown[]> = {
  vendingState: ['intact', 'hacked_free', 'smashed', 'alarmed'],
  neighborState: ['meditating', 'awakened', 'reprogrammed', 'fled'],
  minerState: ['running', 'cut', 'hijacked'],
  melciState: ['unmet', 'success', 'dismissed', 'slapped'],
  shedDoorMethod: ['locked', 'tech', 'forced'],
  goatState: ['locked', 'hacked', 'calmed', 'forced'],
  redPixelOutcome: ['none', 'patched_dns', 'soldered_clean', 'hijacked_ads', 'taped_over'],
  gpuOutcome: ['none', 'mounted', 'sold', 'gifted_flager'],
  danekStage: ['unmet', 'c1_gather', 'c1_vision', 'c1_target', 'c1_rest', 'c2_gather', 'c2_vision', 'c2_target', 'c2_rest', 'c3_gather', 'c3_vision', 'c3_target', 'complete'],
};
const defaults = createInitialState().flags as unknown as Record<string, unknown>;

/** Flags that note in `read` which of them were looked at. */
function spy(values: Record<string, unknown>, read: Set<string>): StoryFlags {
  const all = { ...defaults, ...values };
  let copying = 0;
  return new Proxy(all, {
    get(target, key: string) {
      if (copying > 0) copying--;
      else if (key in defaults) read.add(key);
      return target[key];
    },
    ownKeys(target) {
      const keys = Reflect.ownKeys(target);
      copying = keys.length; // a spread copies every flag; what the copy is for says `more` below
      return keys;
    },
  }) as unknown as StoryFlags;
}

export interface Variant {
  act: number;
  flags: Record<string, unknown>;
  file: number;
}

/** Tries every combination of act and the flags `build` reads; equal results share one file. */
function variants(build: (act: ActNumber, flags: StoryFlags, read: Set<string>) => { key: string; keep: () => number } | null) {
  const deps = new Set<string>();
  const byKey = new Map<string, number>();
  const list: Variant[] = [];
  const done = new Set<string>();
  for (let grown = true; grown; ) {
    grown = false;
    const names = [...deps];
    const combos = names.reduce<Record<string, unknown>[]>(
      (acc, n) => acc.flatMap((c) => (VALUES[n] ?? [false, true]).map((v) => ({ ...c, [n]: v }))),
      [{}]
    );
    if (combos.length > 400) throw new Error(`too many combinations: ${names}`);
    list.length = 0;
    done.clear();
    outer: for (const act of [1, 2, 3, 4, 5] as ActNumber[]) {
      for (const c of combos) {
        const made = build(act, spy(c, deps), deps);
        if (deps.size > names.length) {
          grown = true;
          break outer;
        }
        if (!made) continue;
        let file = byKey.get(made.key);
        if (file === undefined) byKey.set(made.key, (file = made.keep()));
        list.push({ act, flags: c, file });
      }
    }
  }
  return { flags: [...deps], list };
}

// ── What a built scene looks like, as a string ───────────────────────────────────────────────────

const imageKeys = new WeakMap<object, string>();
function imageKey(t: THREE.Texture | null): string {
  if (!t) return '-';
  const img = t.image as CanvasImageSource & { width: number; height: number };
  if (!img) return '-';
  let k = imageKeys.get(img as object);
  if (!k) {
    const c = document.createElement('canvas');
    c.width = c.height = 48;
    const g = c.getContext('2d')!;
    try {
      g.drawImage(img, 0, 0, 48, 48);
      k = `${img.width}x${img.height}:${hash(g.getImageData(0, 0, 48, 48).data)}`;
    } catch {
      k = t.uuid;
    }
    imageKeys.set(img as object, k);
  }
  return `${k}@${t.repeat.x.toFixed(3)},${t.repeat.y.toFixed(3)},${t.offset.x.toFixed(3)},${t.offset.y.toFixed(3)}`;
}
function hash(a: ArrayLike<number>): string {
  let h = 2166136261;
  for (let i = 0; i < a.length; i++) h = Math.imul(h ^ Math.round(a[i] * 1000), 16777619);
  return (h >>> 0).toString(36);
}
const MAPS_OF = ['map', 'alphaMap', 'normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'] as const;
function materialKey(m: any): string {
  return [
    m.type, m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.roughness, m.metalness, m.opacity, m.transparent,
    m.side, m.blending, m.vertexColors, m.userData.cel, m.envMapIntensity, ...MAPS_OF.map((n) => imageKey(m[n] ?? null)),
  ].join();
}
function sceneKey(root: THREE.Object3D): string {
  const parts: string[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    parts.push(o.type, hash(o.matrixWorld.elements), String(o.visible));
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      parts.push(hash(m.geometry.getAttribute('position').array));
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) parts.push(materialKey(mat));
    }
    const l = o as THREE.PointLight;
    if (l.isLight) parts.push(`${l.color.getHex()},${l.intensity},${l.distance}`);
  });
  return hash(Array.from(parts.join('|'), (c) => c.charCodeAt(0))) + parts.length;
}

// ── Getting a scene ready for glTF ───────────────────────────────────────────────────────────────

function canvasOf(t: THREE.Texture, size?: [number, number]): CanvasRenderingContext2D {
  const img = t.image as any;
  const c = document.createElement('canvas');
  [c.width, c.height] = size ?? [img.width, img.height];
  const g = c.getContext('2d', { willReadFrequently: true })!;
  if (img.data) {
    const src = new ImageData(new Uint8ClampedArray(img.data), img.width, img.height);
    const tmp = document.createElement('canvas');
    tmp.width = img.width;
    tmp.height = img.height;
    tmp.getContext('2d')!.putImageData(src, 0, 0);
    g.drawImage(tmp, 0, 0, c.width, c.height);
  } else g.drawImage(img, 0, 0, c.width, c.height);
  return g;
}
const textureCache = new Map<string, THREE.Texture>();
function cached(key: string, make: () => THREE.Texture): THREE.Texture {
  let t = textureCache.get(key);
  if (!t) textureCache.set(key, (t = make()));
  return t;
}
/** glTF keeps the opacity in the colour texture. */
function withAlpha(map: THREE.Texture | null, alpha: THREE.Texture): THREE.Texture {
  return cached(`a${map ? imageKey(map) : ''}|${imageKey(alpha)}`, () => {
    const a = canvasOf(alpha);
    const size: [number, number] = [a.canvas.width, a.canvas.height];
    const g = map ? canvasOf(map, size) : canvasOf(alpha);
    const px = g.getImageData(0, 0, ...size);
    const al = a.getImageData(0, 0, ...size).data;
    for (let i = 0; i < px.data.length; i += 4) {
      if (!map) px.data[i] = px.data[i + 1] = px.data[i + 2] = 255;
      px.data[i + 3] = al[i + 1];
    }
    // Written as raw data: a canvas would forget the colour of clear pixels
    // GLTFExporter does not turn raw data over the way it turns a canvas
    const row = size[0] * 4;
    const raw = new Uint8Array(px.data.length);
    for (let y = 0; y < size[1]; y++) raw.set(px.data.subarray(y * row, (y + 1) * row), (alpha.flipY ? size[1] - 1 - y : y) * row);
    const t = new THREE.DataTexture(raw, size[0], size[1]);
    t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false;
    t.wrapS = alpha.wrapS;
    t.wrapT = alpha.wrapT;
    return t;
  });
}
/** Metres that one repeat of a texture covers on this geometry. */
function metresPerUv(geo: THREE.BufferGeometry): number {
  const p = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  const ix = geo.index;
  let area = 0;
  let uvArea = 0;
  const v = [0, 1, 2].map(() => new THREE.Vector3());
  for (let i = 0; i < (ix ? ix.count : p.count); i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k));
    [a, b, c].forEach((n, k) => v[k].fromBufferAttribute(p, n));
    area += v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).length();
    uvArea += Math.abs((uv.getX(b) - uv.getX(a)) * (uv.getY(c) - uv.getY(a)) - (uv.getX(c) - uv.getX(a)) * (uv.getY(b) - uv.getY(a)));
  }
  return uvArea > 0 ? Math.sqrt(area / uvArea) : 1;
}
function normalFromBump(bump: THREE.Texture, scale: number, metres: number): THREE.Texture {
  return cached(`n${imageKey(bump)}|${scale}|${metres.toFixed(2)}`, () => {
    const src = canvasOf(bump);
    const { width: w, height: h } = src.canvas;
    const d = src.getImageData(0, 0, w, h);
    const at = (x: number, y: number) => d.data[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    const out = src.createImageData(w, h);
    const kx = (scale * w) / metres / 2;
    const ky = (scale * h) / metres / 2;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const n = new THREE.Vector3((at(x - 1, y) - at(x + 1, y)) * kx, (at(x, y + 1) - at(x, y - 1)) * ky, 1).normalize();
        out.data.set([n.x * 127.5 + 127.5, n.y * 127.5 + 127.5, n.z * 127.5 + 127.5, 255], (y * w + x) * 4);
      }
    src.putImageData(out, 0, 0);
    const t = new THREE.CanvasTexture(src.canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}

const warnings = new Set<string>();
const uvOf = (t: THREE.Texture) => [t.repeat.x, t.repeat.y, t.offset.x, t.offset.y];

/** One mesh's material and texture coordinates as glTF can hold them; the rest goes to `extras`. */
function convert(mesh: THREE.Mesh, src: any, geo: THREE.BufferGeometry, extras: Record<string, unknown>): any {
  const basic = src.isMeshBasicMaterial;
  const base = (src.map ?? src.alphaMap ?? src.emissiveMap ?? src.normalMap ?? src.roughnessMap ?? src.bumpMap) as THREE.Texture | null;
  const [sx, sy, ox, oy] = base ? uvOf(base) : [1, 1, 0, 0];
  if (base?.rotation) warnings.add(`rotated texture on ${mesh.name}`);
  for (const n of MAPS_OF) {
    const t = src[n] as THREE.Texture | null;
    if (!t || uvOf(t).every((v, i) => Math.abs(v - uvOf(base!)[i]) < 1e-4)) continue;
    if (n === 'normalMap' && src.map) extras.normal_uv = [t.repeat.x / sx, t.repeat.y / sy];
    else if (n === 'bumpMap' && src.normalMap) continue;
    else warnings.add(`${n} has its own repeat (${uvOf(t)} against ${uvOf(base!)})`);
  }
  if (base && (sx !== 1 || sy !== 1 || ox || oy)) {
    const uv = (geo.getAttribute('uv') as THREE.BufferAttribute).clone();
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx + ox, uv.getY(i) * sy + oy);
    geo.setAttribute('uv', uv);
  }
  const plain = (t: THREE.Texture | null) => {
    if (!t) return null;
    const c = t.clone();
    c.repeat.set(1, 1);
    c.offset.set(0, 0);
    c.name = '';
    return c;
  };
  const map = src.alphaMap ? withAlpha(src.map, src.alphaMap) : src.map;
  let normal = basic ? null : src.normalMap;
  let normalScale = src.normalScale?.x ?? 1;
  if (!basic && !normal && src.bumpMap) {
    const metres = metresPerUv(geo);
    normal = normalFromBump(src.bumpMap, src.bumpScale, metres);
    normalScale = 1;
  }
  const common = {
    color: src.color, map: plain(map), side: src.side, transparent: src.transparent, opacity: src.opacity,
    alphaTest: src.alphaTest, vertexColors: src.vertexColors,
  };
  const out = basic
    ? new THREE.MeshBasicMaterial(common)
    : new THREE.MeshStandardMaterial({
        ...common, emissive: src.emissive, emissiveIntensity: src.emissiveIntensity, emissiveMap: plain(src.emissiveMap),
        normalMap: plain(normal), normalScale: new THREE.Vector2(normalScale, normalScale),
        roughness: src.roughness, metalness: src.metalness,
        roughnessMap: plain(src.roughnessMap), metalnessMap: plain(src.metalnessMap),
      });
  extras.look = basic ? 'unlit' : src.userData.cel ? 'cel' : 'pbr';
  if (extras.look === 'pbr' && src.envMapIntensity !== 1) extras.env = src.envMapIntensity;
  if (src.blending === THREE.AdditiveBlending) extras.add = true;
  if (src.depthWrite === false) extras.no_depth_write = true;
  if (src.toneMapped === false) extras.raw = true;
  if (src.fog === false) extras.no_fog = true;
  if (src.polygonOffset) extras.order = 1;
  return out;
}

/** All the copies of an instanced mesh as one. */
function together(many: THREE.InstancedMesh): THREE.BufferGeometry {
  const at = new THREE.Matrix4();
  return mergeGeometries(
    Array.from({ length: many.count }, (_, i) => {
      many.getMatrixAt(i, at);
      return many.geometry.clone().applyMatrix4(at);
    })
  );
}

const converted = new Map<string, THREE.Material>();

/** A copy of `node` with only what Godot should get. */
function forExport(node: THREE.Object3D, tag: Map<THREE.Object3D, Record<string, unknown>>): THREE.Object3D | null {
  const o = node as any;
  if (o.isPoints || o.isAmbientLight || o.isHemisphereLight || o.isDirectionalLight || node.userData.interactableId) return null;
  const extras: Record<string, unknown> = { ...(tag.get(node) ?? {}) };
  if (!node.visible) extras.hidden = true;
  let out: THREE.Object3D;
  const slot = /^CustomGLB_Instance_(.+)$/.exec(node.name)?.[1];
  node.updateMatrix();
  if (slot) {
    out = new THREE.Object3D();
    out.name = slot;
    extras.model = slot;
  } else if (o.isMesh || o.isLineSegments) {
    let geo = o.isInstancedMesh ? together(o) : (o.geometry as THREE.BufferGeometry);
    const mat = Array.isArray(o.material) ? o.material : [o.material];
    if (mat.every((m: THREE.Material) => !m.visible)) return null;
    if (o.isLineSegments) {
      extras.look = 'line';
      extras.opacity = mat[0].opacity;
      out = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: mat[0].color, transparent: true, opacity: mat[0].opacity }));
    } else if (mat.length > 1) {
      // One mesh per material: glTF nodes carry one set of notes
      out = new THREE.Group();
      const groups = new Map<number, number[]>();
      const flat = geo.index ? geo.toNonIndexed() : geo;
      for (const g of geo.groups) groups.set(g.materialIndex!, [...(groups.get(g.materialIndex!) ?? []), g.start, g.count]);
      for (const [mi, ranges] of groups) {
        const part = new THREE.BufferGeometry();
        for (const [name, attr] of Object.entries(flat.attributes)) {
          const values: number[] = [];
          for (let r = 0; r < ranges.length; r += 2) {
            for (let i = ranges[r]; i < ranges[r] + ranges[r + 1]; i++) for (let k = 0; k < attr.itemSize; k++) values.push(attr.getComponent(i, k));
          }
          part.setAttribute(name, new THREE.Float32BufferAttribute(values, attr.itemSize));
        }
        const child = forExport(Object.assign(new THREE.Mesh(part, mat[mi]), { castShadow: o.castShadow, receiveShadow: o.receiveShadow }), tag);
        if (child) out.add(child);
      }
    } else {
      geo = geo.clone();
      for (const n of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color', 'skinIndex', 'skinWeight'].includes(n)) geo.deleteAttribute(n);
      if (!mat[0].vertexColors) geo.deleteAttribute('color');
      for (const [n, a] of Object.entries(geo.attributes) as [string, THREE.BufferAttribute][]) {
        if (a.array instanceof Float32Array || n === 'skinIndex') continue;
        const flat = new Float32Array(a.count * a.itemSize);
        for (let i = 0; i < flat.length; i++) flat[i] = a.getComponent(Math.floor(i / a.itemSize), i % a.itemSize);
        geo.setAttribute(n, new THREE.BufferAttribute(flat, a.itemSize));
      }
      const m = convert(o, mat[0], geo, extras);
      const key = materialKey({ ...m, type: m.type, userData: {} }) + JSON.stringify(extras);
      if (!converted.has(key)) converted.set(key, m);
      out = new THREE.Mesh(geo, converted.get(key));
      if (o.castShadow) extras.shadow = true;
      if (node.renderOrder) extras.order = node.renderOrder;
    }
  } else if (o.isPointLight) {
    out = new THREE.Object3D();
    extras.light = { color: o.color.getHex(), intensity: o.intensity, distance: o.distance, decay: o.decay, ...(tag.get(node)?.light as object) };
  } else {
    out = new THREE.Group();
  }
  if (node.name && !slot) out.name = node.name;
  node.matrix.decompose(out.position, out.quaternion, out.scale);
  if (slot) {
    const ratio = node.children[0].children[0].scale.x / slotScale[slot];
    out.scale.multiplyScalar(ratio);
    // What somebody wears hangs on a bone: Godot hangs it on the same one
    node.traverse((c) => {
      if (!c.userData.wear) return;
      const worn = forExport(c, tag);
      if (!worn) return;
      worn.position.set(0, 0, 0);
      worn.quaternion.identity();
      worn.scale.setScalar(1 / out.scale.x);
      worn.userData.wear = c.userData.wear;
      out.add(worn);
    });
  } else {
    for (const c of node.children) {
      const child = forExport(c, tag);
      if (child) out.add(child);
    }
    if (!o.isMesh && !o.isLineSegments && !o.isPointLight && !out.children.length && !tag.has(node)) return null;
  }
  out.userData = extras;
  return out;
}

async function toGlb(root: THREE.Object3D, name: string): Promise<string> {
  root.name = name;
  const data = (await new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: false })) as ArrayBuffer;
  const bytes = new Uint8Array(data);
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
}

// ── Rooms, things and models ─────────────────────────────────────────────────────────────────────

/** Notes for the parts that move, blink or show only up close. */
function tags(world: BuiltWorldScene): Map<THREE.Object3D, Record<string, unknown>> {
  const tag = new Map<THREE.Object3D, Record<string, unknown>>();
  const put = (o: THREE.Object3D | undefined, v: Record<string, unknown>) => {
    if (o) tag.set(o, { ...(tag.get(o) ?? {}), ...v });
  };
  for (const f of world.flickerLights) put(f.light, { light: { mode: f.mode, phase: f.phase, intensity: f.baseIntensity } });
  for (const r of world.wallRotors ?? []) put(r, { anim: 'wall_rotor' });
  for (const d of world.droneLights ?? []) put(d.group, { anim: 'drone', speed: d.speed, min_x: d.minX, max_x: d.maxX });
  for (const o of world.tppOnly) put(o, { tpp: true });
  const beams = new Set(world.lightBeams.map((b) => b.material));
  world.root.traverse((o) => {
    if (beams.has((o as THREE.Mesh).material as THREE.MeshBasicMaterial)) put(o, { beam: true });
  });
  for (const p of world.propsById.values()) {
    const a = p.animatedParts;
    if (!a) continue;
    put(a.holoGroup, { anim: 'holo' });
    a.holoRings?.forEach((r, i) => put(r, { anim: 'ring', index: i }));
    put(a.beaconMesh, { anim: 'beacon' });
    a.rotors?.forEach((r) => put(r, { anim: 'rotor' }));
    put(a.npcHead, { anim: 'head' });
    put(a.npcTorso, { anim: 'torso', base_y: (a.npcTorso?.userData?.baseY as number | undefined) ?? 0.42 });
    put(a.npcArms?.left, { anim: 'arm_left' });
    put(a.npcArms?.right, { anim: 'arm_right' });
    put(a.steamGroup, { anim: 'steam' });
  }
  return tag;
}

/** An empty floor to build a single thing on. */
const NOWHERE = { ...MAPS.capsule, id: 'nowhere', cols: 4, rows: 4, grid: Array.from({ length: 4 }, () => [0, 0, 0, 0]), interactables: [] } as unknown as TileMapDef;

let files: Array<() => Promise<string>> = [];
const keepFile = (make: () => Promise<string>) => files.push(make) - 1;

export function planRoom(id: MapId) {
  files = [];
  const map = MAPS[id];
  const room = variants((act, flags, read) => {
    const world = buildPhysicalWorld3D(map, [], tex, act, flags, false);
    // The open stash under the capsule's grate (the builder looks at a copy of the flags there)
    for (const o of map.interactables) if (o.kind === 'vent_stash') isInteractableVisible(o, act, flags as never);
    const look = getLocationLook(id, act, flags);
    void read;
    return {
      key: sceneKey(world.root) + JSON.stringify(look),
      keep: () => {
        const out = forExport(world.root, tags(world))!;
        out.userData.look = look;
        out.userData.dust = (world.dustPoints.material as THREE.PointsMaterial).color.getHex();
        const key = world.root.children.find((o) => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight;
        out.userData.key_light = [key.position.toArray(), key.target.position.toArray(), key.intensity / look.key.intensity];
        if (world.rainPoints) {
          const m = world.rainPoints.material as THREE.PointsMaterial;
          const b = new THREE.Box3().setFromObject(world.rainPoints);
          out.userData.rain = { color: m.color.getHex(), size: m.size, opacity: m.opacity, count: world.rainPoints.geometry.getAttribute('position').count, min: b.min.toArray(), max: b.max.toArray() };
        }
        return keepFile(() => toGlb(out, id));
      },
    };
  });
  const things = Object.fromEntries(
    map.interactables.map((obj: MapInteractable) => [
      obj.id,
      variants((act, flags) => {
        if (!isInteractableVisible(obj, act, flags as never)) return null;
        const world = buildPhysicalWorld3D(NOWHERE, [obj], tex, act, flags, false);
        const { group } = world.propsById.get(obj.id)!;
        const next = world.root.children[world.root.children.indexOf(group) + 1] as THREE.PointLight;
        return {
          key: sceneKey(group) + (next?.isPointLight ? `${next.color.getHex()}${next.intensity}` : ''),
          keep: () => {
            const holder = new THREE.Group();
            const tag = tags(world);
            const body = forExport(group, tag);
            if (body) {
              body.position.set(0, 0, 0);
              holder.add(body);
            }
            if (next?.isPointLight) {
              const light = forExport(next, tag)!;
              light.position.sub(group.position);
              light.name = 'Accent';
              holder.add(light);
            }
            holder.userData.thing = obj.id;
            return keepFile(() => toGlb(holder, obj.id));
          },
        };
      }),
    ])
  );
  return { room, things, files: files.length, warnings: [...warnings] };
}

export const exportFile = (i: number) => files[i]();

// ── The prologue and the epilogue ────────────────────────────────────────────────────────────────

/** Fog and soft light of a set, noted the way the rooms have them. */
function lookOf(scene: THREE.Scene, hemi: THREE.HemisphereLight, sun?: THREE.DirectionalLight) {
  const fog = scene.fog as THREE.FogExp2;
  const back = (scene.background as THREE.Color).getHex();
  return {
    look: {
      fogHex: fog.color.getHex(), fogDensity: fog.density, back, envIntensity: 1, ambient: { color: 0, intensity: 0 },
      hemi: { sky: hemi.color.getHex(), ground: hemi.groundColor.getHex(), intensity: hemi.intensity },
      key: { color: sun?.color.getHex() ?? 0, intensity: sun?.intensity ?? 0 },
    },
    key_light: [sun?.position.toArray() ?? [0, 10, 1], [0, 0, 0], 1],
  };
}

/** The sets of both films as files; what moves in them has a name. */
export function planFilms(): string[] {
  files = [];
  const names: string[] = [];
  const nowhere = () => Object.assign(document.createElement('div'), { style: 'width:640px;height:360px' });
  const keep = (name: string, set: THREE.Object3D, notes: Record<string, unknown>) => {
    set.visible = true;
    const out = forExport(set, new Map([[set, notes]]))!;
    names.push(name);
    keepFile(() => toGlb(out, name));
  };
  const light = (o: THREE.Object3D) => o as THREE.HemisphereLight & THREE.DirectionalLight;

  const pro = new PrologueSceneController(nowhere()) as any;
  pro.disposed = true;
  for (const o of [pro.lyingAnchor, pro.standingAnchor, pro.eyeFlashGroup, pro.heroFill]) o.removeFromParent();
  pro.corridorFlickerLight.name = 'Flicker';
  pro.capsuleAlarmLight.name = 'Alarm';
  pro.capsuleAlarmDiode.name = 'Diode';
  for (const set of ['exterior', 'corridor', 'capsule'] as const) {
    pro.applySetFog(set);
    const group = pro[`${set}Group`] as THREE.Group;
    const lights = group.children.map(light);
    keep(set, group, {
      ...lookOf(pro.scene, lights.find((l) => l.isHemisphereLight)!, lights.find((l) => l.isDirectionalLight)),
      ...(set === 'capsule' && { bunk: { top: pro.lyingAnchor.position.y, front: pro.bedFrontX } }),
    });
  }

  const epi = new EpilogueSceneController(nowhere(), EPILOGUE_BEATS[0], true) as any;
  epi.disposed = true;
  const parts: Record<string, any> = {
    Fagatka: [epi.dayFagatka, epi.cabinFagatka], Flager: [epi.dayFlager, epi.cabinFlager], Kondzio: [epi.dayKondzio, epi.cabinKondzio],
  };
  for (const [who, rigs] of Object.entries(parts)) {
    for (const rig of rigs) {
      rig.root.name = who;
      rig.body.name = `${who}Body`;
      rig.head.name = `${who}Head`;
      rig.leftLeg.name = `${who}LeftLeg`;
      rig.rightLeg.name = `${who}RightLeg`;
      rig.leftArm.name = `${who}LeftArm`;
      rig.rightArm.name = `${who}RightArm`;
      if (rig.cigaretteTip) rig.cigaretteTip.name = `${who}Ember`;
      if (rig.backpack) rig.backpack.name = `${who}Backpack`;
    }
  }
  const called: Record<string, THREE.Object3D> = {
    Bag: epi.dayFlagerDroppedBag, Bike: epi.dayBike.group, FrontWheel: epi.dayBike.frontWheel, RearWheel: epi.dayBike.rearWheel,
    Generator: epi.generatorGroup, Flame: epi.cabinLampFlame, Notebook: epi.cabinNotebook, Board: epi.cabinPcbArtifact,
    Iron: epi.cabinSolderingIron, Drone: epi.nightDroneGroup, Beam: epi.nightDroneBeam, Shadows: epi.nightSilhouettes,
  };
  for (const [name, o] of Object.entries(called)) o.name = name;
  epi.eveningCabinGroup.children.find((o: THREE.Object3D) => o.position.x === -0.56 && o.position.y === 0.832).name = 'Drive';
  epi.nightHorizonGroup.children.find((o: THREE.Mesh) => o.material === epi.nightWindowMat).name = 'Window';
  for (const [act, name, group] of [['day_farm', 'farm', epi.dayFarmGroup], ['evening_cabin', 'cabin', epi.eveningCabinGroup], ['night_horizon', 'horizon', epi.nightHorizonGroup]]) {
    epi.applyBeat(EPILOGUE_BEATS.find((b) => b.act === act)!, true);
    // What the story of the epilogue hides and shows is up to Godot
    group.traverse((o: THREE.Object3D) => (o.visible = true));
    keep(name, group, { ...lookOf(epi.scene, epi.hemiLight, epi.sunLight), exposure: epi.renderer.toneMappingExposure });
  }
  return names;
}

/** A shared model at its usual height, upright and centred, with its ink lines. */
export function exportModel(slot: GlbTargetSlot): Promise<string> {
  const { root } = instantiateCustomGlb(slot, tex)!;
  root.name = '';
  return toGlb(forExport(root, new Map())!, slot);
}

/** The soft studio light the shiny things reflect: a 256×128 panorama as linear floats. The rooms
 *  have it with front and back the other way round; `turned` is the way the old game has it. */
export function environment(turned = false): number[] {
  const scene = new RoomEnvironment();
  const target = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  new THREE.CubeCamera(0.1, 100, target).update(renderer, scene);
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { cube: { value: target.texture } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      // Godot's panorama: u 0 looks along −Z, turning towards +X
      fragmentShader: `varying vec2 vUv; uniform samplerCube cube;
        void main() {
          float a = (vUv.x - 0.5) * 6.2831853, b = (vUv.y - 0.5) * 3.14159265; // first row = top
          vec3 d = vec3(sin(a) * cos(b), sin(-b), ${turned ? '' : '-'}cos(a) * cos(b));
          gl_FragColor = vec4(textureCube(cube, vec3(-d.x, d.y, d.z)).rgb, 1.0);
        }`,
    })
  );
  const flat = new THREE.WebGLRenderTarget(256, 128, { type: THREE.FloatType });
  renderer.setRenderTarget(flat);
  renderer.render(quad, new THREE.Camera());
  const px = new Float32Array(256 * 128 * 4);
  renderer.readRenderTargetPixels(flat, 0, 0, 256, 128, px);
  return Array.from(px, (v) => Math.round(v * 1e4) / 1e4);
}
