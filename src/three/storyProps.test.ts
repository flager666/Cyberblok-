import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import * as THREE from 'three';
import { MAPS } from '../game/maps';
import { createInitialState } from '../game/rules';
import type { ActNumber, StoryFlags } from '../game/types';
import { BUNDLED_GLB_ASSETS } from './bundledGlbLoader';
import { clearCustomGlbSlot, hasCustomGlbSlot, registerCustomGlbFromBuffer } from './customGlbRegistry';
import { buildPropModel } from './models';
import { modelBuffer } from './playerTestKit';
import { STORY_PROP_SLOTS } from './storyProps';
import type { TextureBank } from './textures';

const load = (slot: string) => {
  const asset = BUNDLED_GLB_ASSETS.find((a) => a.slot === slot)!;
  return registerCustomGlbFromBuffer(asset.slot, 't', asset.fileName, modelBuffer(asset.fileName), asset.options);
};

before(async () => {
  (globalThis as { self?: unknown }).self ??= globalThis;
  for (const slot of STORY_PROP_SLOTS) await load(slot);
});

const thing = (id: string) => Object.values(MAPS).flatMap((m) => m.interactables).find((o) => o.id === id)!;

/** What one sees of a thing: the models in it and every color and place of the parts built on them. */
function look(id: string, act: ActNumber = 3, flags: Partial<StoryFlags> = {}): { models: string[]; parts: string } {
  const { group } = buildPropModel(thing(id), {} as TextureBank, act, { ...createInitialState(true).flags, ...flags });
  group.updateMatrixWorld(true);
  const models: string[] = [];
  const parts: string[] = [];
  group.traverse((o) => {
    const slot = /^CustomGLB_Instance_(\w+)/.exec(o.name)?.[1];
    if (slot) models.push(slot);
    const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    parts.push(`${o.matrixWorld.elements.map((v) => v.toFixed(3))} ${mat?.color?.getHex()} ${mat?.emissive?.getHex()} ${mat?.emissiveIntensity}`);
  });
  return { models, parts: parts.join('\n') };
}

const MADE_OF: Record<string, readonly string[]> = {
  capsule_terminal: ['terminal_desk'],
  capsule_ddr4: ['ddr4_box'],
  capsule_bigos: ['bigos_tin'],
  capsule_jacket: ['jacket_iron'],
  server_main_console: ['test_console'],
  server_flager_desk: ['flager_console', 'swivel_chair'],
  server_coolant_valve: ['coolant_tank', 'valve_wheel'],
  street_transformer: ['transformer'],
  street_inpost_locker: ['parcel_locker', 'locker_door'],
  street_rysiek_stall: ['stall_frame', 'stall_goods'],
  street_paulina_crate: ['hydro_crate', 'hydro_lid'],
  den_crt: ['crt_wall'],
  den_jar: ['danek_stool'],
  shed_synth_grass: ['potted_grass'],
  shed_copper_wires: ['copper_crate'],
};

test('Every prop of the story stands there as its model', () => {
  for (const [id, slots] of Object.entries(MADE_OF)) {
    const { models } = look(id);
    for (const slot of slots) assert.ok(models.includes(slot), `${id}: ${slot} among ${models}`);
  }
});

test('Without the files the simple versions stand in', async () => {
  for (const slot of STORY_PROP_SLOTS) clearCustomGlbSlot(slot);
  for (const id of Object.keys(MADE_OF)) assert.deepEqual(look(id).models.filter((m) => (STORY_PROP_SLOTS as readonly string[]).includes(m)), [], id);
  for (const slot of STORY_PROP_SLOTS) await load(slot);
  assert.ok(STORY_PROP_SLOTS.every((slot) => hasCustomGlbSlot(slot)));
});

test('What the story changes is still to be seen on the models', () => {
  const states: Array<[string, Array<[ActNumber, Partial<StoryFlags>]>]> = [
    ['capsule_terminal', [[1, {}], [2, { kondzioArrived: true }], [3, { witekPinged: true }], [1, { terminalOverclocked: true }], [1, { gpuOutcome: 'mounted' }]]],
    ['server_main_console', [[3, { thermalCrisisActive: false }], [3, { thermalCrisisActive: true, serverCooled: false }], [5, {}], [5, { sharedLastCig: true }]]],
    ['server_flager_desk', [[3, {}], [5, {}], [5, { sharedLastCig: true }]]],
    ['server_coolant_valve', [[3, {}], [3, { serverCooled: true }]]],
    ['street_inpost_locker', [[2, {}], [2, { fifiQuestStarted: true }], [2, { fifiLockerOpened: true }]]],
    ['street_paulina_crate', [[2, {}], [2, { paulinaCrateOpened: true }]]],
    ['street_rysiek_stall', [[2, { logsInspected: true }], [3, { gpuAcquired: true }], [3, { rysiekClosed: true }]]],
    ['den_jar', [[3, { danekStage: 'c1_gather' }], [3, { danekStage: 'c1_vision' }], [3, {}]]],
  ];
  for (const [id, ways] of states) {
    const seen = ways.map(([act, flags]) => look(id, act, flags).parts);
    assert.equal(new Set(seen).size, seen.length, id);
  }
});
