/**
 * The locations, for Godot: every room, every thing in it in each state the story can put it in, and
 * the models they share, as glTF with textures next to them. The old game's own code builds them in
 * Chromium (rooms-page.ts); `godot/rooms/import_room.gd` turns them into scenes.
 *   npm --prefix scripts/godot run rooms -- capsule street      (no name: all of them; `films`: only
 *   the sets of the prologue and the epilogue; the name of a model: only that model)
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld } from '@gltf-transform/functions';
import sharp from 'sharp';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../../', import.meta.url).pathname;
const out = `${root}godot/rooms/`;
const ALL = ['capsule', 'corridor', 'basement', 'danek_den', 'street', 'alley', 'shed', 'server_room'];
/** Models without a skeleton; the characters come with their movements (export-characters.mjs). */
const STILL = ['bed', 'camera', 'floor_vent', 'door', 'vending', 'old_router', 'boiler', 'hazmat_drums', 'storage_rack', 'fuse_box',
  'crypto_miner', 'kartofel_scrap', 'streetlamp', 'ewaste_pile', 'street_junction', 'shed_door', 'beer_cans',
  'terminal_desk', 'ddr4_box', 'bigos_tin', 'jacket_iron', 'holo_projector', 'test_console', 'flager_console', 'swivel_chair', 'coolant_tank', 'valve_wheel', 'transformer', 'parcel_locker', 'locker_door', 'stall_frame', 'stall_goods', 'hydro_crate', 'hydro_lid', 'crt_wall', 'danek_stool', 'potted_grass', 'copper_crate',
  'store_247', 'metro_entrance', 'signs_block', 'signs_far', 'signs_alley', 'tin_shelter'];
const PEOPLE = ['hologram', 'npc', 'npc_melci', 'jasnowidz', 'flager', 'cyber_goat'];
const films = process.argv.includes('films');
const rooms = process.argv.slice(2).filter((a) => ALL.includes(a));
const models = process.argv.slice(2).filter((a) => STILL.includes(a));
const some = rooms.length || films || models.length;

/** The cel pass keeps the materials it would replace: Godot has its own cel shader. */
function keepMaterials(code) {
  const start = code.indexOf('  const toon = new THREE.MeshToonMaterial({');
  const end = code.indexOf('  return toon;', start);
  if (start < 0 || end < 0) throw new Error('celStyle.ts has changed');
  return `${code.slice(0, start)}
    const kept = (mat.userData.kept ??= Object.assign(mat.clone(), { userData: { cel: true } }));
    kept.color.copy(tmpColor);
    kept.emissiveIntensity = emissiveIntensity;
    return kept as unknown as THREE.MeshToonMaterial;
${code.slice(end + '  return toon;'.length)}`;
}

const server = await createServer({
  root,
  configFile: `${root}vite.config.ts`,
  logLevel: 'error',
  cacheDir: `${root}node_modules/.vite-rooms`,
  server: { port: 3127, hmr: false, watch: null },
  plugins: [{
    name: 'keep-materials', enforce: 'pre',
    transform: (code, id) => (id.split('?')[0].endsWith('/src/three/celStyle.ts') ? keepMaterials(code) : undefined),
  }],
});
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('page error:', String(e)));
await page.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
await page.goto('http://localhost:3127/blank');
const call = (name, ...args) => page.evaluate(async ([n, a]) => (await import('/scripts/godot/rooms-page.ts'))[n](...a), [name, args]);

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
mkdirSync(`${out}textures`, { recursive: true });
mkdirSync(`${out}models`, { recursive: true });

/** Unpacks a GLB to `name.gltf`; textures are shared by all files and named after their content. */
async function save(base64, name) {
  const doc = await io.readBinary(Buffer.from(base64, 'base64'));
  doc.setLogger(new Logger(Logger.Verbosity.WARN));
  await doc.transform(dedup(), prune({ keepExtras: true, keepLeaves: true }), weld());
  const up = '../'.repeat(name.split('/').length - 1);
  for (const t of doc.getRoot().listTextures()) {
    const png = Buffer.from(t.getImage());
    const img = sharp(png);
    const clear = (await img.metadata()).hasAlpha && !(await img.stats()).isOpaque;
    const file = `${createHash('sha1').update(png).digest('hex').slice(0, 12)}.${clear ? 'png' : 'jpg'}`;
    const path = `${out}textures/${file}`;
    if (!existsSync(path)) {
      writeFileSync(path, clear ? await img.png({ compressionLevel: 9 }).toBuffer() : await img.flatten().jpeg({ quality: 90, chromaSubsampling: '4:4:4' }).toBuffer());
    }
    t.setImage(readFileSync(path)).setMimeType(clear ? 'image/png' : 'image/jpeg').setURI(`${up}textures/${file}`);
  }
  mkdirSync(`${out}${name}`.replace(/\/[^/]*$/, ''), { recursive: true });
  const { json, resources } = await io.writeJSON(doc, { basename: name.split('/').pop() });
  writeFileSync(`${out}${name}.gltf`, JSON.stringify(json));
  for (const [uri, data] of Object.entries(resources)) if (uri.endsWith('.bin')) writeFileSync(`${out}${name}.bin`, data);
  const settings = `${out}${name}.gltf.import`;
  if (!existsSync(settings) || readFileSync(settings, 'utf8').includes('import_script/path=""')) {
    writeFileSync(settings, `[remap]\n\nimporter="scene"\nimporter_version=1\ntype="PackedScene"\n\n[deps]\n\nsource_file="res://rooms/${name}.gltf"\n\n[params]\n\nimport_script/path="res://rooms/import_room.gd"\nmeshes/generate_lods=false\nmeshes/create_shadow_meshes=false\nmeshes/light_baking=0\n`);
  }
}

/** RGBE, the format of .hdr files. */
function hdr(px, w, h) {
  const body = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const m = Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
    if (m < 1e-6) continue;
    const e = Math.ceil(Math.log2(m) + 1e-9);
    for (let k = 0; k < 3; k++) body[i * 4 + k] = Math.min(255, Math.floor((px[i * 4 + k] / 2 ** e) * 256));
    body[i * 4 + 3] = e + 128;
  }
  return Buffer.concat([Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`), body]);
}

const t0 = Date.now();
const said = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s  ${s}`);
await call('loadModels', [...STILL, ...PEOPLE]);
said('models loaded');
writeFileSync(`${out}studio.hdr`, hdr(await call('environment'), 256, 128));
const slots = !some || !existsSync(`${out}models/bed.gltf`) ? STILL : models;
if (slots.length) {
  for (const slot of slots) await save(await call('exportModel', slot), `models/${slot}`);
  said('models saved');
}
const indexFile = `${out}rooms.json`;
const index = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : {};
for (const id of some ? rooms : ALL) {
  const plan = await call('planRoom', id);
  plan.warnings.forEach((w) => console.log(`  ! ${w}`));
  const names = [];
  const name = (v, label) => {
    const local = [...new Set(v.list.map((x) => x.file))];
    local.forEach((f, i) => (names[f] = `${id}/${label}${local.length > 1 ? `_${i + 1}` : ''}`));
    // Flags that were looked at but change nothing are left out
    let { flags, list } = v;
    for (const f of v.flags) {
      const rest = flags.filter((g) => g !== f);
      const by = new Map();
      if (list.every((x) => {
        const key = JSON.stringify([x.act, ...rest.map((g) => x.flags[g])]);
        if (!by.has(key)) by.set(key, x);
        return by.get(key).file === x.file;
      })) [flags, list] = [rest, [...by.values()]];
    }
    return { flags, variants: list.map((x) => [x.act, ...flags.map((f) => x.flags[f]), names[x.file]]) };
  };
  index[id] = { room: name(plan.room, 'room'), things: Object.fromEntries(Object.entries(plan.things).map(([k, v]) => [k, name(v, k)])) };
  for (let i = 0; i < plan.files; i++) await save(await call('exportFile', i), names[i]);
  said(`${id}: ${plan.files} files`);
}
writeFileSync(indexFile, `${JSON.stringify(index)}\n`);
if (films || !some) {
  await call('loadModels', ['player']);
  const names = await call('planFilms');
  mkdirSync(`${out}films`, { recursive: true });
  writeFileSync(`${out}films/studio.hdr`, hdr(await call('environment', true), 256, 128));
  for (const [i, name] of names.entries()) await save(await call('exportFile', i), `films/${name}`);
  said(`films: ${names.length} files`);
}
await browser.close();
await server.close();
process.exit(0);
