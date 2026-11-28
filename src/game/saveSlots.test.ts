import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialState } from './rules';
import {
  buildExportFilename,
  deleteSaveSlot,
  findRecommendedImportSlot,
  formatPlayTime,
  getLatestSaveSlot,
  hasAnySavedSlot,
  importBundleIntoStore,
  importSingleRecordIntoSlot,
  LEGACY_SAVE_KEY,
  loadFromSlot,
  parseImportedSaveJson,
  readSaveStore,
  renameSaveSlot,
  saveToSlot,
  serializeBundleExport,
  serializeSlotExport,
  type StorageLike,
} from './saveSlots';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

test('saveToSlot, loadFromSlot, renameSaveSlot and deleteSaveSlot manage all 6 slots cleanly', () => {
  const storage = createMemoryStorage();
  const base = createInitialState(true);
  const stateAct2 = {
    ...base,
    act: 2 as const,
    mapId: 'street' as const,
    playerX: 10.2,
    playerY: 6.4,
    playTimeSeconds: 425,
    activeModal: 'inventory' as const,
    toast: { id: 1, text: 'Transient', tone: 'info' as const },
    stats: { ...base.stats, kredyty: 260 },
  };

  // Save into manual_1 with custom name and quicksave at a later timestamp
  const r1 = saveToSlot('manual_1', stateAct2, 'Przed Ryśkiem BGA', storage, new Date('2026-11-25T10:00:00Z'));
  assert.equal(r1.ok, true);
  assert.equal(r1.record?.label, 'Przed Ryśkiem BGA');
  assert.equal(r1.record?.meta.act, 2);
  assert.equal(r1.record?.meta.kredyty, 260);
  assert.equal(r1.record?.state.activeModal, null);
  assert.equal(r1.record?.state.toast, null);

  const rQuick = saveToSlot('quicksave', { ...base, act: 3 as const, mapId: 'capsule' as const }, undefined, storage, new Date('2026-11-25T11:30:00Z'));
  assert.equal(rQuick.ok, true);
  assert.equal(hasAnySavedSlot(rQuick.store), true);

  // Latest chronological slot should be quicksave
  const latest = getLatestSaveSlot(rQuick.store);
  assert.equal(latest?.slotId, 'quicksave');

  // Recommended next manual slot skips occupied manual_1
  assert.equal(findRecommendedImportSlot(rQuick.store), 'manual_2');

  // Rename manual_1
  const renamed = renameSaveSlot('manual_1', 'Negocjacje 1080 Ti', storage);
  assert.equal(renamed.ok, true);
  assert.equal(renamed.store.slots.manual_1?.label, 'Negocjacje 1080 Ti');

  // Load strips invalid dialogue IDs safely
  const withStaleDialogue = { ...stateAct2, activeDialogueId: 'nonexistent_node_xyz' };
  saveToSlot('manual_2', withStaleDialogue, 'Stale dialogue check', storage);
  const loaded = loadFromSlot('manual_2', storage, new Set(['act1_intro_1']));
  assert.equal(loaded.ok, true);
  assert.equal(loaded.state?.activeDialogueId, null);
  assert.equal(loaded.state?.stats.kredyty, 260);

  // Delete manual_1 and verify empty load error
  const deleted = deleteSaveSlot('manual_1', storage);
  assert.equal(deleted.ok, true);
  assert.equal(deleted.store.slots.manual_1, undefined);
  const missingLoad = loadFromSlot('manual_1', storage);
  assert.equal(missingLoad.ok, false);
});

test('readSaveStore automatically migrates legacy single-save localStorage key into autosave slot', () => {
  const storage = createMemoryStorage();
  const legacyPayload = {
    act: 2,
    mapId: 'capsule',
    stats: { lutownica: 4, skrypty: 3, antyJulek: 2, ping: 20, kredyty: 190, autonomia: 5 },
    flags: { tookJacket: true, routerFixed: true, logsInspected: true },
  };
  storage.setItem(LEGACY_SAVE_KEY, JSON.stringify(legacyPayload));

  const store = readSaveStore(storage);
  assert.ok(store.slots.autosave);
  assert.equal(store.slots.autosave.meta.act, 2);
  assert.equal(store.slots.autosave.meta.kredyty, 190);
  // Migrated legacy save receives all newer default flags safely
  assert.equal(store.slots.autosave.state.flags.gpuOutcome, 'none');
  assert.equal(store.slots.autosave.state.flags.fifiQuestCompleted, false);
});

test('JSON export and import support single slot, multi-slot bundle, legacy raw state, and reject malformed files', () => {
  const storageA = createMemoryStorage();
  const base = createInitialState(true);
  const s1 = saveToSlot('manual_1', { ...base, act: 2 as const, stats: { ...base.stats, kredyty: 310 } }, 'Akt II Zaułek', storageA);
  const s2 = saveToSlot('quicksave', { ...base, act: 4 as const, mode: 'cyberspace' as const, stats: { ...base.stats, kredyty: 900 } }, 'Boss Witek', storageA);
  assert.ok(s1.record && s2.record);

  // 1. Single export & parse & import into fresh browser storage
  const singleJson = serializeSlotExport(s1.record);
  const singleFile = buildExportFilename('single', s1.record, new Date('2026-11-25T12:00:00Z'));
  assert.equal(singleFile, 'cyberblok4-manual-1-akt2-2026-11-25.json');

  const parsedSingle = parseImportedSaveJson(singleJson);
  assert.equal(parsedSingle.ok, true);
  assert.equal(parsedSingle.kind, 'single');
  const storageB = createMemoryStorage();
  const importedSingle = importSingleRecordIntoSlot('manual_3', parsedSingle.record, storageB);
  assert.equal(importedSingle.ok, true);
  assert.equal(importedSingle.store.slots.manual_3?.meta.kredyty, 310);
  assert.equal(importedSingle.store.slots.manual_3?.label, 'Akt II Zaułek');

  // 2. Bundle export & parse & import
  const bundleJson = serializeBundleExport(s2.store);
  const bundleFile = buildExportFilename('bundle', undefined, new Date('2026-11-25T12:00:00Z'));
  assert.equal(bundleFile, 'cyberblok4-zapisy-komplet-2026-11-25.json');

  const parsedBundle = parseImportedSaveJson(bundleJson);
  assert.equal(parsedBundle.ok, true);
  assert.equal(parsedBundle.kind, 'bundle');
  assert.equal(parsedBundle.records.length, 2);

  const storageC = createMemoryStorage();
  const importedBundle = importBundleIntoStore(parsedBundle.records, storageC);
  assert.equal(importedBundle.ok, true);
  assert.equal(importedBundle.importedCount, 2);
  assert.equal(importedBundle.store.slots.quicksave?.meta.mode, 'cyberspace');

  // 3. Raw legacy GameState JSON fallback
  const parsedRaw = parseImportedSaveJson(
    JSON.stringify({
      act: 1,
      mapId: 'basement',
      stats: { lutownica: 3, skrypty: 3, antyJulek: 2, ping: 45, kredyty: 80, autonomia: 1 },
      flags: { tookJacket: true },
    })
  );
  assert.equal(parsedRaw.ok, true);
  assert.equal(parsedRaw.kind, 'single');
  assert.equal(parsedRaw.record.meta.mapId, 'basement');

  // 4. Malformed & non-game JSON rejected safely
  assert.equal(parseImportedSaveJson('').ok, false);
  assert.equal(parseImportedSaveJson('{broken json').ok, false);
  assert.equal(parseImportedSaveJson(JSON.stringify({ hello: 'world' })).ok, false);

  // 5. Playtime formatter
  assert.equal(formatPlayTime(65), '1:05');
  assert.equal(formatPlayTime(3725), '1h 02m');
});
