// Copies the shooter's models into the Godot project, unpacking meshopt and quantization so the
// import depends on no glTF extension; textures go next to the models, once, so they can be edited. Run: npm install && npm run models (in scripts/godot).
import { mkdir } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';

const from = new URL('../../public/models/', import.meta.url).pathname;
const to = new URL('../../godot/models/', import.meta.url).pathname;
const names = [
  'player', 'interceptor', 'heavy', 'turret', 'bunker', 'battery', 'hunter', 'cruiser', 'guardian',
].map((n) => `shmup_${n}`).concat('witek_ship', 'witek_mech');

await MeshoptDecoder.ready;
await mkdir(to, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const name of names) {
  const doc = await io.read(`${from}${name}.glb`);
  await doc.transform(dequantize());
  for (const ext of doc.getRoot().listExtensionsUsed()) {
    if (['EXT_meshopt_compression', 'KHR_mesh_quantization'].includes(ext.extensionName)) ext.dispose();
  }
  const root = doc.getRoot();
  root.listBuffers().forEach((b, i) => b.setURI(`${name}${i || ''}.bin`));
  const kinds = new Map();
  for (const m of root.listMaterials()) {
    kinds.set(m.getBaseColorTexture(), 'color');
    kinds.set(m.getNormalTexture(), 'normal');
    kinds.set(m.getMetallicRoughnessTexture(), 'rough');
    kinds.set(m.getEmissiveTexture(), 'glow');
  }
  root.listTextures().forEach((t, i) => {
    t.setURI(`${name}_${kinds.get(t) ?? 'map'}${i > 3 ? i : ''}.${t.getMimeType() === 'image/png' ? 'png' : 'jpg'}`);
  });
  await io.write(`${to}${name}.gltf`, doc);
  const left = root.listExtensionsRequired().map((e) => e.extensionName);
  console.log(name, root.listTextures().map((t) => t.getURI()).join(' '), left.length ? `needs ${left}` : '');
}
