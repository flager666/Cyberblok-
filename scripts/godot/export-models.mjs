// Copies the shooter's models into the Godot project. Run: npm install && npm run models
//
// Files come out ready to use: meshopt and quantization are unpacked, textures lie next to the
// models. The shooter's craft are also laid flat for the arena (nose to +Z for enemies, −Z for the
// player, top up), scaled to the play field and centred, with `Hull`, a `Gun` that turns about its
// own Y axis where there is one, and an empty `Nozzle…` node for every engine.
import { mkdir } from 'node:fs/promises';
import { Document, getBounds, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { compactPrimitive, dequantize, joinPrimitives, prune, transformPrimitive as transformInPlace } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { BUNKER_PURPLE_HUE, gradeDrawnTexels, TANK_GREEN_HUE } from '../../src/three/shmupLooks.ts';

const from = new URL('../../public/models/', import.meta.url).pathname;
const to = new URL('../../godot/models/', import.meta.url).pathname;

/**
 * length: world units along the flight. top: axis of the file that faces up. grade: the drawn
 * texture is darkened for the shooter's light, with its red lights also repainted to other hues.
 * glow: the painted lights also go to `<name>_glow.jpg`, for a small craft against the grey deck.
 * gun: either a cut through one mesh (file axes: x up, y forward, z sideways; see shmupGun.ts) or
 * the nodes of a model made of parts. nozzles: fractions of the craft's width and height.
 */
const CRAFT = {
  shmup_player: { length: 1.9 * 1.22, top: 'z', player: true, nozzles: [[-0.13 / 1.9, 0], [0.13 / 1.9, 0]] },
  shmup_scout: { length: 1.1, top: 'z', glow: true, nozzles: [[0, 0]] },
  shmup_carrier: { length: 1.7, top: 'z', glow: true, nozzles: [[-0.11, 0.15], [0.11, 0.15]] },
  shmup_interceptor: { length: 1.55, top: 'x', nozzles: [[-0.087, 0], [0.087, 0]] },
  shmup_heavy: { length: 2.0, top: 'z', nozzles: [[-0.085, 0.3], [0.085, 0.3]] },
  shmup_cruiser: { length: 2.2, top: 'x', grade: {}, nozzles: [[-0.067, 0], [0.067, 0]] },
  shmup_hunter: { length: 3.0, top: 'x', nozzles: [[-0.087, 0], [0.087, 0]] },
  shmup_turret: {
    length: 1.6, top: 'x', grade: { green: TANK_GREEN_HUE },
    gun: { pivotY: 0.4, pivotZ: 0, reach: 0.23, minUp: 0.08, barrelHalfWidth: 0.08 },
  },
  shmup_bunker: {
    length: 1.5, top: 'x', grade: { purple: BUNKER_PURPLE_HUE },
    gun: { pivotY: 0.425, pivotZ: 0, reach: 0.3, minUp: 0, barrelHalfWidth: 0.18 },
  },
  shmup_battery: {
    length: 1.9, top: 'z', grade: { purple: BUNKER_PURPLE_HUE },
    gun: { nodes: ['tripo_part_1', 'tripo_part_2', 'tripo_part_4'], pivotX: 0, pivotY: 0.42 },
  },
  shmup_guardian: {
    length: 4.3, top: 'x', grade: {},
    gun: { pivotY: 0.42, pivotZ: 0, reach: 0.27, minUp: 0.03, barrelHalfWidth: 0.09 },
  },
};

const transformPrimitive = (prim, matrix) => (transformInPlace(prim, matrix), prim);

/** Column-major 4×4 products, as glTF stores them. */
const mul = (a, b) => {
  const out = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
};
const translate = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const apply = (m, [x, y, z]) => [0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);

/** File axes → arena axes with the nose to +Z (an enemy) or −Z (the player), at scale `s`. */
function orient(top, player, s) {
  // top z: (x, y, z) → (x, z, −y); top x: the model is first rolled a quarter turn about y
  const [ex, ey, ez] = top === 'z' ? [[1, 0, 0], [0, 0, -1], [0, 1, 0]] : [[0, 1, 0], [0, 0, -1], [-1, 0, 0]];
  const k = player ? 1 : -1; // half a turn about the vertical for enemies
  return [...[ex, ey, ez].flatMap(([x, y, z]) => [x * k * s, y * s, z * k * s, 0]), 0, 0, 0, 1];
}

/** Sorts triangles into gun and hull, keeping every connected shell whole. */
function splitShells(prim, cut) {
  const pos = prim.getAttribute('POSITION').getArray();
  const index = prim.getIndices().getArray();
  const parent = Array.from({ length: pos.length / 3 }, (_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const seen = new Map(); // vertices doubled along texture seams still belong to one shell
  for (let i = 0; i < parent.length; i++) {
    const key = [0, 1, 2].map((k) => pos[i * 3 + k].toFixed(4)).join();
    if (seen.has(key)) parent[find(i)] = find(seen.get(key));
    else seen.set(key, i);
  }
  for (let i = 0; i < index.length; i += 3) {
    parent[find(index[i])] = find(index[i + 1]);
    parent[find(index[i + 1])] = find(index[i + 2]);
  }
  const shells = new Map();
  for (const i of index) {
    const id = find(i);
    if (!shells.has(id)) shells.set(id, { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });
    const b = shells.get(id);
    for (let k = 0; k < 3; k++) {
      b.min[k] = Math.min(b.min[k], pos[i * 3 + k]);
      b.max[k] = Math.max(b.max[k], pos[i * 3 + k]);
    }
  }
  const onGun = new Set();
  for (const [id, { min, max }] of shells) {
    const y = (min[1] + max[1]) / 2 - cut.pivotY;
    const z = (min[2] + max[2]) / 2 - cut.pivotZ;
    const rides = (min[0] + max[0]) / 2 > cut.minUp && Math.hypot(y, z) < cut.reach;
    const barrel =
      y > 0 && max[0] > cut.minUp && max[2] - cut.pivotZ < cut.barrelHalfWidth && cut.pivotZ - min[2] < cut.barrelHalfWidth;
    if (rides || barrel) onGun.add(id);
  }
  const gun = [];
  const hull = [];
  for (let i = 0; i < index.length; i += 3) (onGun.has(find(index[i])) ? gun : hull).push(index[i], index[i + 1], index[i + 2]);
  if (!gun.length || !hull.length) throw new Error('the gun did not come apart');
  return { gun, hull };
}

/** Rebuilds the scene as Hull, Gun and Nozzle nodes in arena axes. */
function layOut(doc, spec) {
  const root = doc.getRoot();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  const parts = { Hull: [], Gun: [] };
  let pivot = null;
  for (const node of root.listNodes()) {
    if (!node.getMesh()) continue;
    const world = node.getWorldMatrix();
    for (const prim of node.getMesh().listPrimitives()) {
      if (!spec.gun || spec.gun.nodes) {
        const at = spec.gun?.nodes.includes(node.getName()) ? 'Gun' : 'Hull';
        parts[at].push(transformPrimitive(prim.clone(), world));
        if (at === 'Gun') pivot = apply(node.getParentNode()?.getWorldMatrix() ?? translate(0, 0, 0), [spec.gun.pivotX, spec.gun.pivotY, 0]);
        continue;
      }
      const { gun, hull } = splitShells(prim, spec.gun);
      for (const [name, list] of [['Hull', hull], ['Gun', gun]]) {
        const indices = doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(list)).setBuffer(root.listBuffers()[0]);
        parts[name].push(transformPrimitive(compactPrimitive(prim.clone().setIndices(indices)), world));
      }
      pivot = apply(world, [0, spec.gun.pivotY, spec.gun.pivotZ]);
    }
  }
  const all = [...parts.Hull, ...parts.Gun];
  const box = (m) => {
    const lo = [Infinity, Infinity, Infinity];
    const hi = lo.map(() => -Infinity);
    for (const p of all) {
      const a = p.getAttribute('POSITION').getArray();
      for (let i = 0; i < a.length; i += 3) apply(m, [a[i], a[i + 1], a[i + 2]]).forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); });
    }
    return { size: hi.map((v, k) => v - lo[k]), mid: hi.map((v, k) => (v + lo[k]) / 2) };
  };
  const unit = box(orient(spec.top, spec.player, 1));
  let m = orient(spec.top, spec.player, spec.length / unit.size[2]);
  const { size, mid } = box(m);
  m = mul(translate(-mid[0], -mid[1], -mid[2]), m);
  if (pivot) pivot = apply(m, pivot);

  for (const n of root.listNodes()) n.dispose();
  for (const [name, prims] of Object.entries(parts)) {
    if (!prims.length) continue;
    const at = name === 'Gun' ? pivot : [0, 0, 0];
    const baked = prims.map((p) => transformPrimitive(p, mul(translate(-at[0], -at[1], -at[2]), m)));
    const mesh = doc.createMesh(name).addPrimitive(baked.length > 1 ? joinPrimitives(baked) : baked[0]);
    scene.addChild(doc.createNode(name).setMesh(mesh).setTranslation(at));
  }
  (spec.nozzles ?? []).forEach(([fx, fy], i) => {
    const back = spec.player ? 1 : -1;
    scene.addChild(doc.createNode(`Nozzle${i + 1}`).setTranslation([fx * size[0] * back, fy * size[1], size[2] * 0.47 * back]));
  });
  return size;
}

async function graded(image, hue) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  gradeDrawnTexels(new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), hue);
  return sharp(data, { raw: info }).removeAlpha().jpeg({ quality: 92 }).toBuffer();
}

/** Only the orange and yellow lights of a texture, black elsewhere. */
async function lights(image) {
  const { data, info } = await sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 3) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    // red paint has hardly more green than blue, a light has
    if (r < 150 || b > r * 0.5 || g - b < r * 0.22) data[i] = data[i + 1] = data[i + 2] = 0;
  }
  return sharp(data, { raw: info }).resize(512, 512).jpeg({ quality: 88 }).toBuffer();
}

/**
 * WITEK's hull cracks and dissolves in a pattern that has to stay put on the plating while the mech
 * moves, so every vertex carries its place in the resting model as a colour (0..1 of the longest side).
 */
function markPlaces(doc) {
  const { min, max } = getBounds(doc.getRoot().listScenes()[0]);
  const side = Math.max(...max.map((v, i) => v - min[i]));
  for (const node of doc.getRoot().listNodes()) {
    const at = node.getSkin() ? [0, 0, 0] : node.getTranslation();
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      const place = prim.getAttribute('POSITION');
      const colors = new Uint8Array(place.getCount() * 4).fill(255);
      for (let i = 0; i < place.getCount(); i++) {
        place.getElement(i, []).forEach((v, k) => {
          colors[i * 4 + k] = Math.round(Math.max(0, Math.min(1, (v + at[k] - min[k]) / side)) * 255);
        });
      }
      const buffer = doc.getRoot().listBuffers()[0];
      prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setArray(colors).setNormalized(true).setBuffer(buffer));
    }
  }
}

await MeshoptDecoder.ready;
await mkdir(to, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const name of [...Object.keys(CRAFT), 'witek_ship', 'witek_mech']) {
  const spec = CRAFT[name];
  const doc = await io.read(`${from}${name}.glb`);
  await doc.transform(dequantize());
  const root = doc.getRoot();
  for (const ext of root.listExtensionsUsed()) {
    if (['EXT_meshopt_compression', 'KHR_mesh_quantization'].includes(ext.extensionName)) ext.dispose();
  }
  const size = spec && layOut(doc, spec);
  if (!spec) markPlaces(doc);
  await doc.transform(prune({ keepLeaves: true }));
  root.listBuffers().forEach((b, i) => b.setURI(`${name}${i || ''}.bin`));
  const kinds = new Map();
  for (const m of root.listMaterials()) {
    kinds.set(m.getBaseColorTexture(), 'color');
    kinds.set(m.getNormalTexture(), 'normal');
    kinds.set(m.getMetallicRoughnessTexture(), 'rough');
  }
  for (const t of root.listTextures()) {
    const kind = kinds.get(t);
    if (!kind) throw new Error(`${name}: an unknown texture`);
    if (kind === 'color' && spec?.grade) {
      const drawn = t.getImage();
      for (const [variant, hue] of Object.entries(spec.grade)) {
        await sharp(await graded(drawn, hue)).toFile(`${to}${name}_color_${variant}.jpg`);
      }
      t.setImage(await graded(drawn, null)).setMimeType('image/jpeg');
    }
    if (kind === 'color' && spec?.glow) await sharp(await lights(t.getImage())).toFile(`${to}${name}_glow.jpg`);
    t.setURI(`${name}_${kind}.${t.getMimeType() === 'image/png' ? 'png' : 'jpg'}`);
  }
  await io.write(`${to}${name}.gltf`, doc);
  const left = root.listExtensionsRequired().map((e) => e.extensionName);
  if (left.length) throw new Error(`${name} needs ${left}`);
  console.log(name, size?.map((v) => v.toFixed(2)).join(' × ') ?? '', root.listNodes().length, 'nodes');
}
