/**
 * The people, for Godot: every model as glTF with its textures next to it, all the movements the old
 * game bakes or carries over from other models, and the recordings Fagatka's movement is picked from.
 * `godot/characters/import_character.gd` puts the movements on the skeleton when Godot imports the model.
 * The bed of the prologue is measured by export-rooms.mjs, so that one runs first.
 *   npm --prefix scripts/godot run characters      (names of models: only those)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { NodeIO, type Material } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, prune } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { getCustomGlbClip, getCustomGlbSlotSummary, instantiateCustomGlb, updateCustomGlbOptions, type GlbTargetSlot } from '../../src/three/customGlbRegistry';
import { readMotionLibrary } from '../../src/three/motionLibrary';
import { bakeLyingClips, bakeStandUpClip } from '../../src/three/prologueChoreography';
import { measureLocomotionClip, resolveHumanoidRig } from '../../src/three/proceduralGait';
import { bakeEpilogueClips, EPILOGUE_SLOTS, type HeroId } from '../../src/three/epilogueCast';
import { EASY_RUN_CLIP, EASY_RUN_STEP, LIVING_RUN_CLIP } from '../../src/three/livingRun';
import { EASY_WALK_CLIP, EASY_WALK_STEP, LIVING_WALK_CLIP, LIVING_WALK_STEP } from '../../src/three/livingWalk';
import { CAST, fileOf, loadCast } from './cast';

const root = new URL('../../', import.meta.url).pathname;
const out = `${root}godot/characters/`;
mkdirSync(out, { recursive: true });

/** A header in JSON and then the numbers: the length of the header (4 bytes), the header padded to 4, the data. */
function pack(header: Record<string, unknown>, data: Buffer): Buffer {
  let text = Buffer.from(JSON.stringify(header));
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const length = Buffer.alloc(4);
  length.writeUInt32LE(text.length);
  return Buffer.concat([length, text, data]);
}

/** Colours of matt things stay below what glows, as the old game's comic shading has it (celStyle.ts). */
function tone(m: Material): void {
  const [r, g, b, a] = m.getBaseColorFactor();
  const glows = m.getEmissiveFactor().some((v) => v > 0.01);
  const most = m.getBaseColorTexture() ? 0.68 : 0.74;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (!glows && lum > most) m.setBaseColorFactor([(r * most) / lum, (g * most) / lum, (b * most) / lum, a]);
  m.setMetallicRoughnessTexture(null).setOcclusionTexture(null);
}

function movements(slot: GlbTargetSlot, model: THREE.Object3D): Buffer {
  const bones: THREE.Object3D[] = [];
  model.traverse((o) => (o as THREE.Bone).isBone && bones.push(o));
  const at = new Map(bones.map((b, i) => [b.name, i]));
  const parts: Buffer[] = [];
  let size = 0;
  const known = new Map<string, number>();
  const put = (a: Float32Array | Int16Array) => {
    const bytes = Buffer.from(a.buffer, a.byteOffset, a.byteLength);
    const key = bytes.toString('base64');
    if (known.has(key)) return known.get(key)!;
    known.set(key, size);
    const start = size;
    const padded = Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4)]);
    parts.push(padded);
    size += padded.length;
    return start;
  };
  const own = getCustomGlbSlotSummary(slot)!.animationNames.map((name) => getCustomGlbClip(slot, name, model)!);
  const film = slot === 'player_underwear' ? prologue(slot) : null;
  const who = (Object.keys(EPILOGUE_SLOTS) as HeroId[]).find((h) => EPILOGUE_SLOTS[h] === slot);
  const clips = [...own, ...(film?.clips ?? []), ...(who ? epilogue(who, slot) : [])].map((clip) => {
    const { name } = clip;
    const tracks = clip.tracks.flatMap((t) => {
      const [bone, what] = t.name.split('.').length === 2 ? t.name.split('.') : [t.name.slice(0, t.name.lastIndexOf('.')), t.name.slice(t.name.lastIndexOf('.') + 1)];
      const i = at.get(bone);
      if (i === undefined) throw new Error(`${slot} ${name}: no bone ${bone}`);
      const width = what === 'quaternion' ? 4 : 3;
      let { times, values } = t as unknown as { times: Float32Array; values: Float32Array };
      const still = values.every((v, k) => Math.abs(v - values[k % width]) < 1e-6);
      if (what === 'scale') {
        if (!values.every((v) => Math.abs(v - 1) < 1e-3)) throw new Error(`${slot} ${name}: ${bone} changes size`);
        return [];
      }
      if (still) [times, values] = [times.slice(0, 1), values.slice(0, width)];
      const rest = what === 'position' ? bones[i].position.toArray() : [];
      if (still && what === 'position' && rest.every((v, k) => Math.abs(v - values[k]) < 1e-5)) return [];
      if (what === 'quaternion') {
        const small = new Int16Array(values.length);
        for (let k = 0; k < values.length; k++) small[k] = Math.round(Math.max(-1, Math.min(1, values[k])) * 32767);
        return [[i, 0, times.length, put(Float32Array.from(times)), put(small)]];
      }
      return [[i, 1, times.length, put(Float32Array.from(times)), put(Float32Array.from(values))]];
    });
    return { name, length: clip.duration, tracks };
  });
  return pack({ bones: bones.map((b) => b.name), clips, gait: gaitOf(slot, model), seat_back: film?.seatBack }, Buffer.concat(parts));
}

/** Asleep, startled and getting up, made for the bunk of the prologue (prologueScene.ts). */
function prologue(slot: GlbTargetSlot): { clips: THREE.AnimationClip[]; seatBack: number } {
  const set = JSON.parse(readFileSync(`${root}godot/rooms/films/capsule.gltf`, 'utf8'));
  const { top } = set.nodes.find((n: { extras?: { bunk?: unknown } }) => n.extras?.bunk).extras.bunk;
  const fresh = () => {
    const { root: whole, model } = instantiateCustomGlb(slot, null)!;
    whole.updateMatrixWorld(true);
    return [model, resolveHumanoidRig(model)!] as const;
  };
  const { sleep, jolt } = bakeLyingClips(...fresh());
  const { clip, seatBack } = bakeStandUpClip(...fresh(), top);
  return { clips: [sleep, jolt, clip], seatBack };
}

/** The movements only the epilogue has (epilogueCast.ts). */
function epilogue(who: HeroId, slot: GlbTargetSlot): THREE.AnimationClip[] {
  const { root: whole, model } = instantiateCustomGlb(slot, null)!;
  return bakeEpilogueClips(who, whole, model);
}

/** Stride and timing of the walks and runs the player's animator blends (customGlbRegistry.ts), in the model's units. */
function gaitOf(slot: GlbTargetSlot, model: THREE.Object3D): Record<string, unknown> | undefined {
  if (!getCustomGlbSlotSummary(slot)!.hasProceduralGait) return undefined;
  const parent = model.parent!;
  model.removeFromParent();
  updateCustomGlbOptions(slot, { lockRootMotion: false });
  const rig = resolveHumanoidRig(model)!;
  const measure = (name: string, stride?: number) => measureLocomotionClip(model, rig, getCustomGlbClip(slot, name, model)!, stride)!;
  const walk = measure('walk').strideLength;
  const run = measure('run').strideLength;
  const all = [
    measure(LIVING_WALK_CLIP, walk * LIVING_WALK_STEP), measure(EASY_WALK_CLIP, walk * EASY_WALK_STEP),
    measure(LIVING_RUN_CLIP, run), measure(EASY_RUN_CLIP, run * EASY_RUN_STEP),
  ];
  updateCustomGlbOptions(slot, { lockRootMotion: true });
  parent.add(model);
  parent.updateMatrixWorld(true);
  return Object.fromEntries(all.map((m) => [m.clipName, { stride: m.strideLength, cycles: m.cycles, offset: m.leftForwardAt, contact: m.contactDelay }]));
}

async function save(io: NodeIO, slot: GlbTargetSlot): Promise<void> {
  const { model, root: whole } = instantiateCustomGlb(slot, null)!;
  const doc = await io.read(`${root}public/models/${fileOf(slot)}`);
  await doc.transform(dequantize());
  const r = doc.getRoot();
  for (const a of r.listAnimations()) {
    for (const s of [...a.listSamplers(), ...a.listChannels()]) s.dispose();
    a.dispose();
  }
  r.listMaterials().forEach(tone);
  for (const ext of r.listExtensionsUsed()) if (['EXT_meshopt_compression', 'KHR_mesh_quantization'].includes(ext.extensionName)) ext.dispose();
  // The bones at rest, as the old game holds them
  const byName = new Map(r.listNodes().map((n) => [n.getName(), n]));
  model.traverse((o) => {
    if (!(o as THREE.Bone).isBone) return;
    const n = byName.get(o.name);
    if (!n) throw new Error(`${slot}: no node ${o.name}`);
    n.setTranslation(o.position.toArray()).setRotation(o.quaternion.toArray() as [number, number, number, number]).setScale(o.scale.toArray());
  });
  for (const n of r.listNodes()) if (n.getMesh()) n.setName('Body').setExtras({ look: 'cel', shadow: true });
  // Stands on the floor at its height
  const inner = model.parent!;
  const scene = r.listScenes()[0];
  // (`inner` stands in a node that only turns it round to face +z)
  const turn = inner.parent!.quaternion;
  const stand = doc.createNode('Stand')
    .setTranslation(inner.position.clone().applyQuaternion(turn).toArray())
    .setRotation(turn.toArray() as [number, number, number, number])
    .setScale(inner.scale.toArray());
  for (const c of scene.listChildren()) stand.addChild(c);
  scene.addChild(stand);
  void whole;
  await doc.transform(prune({ keepLeaves: true, keepExtras: true }));
  r.listBuffers().forEach((b, i) => b.setURI(`${slot}${i || ''}.bin`));
  for (const m of r.listMaterials()) {
    for (const [t, kind] of [[m.getBaseColorTexture(), 'color'], [m.getNormalTexture(), 'normal'], [m.getEmissiveTexture(), 'glow']] as const) {
      t?.setURI(`${slot}_${kind}.${t.getMimeType() === 'image/png' ? 'png' : 'jpg'}`);
    }
  }
  await io.write(`${out}${slot}.gltf`, doc);
  if (r.listExtensionsRequired().length) throw new Error(`${slot} needs ${r.listExtensionsRequired().map((e) => e.extensionName)}`);
  const moves = resolveHumanoidRig(model) !== null;
  if (moves) writeFileSync(`${out}${slot}.clips`, movements(slot, model));
  const settings = `${out}${slot}.gltf.import`;
  if (!existsSync(settings) || readFileSync(settings, 'utf8').includes('import_script/path=""')) {
    writeFileSync(settings, `[remap]\n\nimporter="scene"\nimporter_version=1\ntype="PackedScene"\n\n[deps]\n\nsource_file="res://characters/${slot}.gltf"\n\n[params]\n\nimport_script/path="res://characters/import_character.gd"\nmeshes/generate_lods=false\nmeshes/create_shadow_meshes=false\nmeshes/light_baking=0\nanimation/import=false\n`);
  }
  console.log(slot, moves ? `${getCustomGlbSlotSummary(slot)!.animationCount} movements` : 'stands still');
}

/** The recordings, laid out for searching: arrays one after another, named in the header. */
function saveRecordings(): void {
  const file = readFileSync(`${root}public/models/fagatka_ruch.glb`);
  const lib = readMotionLibrary(new Uint8Array(file).buffer);
  const parts: Buffer[] = [];
  const arrays: Record<string, [number, number]> = {};
  let size = 0;
  const put = (name: string, a: Float32Array | Int32Array) => {
    arrays[name] = [size, a.byteLength];
    parts.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
    size += a.byteLength;
  };
  // Seven groups of four, so that Godot can compare four at once; the 28th is always 0
  const wide = (from: Float32Array) => {
    const to = new Float32Array((from.length / 27) * 28);
    for (let f = 0; f < from.length / 27; f++) to.set(from.subarray(f * 27, f * 27 + 27), f * 28);
    return to;
  };
  put('turns', lib.turns);
  put('hips', lib.hips);
  put('speed', lib.speed);
  put('root', lib.root);
  put('balls', lib.balls);
  put('shoulders', lib.shoulders);
  put('down', Int32Array.from(lib.down));
  put('stance', lib.stance);
  put('take_of', Int32Array.from(lib.takeOf));
  put('features', wide(lib.features));
  const { fps, count, bones, parent, twin, takes, ballHeight } = lib;
  writeFileSync(`${out}fagatka.moves`, pack({ fps, count, bones, parent, twin, takes, ball_height: ballHeight, scale: Array.from(lib.scale), arrays }, Buffer.concat(parts)));
  console.log(`${count} recorded frames, ${takes.length} takes`);
}

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
await loadCast();
const wanted = CAST.filter((slot) => process.argv.includes(slot));
for (const slot of wanted.length ? wanted : CAST) await save(io, slot);
if (!wanted.length) saveRecordings();
