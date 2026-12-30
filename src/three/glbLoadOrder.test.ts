import test from 'node:test';
import assert from 'node:assert/strict';
import { BUNDLED_GLB_ASSETS, pickNextBundledAsset } from './bundledGlbLoader';
import { getCustomGlbSlotsVersion, hasCustomGlbSlot, recordGlbSlotUsage } from './customGlbRegistry';

test('preload order: wanted slots first, graft sources before the asset that needs them', () => {
  const q = [
    { slot: 'bed' },
    { slot: 'hologram' },
    { slot: 'jasnowidz', graftClips: [{ from: 'hologram' }, { from: 'player' }] },
    { slot: 'streetlamp' },
  ];
  assert.equal(pickNextBundledAsset(q, new Set())?.slot, 'bed');
  assert.equal(pickNextBundledAsset(q, new Set(['streetlamp']))?.slot, 'streetlamp');
  assert.equal(pickNextBundledAsset(q, new Set(['jasnowidz']))?.slot, 'hologram');
  assert.equal(pickNextBundledAsset(q.slice(2), new Set(['jasnowidz']))?.slot, 'jasnowidz');
  assert.equal(pickNextBundledAsset([], new Set()), undefined);
});

test('preload order: draining the real asset list with priorities loads every asset once', () => {
  const remaining = [...BUNDLED_GLB_ASSETS];
  const loaded: string[] = [];
  const wanted = new Set(['streetlamp', 'jasnowidz', 'npc_melci']);
  for (let a = pickNextBundledAsset(remaining, wanted); a; a = pickNextBundledAsset(remaining, wanted)) {
    remaining.splice(remaining.indexOf(a), 1);
    for (const g of a.graftClips ?? []) {
      if (BUNDLED_GLB_ASSETS.some((b) => b.slot === g.from)) assert.ok(loaded.includes(g.from), `${g.from} before ${a.slot}`);
    }
    loaded.push(a.slot);
  }
  assert.equal(loaded.length, BUNDLED_GLB_ASSETS.length);
  assert.ok(loaded.indexOf('streetlamp') < loaded.indexOf('bed'));
});

test('preload order: Fagatka comes before the models of the room she stands in', () => {
  const basement = new Set(['old_router', 'boiler', 'hazmat_drums', 'storage_rack', 'fuse_box', 'door', 'player']);
  assert.equal(pickNextBundledAsset(BUNDLED_GLB_ASSETS, basement)?.slot, 'player');
});

test('recordGlbSlotUsage collects asked-for slots, also nested and unloaded ones', () => {
  const { result, slots } = recordGlbSlotUsage(() => {
    hasCustomGlbSlot('streetlamp');
    const inner = recordGlbSlotUsage(() => hasCustomGlbSlot('npc'));
    assert.deepEqual([...inner.slots], ['npc']);
    return 7;
  });
  assert.equal(result, 7);
  assert.deepEqual([...slots].sort(), ['npc', 'streetlamp']);
  assert.equal(getCustomGlbSlotsVersion(['streetlamp', 'nonexistent']), 0);
  // outside a recording nothing is collected
  hasCustomGlbSlot('door');
  assert.ok(!slots.has('door'));
});
