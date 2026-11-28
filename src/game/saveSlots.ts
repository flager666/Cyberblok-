import { MAPS } from './maps';
import { getCurrentObjective, getXpRank, migrateSavedState } from './rules';
import type { ActNumber, GameState, MapId } from './types';

export const LEGACY_SAVE_KEY = 'cyberblok4_pionizacja_save_v1';
export const SAVE_SLOTS_STORAGE_KEY = 'cyberblok4_pionizacja_slots_v2';
export const SAVE_SCHEMA_VERSION = 2;

export type ManualSlotId = 'manual_1' | 'manual_2' | 'manual_3' | 'manual_4';
export type SaveSlotId = 'autosave' | 'quicksave' | ManualSlotId;
export type SaveSlotKind = 'autosave' | 'quicksave' | 'manual';

export const MANUAL_SLOT_IDS: readonly ManualSlotId[] = [
  'manual_1',
  'manual_2',
  'manual_3',
  'manual_4',
];

export const ALL_SLOT_IDS: readonly SaveSlotId[] = [
  'autosave',
  'quicksave',
  'manual_1',
  'manual_2',
  'manual_3',
  'manual_4',
];

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SaveSlotMeta {
  act: ActNumber;
  mapId: MapId;
  locationTitle: string;
  mode: 'physical' | 'cyberspace';
  level: number;
  xp: number;
  xpRankTitle: string;
  kredyty: number;
  playTimeSeconds: number;
  objectivePreview: string;
}

export interface SaveSlotRecord {
  slotId: SaveSlotId;
  kind: SaveSlotKind;
  label: string;
  savedAt: string;
  meta: SaveSlotMeta;
  state: GameState;
}

export interface SaveSlotsStore {
  version: number;
  slots: Partial<Record<SaveSlotId, SaveSlotRecord>>;
}

export interface SingleSlotExportPayload {
  app: 'cyberblok4';
  schemaVersion: number;
  exportType: 'single';
  exportedAt: string;
  slot: SaveSlotRecord;
}

export interface BundleExportPayload {
  app: 'cyberblok4';
  schemaVersion: number;
  exportType: 'bundle';
  exportedAt: string;
  slots: SaveSlotRecord[];
}

export type ExportedSavePayload = SingleSlotExportPayload | BundleExportPayload;

const ACT_ROMAN: Record<ActNumber, string> = {
  1: 'Akt I',
  2: 'Akt II',
  3: 'Akt III',
  4: 'Akt IV',
  5: 'Akt V',
};

export function getSlotKind(slotId: SaveSlotId): SaveSlotKind {
  if (slotId === 'autosave') return 'autosave';
  if (slotId === 'quicksave') return 'quicksave';
  return 'manual';
}

export function getSlotDisplayTitle(slotId: SaveSlotId): string {
  switch (slotId) {
    case 'autosave':
      return 'Auto-zapis';
    case 'quicksave':
      return 'Szybki zapis';
    case 'manual_1':
      return 'Slot 1';
    case 'manual_2':
      return 'Slot 2';
    case 'manual_3':
      return 'Slot 3';
    case 'manual_4':
      return 'Slot 4';
  }
}

export function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Private browsing or blocked storage
  }
  return null;
}

export function sanitizeStateForSave(state: GameState): GameState {
  return {
    ...state,
    shell: 'playing',
    activeModal: null,
    toast: null,
    lastXpEvent: null,
    snapshot: null,
  };
}

export function buildSlotMeta(state: GameState): SaveSlotMeta {
  const mapDef = MAPS[state.mapId] ?? MAPS.capsule;
  const locationTitle =
    state.mode === 'cyberspace' ? 'Cyberprzestrzeń · Rdzeń Sieci' : mapDef.title;
  const objectivePreview =
    state.mode === 'cyberspace'
      ? 'Walka w Cyberprzestrzeni z WITEK-OMEGA'
      : getCurrentObjective(state.act, state.mapId, state.flags);
  const rank = getXpRank(state.xp, state.level);

  return {
    act: state.act,
    mapId: state.mapId,
    locationTitle,
    mode: state.mode,
    level: state.level,
    xp: state.xp,
    xpRankTitle: rank.title,
    kredyty: state.stats.kredyty,
    playTimeSeconds: Math.max(0, Math.floor(state.playTimeSeconds || 0)),
    objectivePreview,
  };
}

export function buildDefaultSlotLabel(state: GameState): string {
  const meta = buildSlotMeta(state);
  return `${ACT_ROMAN[meta.act]} · ${meta.locationTitle}`;
}

export function normalizeSlotLabel(rawLabel: string | undefined, fallbackState: GameState): string {
  const trimmed = (rawLabel ?? '').replace(/\s+/g, ' ').trim();
  if (!trimmed) {
    return buildDefaultSlotLabel(fallbackState);
  }
  return trimmed.slice(0, 64);
}

function isValidSlotId(value: unknown): value is SaveSlotId {
  return typeof value === 'string' && (ALL_SLOT_IDS as readonly string[]).includes(value);
}

function hydrateSlotRecord(
  slotId: SaveSlotId,
  rawRecord: unknown,
  validDialogueIds?: ReadonlySet<string>
): SaveSlotRecord | null {
  if (!rawRecord || typeof rawRecord !== 'object') return null;
  const rec = rawRecord as Partial<SaveSlotRecord>;
  const migrated = migrateSavedState(rec.state);
  if (!migrated) return null;

  const cleanState = sanitizeStateForSave(migrated);
  if (
    cleanState.activeDialogueId &&
    validDialogueIds &&
    !validDialogueIds.has(cleanState.activeDialogueId)
  ) {
    cleanState.activeDialogueId = null;
  }

  const savedAt =
    typeof rec.savedAt === 'string' && !Number.isNaN(Date.parse(rec.savedAt))
      ? rec.savedAt
      : new Date().toISOString();

  return {
    slotId,
    kind: getSlotKind(slotId),
    label: normalizeSlotLabel(typeof rec.label === 'string' ? rec.label : undefined, cleanState),
    savedAt,
    meta: buildSlotMeta(cleanState),
    state: cleanState,
  };
}

export function createEmptyStore(): SaveSlotsStore {
  return {
    version: SAVE_SCHEMA_VERSION,
    slots: {},
  };
}

export function readSaveStore(
  storage: StorageLike | null = getBrowserStorage(),
  validDialogueIds?: ReadonlySet<string>
): SaveSlotsStore {
  const empty = createEmptyStore();
  if (!storage) return empty;

  try {
    const rawV2 = storage.getItem(SAVE_SLOTS_STORAGE_KEY);
    if (rawV2) {
      const parsed: unknown = JSON.parse(rawV2);
      if (parsed && typeof parsed === 'object') {
        const obj = parsed as Partial<SaveSlotsStore>;
        const slots: Partial<Record<SaveSlotId, SaveSlotRecord>> = {};
        if (obj.slots && typeof obj.slots === 'object') {
          for (const slotId of ALL_SLOT_IDS) {
            const hydrated = hydrateSlotRecord(slotId, obj.slots[slotId], validDialogueIds);
            if (hydrated) {
              slots[slotId] = hydrated;
            }
          }
        }
        return { version: SAVE_SCHEMA_VERSION, slots };
      }
    }

    // Automatic one-time migration from legacy single-save key into 'autosave' slot
    const rawLegacy = storage.getItem(LEGACY_SAVE_KEY);
    if (rawLegacy) {
      const parsedLegacy: unknown = JSON.parse(rawLegacy);
      const migrated = migrateSavedState(parsedLegacy);
      if (migrated) {
        const cleanState = sanitizeStateForSave(migrated);
        if (
          cleanState.activeDialogueId &&
          validDialogueIds &&
          !validDialogueIds.has(cleanState.activeDialogueId)
        ) {
          cleanState.activeDialogueId = null;
        }
        const record: SaveSlotRecord = {
          slotId: 'autosave',
          kind: 'autosave',
          label: buildDefaultSlotLabel(cleanState),
          savedAt: new Date().toISOString(),
          meta: buildSlotMeta(cleanState),
          state: cleanState,
        };
        const migratedStore: SaveSlotsStore = {
          version: SAVE_SCHEMA_VERSION,
          slots: { autosave: record },
        };
        writeSaveStore(migratedStore, storage);
        return migratedStore;
      }
    }
  } catch {
    return empty;
  }

  return empty;
}

export function writeSaveStore(
  store: SaveSlotsStore,
  storage: StorageLike | null = getBrowserStorage()
): { ok: boolean; error?: string } {
  if (!storage) {
    return {
      ok: false,
      error: 'Pamięć lokalna przeglądarki jest niedostępna (np. tryb prywatny).',
    };
  }
  try {
    const payload: SaveSlotsStore = {
      version: SAVE_SCHEMA_VERSION,
      slots: store.slots,
    };
    storage.setItem(SAVE_SLOTS_STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Nie udało się zapisać danych — pamięć przeglądarki jest pełna lub zablokowana.',
    };
  }
}

export function saveToSlot(
  slotId: SaveSlotId,
  state: GameState,
  customLabel?: string,
  storage: StorageLike | null = getBrowserStorage(),
  now: Date = new Date()
): { ok: boolean; record?: SaveSlotRecord; store: SaveSlotsStore; error?: string } {
  const currentStore = readSaveStore(storage);
  const cleanState = sanitizeStateForSave(state);
  const record: SaveSlotRecord = {
    slotId,
    kind: getSlotKind(slotId),
    label: normalizeSlotLabel(customLabel, cleanState),
    savedAt: now.toISOString(),
    meta: buildSlotMeta(cleanState),
    state: cleanState,
  };

  const nextStore: SaveSlotsStore = {
    version: SAVE_SCHEMA_VERSION,
    slots: {
      ...currentStore.slots,
      [slotId]: record,
    },
  };

  const writeResult = writeSaveStore(nextStore, storage);
  if (!writeResult.ok) {
    return { ok: false, store: currentStore, error: writeResult.error };
  }

  // Keep legacy key mirrored on autosave so older tooling/reloads stay consistent
  if (slotId === 'autosave' && storage) {
    try {
      storage.setItem(LEGACY_SAVE_KEY, JSON.stringify(cleanState));
    } catch {
      // Non-fatal if legacy mirror fails
    }
  }

  return { ok: true, record, store: nextStore };
}

export function loadFromSlot(
  slotId: SaveSlotId,
  storage: StorageLike | null = getBrowserStorage(),
  validDialogueIds?: ReadonlySet<string>
): { ok: boolean; state?: GameState; record?: SaveSlotRecord; error?: string } {
  const store = readSaveStore(storage, validDialogueIds);
  const record = store.slots[slotId];
  if (!record) {
    return { ok: false, error: `Slot „${getSlotDisplayTitle(slotId)}” jest pusty.` };
  }
  const migrated = migrateSavedState(record.state);
  if (!migrated) {
    return { ok: false, error: 'Zapisany stan gry jest uszkodzony i nie można go wczytać.' };
  }
  const cleanState = sanitizeStateForSave(migrated);
  if (
    cleanState.activeDialogueId &&
    validDialogueIds &&
    !validDialogueIds.has(cleanState.activeDialogueId)
  ) {
    cleanState.activeDialogueId = null;
  }
  return { ok: true, state: cleanState, record };
}

export function renameSaveSlot(
  slotId: ManualSlotId,
  newLabel: string,
  storage: StorageLike | null = getBrowserStorage()
): { ok: boolean; store: SaveSlotsStore; error?: string } {
  const store = readSaveStore(storage);
  const existing = store.slots[slotId];
  if (!existing) {
    return { ok: false, store, error: 'Nie można zmienić nazwy pustego slotu.' };
  }

  const normalized = normalizeSlotLabel(newLabel, existing.state);
  const nextStore: SaveSlotsStore = {
    version: SAVE_SCHEMA_VERSION,
    slots: {
      ...store.slots,
      [slotId]: {
        ...existing,
        label: normalized,
      },
    },
  };
  const res = writeSaveStore(nextStore, storage);
  if (!res.ok) {
    return { ok: false, store, error: res.error };
  }
  return { ok: true, store: nextStore };
}

export function deleteSaveSlot(
  slotId: SaveSlotId,
  storage: StorageLike | null = getBrowserStorage()
): { ok: boolean; store: SaveSlotsStore; error?: string } {
  const store = readSaveStore(storage);
  if (!store.slots[slotId]) {
    return { ok: true, store };
  }
  const nextSlots = { ...store.slots };
  delete nextSlots[slotId];
  const nextStore: SaveSlotsStore = {
    version: SAVE_SCHEMA_VERSION,
    slots: nextSlots,
  };
  const res = writeSaveStore(nextStore, storage);
  if (!res.ok) {
    return { ok: false, store, error: res.error };
  }

  if (slotId === 'autosave' && storage) {
    try {
      storage.removeItem(LEGACY_SAVE_KEY);
    } catch {
      // Non-fatal
    }
  }
  return { ok: true, store: nextStore };
}

export function getAllSavedRecords(store: SaveSlotsStore): SaveSlotRecord[] {
  const records: SaveSlotRecord[] = [];
  for (const id of ALL_SLOT_IDS) {
    const rec = store.slots[id];
    if (rec) records.push(rec);
  }
  return records;
}

export function hasAnySavedSlot(store: SaveSlotsStore): boolean {
  return ALL_SLOT_IDS.some((id) => Boolean(store.slots[id]));
}

export function getLatestSaveSlot(store: SaveSlotsStore): SaveSlotRecord | null {
  const records = getAllSavedRecords(store);
  if (records.length === 0) return null;
  return records.reduce((latest, cur) => {
    const latestMs = Date.parse(latest.savedAt) || 0;
    const curMs = Date.parse(cur.savedAt) || 0;
    return curMs > latestMs ? cur : latest;
  });
}

export function findRecommendedImportSlot(store: SaveSlotsStore): ManualSlotId {
  for (const id of MANUAL_SLOT_IDS) {
    if (!store.slots[id]) return id;
  }
  return 'manual_1';
}

export function serializeSlotExport(record: SaveSlotRecord, now: Date = new Date()): string {
  const payload: SingleSlotExportPayload = {
    app: 'cyberblok4',
    schemaVersion: SAVE_SCHEMA_VERSION,
    exportType: 'single',
    exportedAt: now.toISOString(),
    slot: {
      ...record,
      state: sanitizeStateForSave(record.state),
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function serializeBundleExport(store: SaveSlotsStore, now: Date = new Date()): string {
  const records = getAllSavedRecords(store).map((rec) => ({
    ...rec,
    state: sanitizeStateForSave(rec.state),
  }));
  const payload: BundleExportPayload = {
    app: 'cyberblok4',
    schemaVersion: SAVE_SCHEMA_VERSION,
    exportType: 'bundle',
    exportedAt: now.toISOString(),
    slots: records,
  };
  return JSON.stringify(payload, null, 2);
}

export function buildExportFilename(
  kind: 'single' | 'bundle',
  record?: SaveSlotRecord,
  now: Date = new Date()
): string {
  const datePart = now.toISOString().slice(0, 10);
  if (kind === 'bundle') {
    return `cyberblok4-zapisy-komplet-${datePart}.json`;
  }
  const slotSlug = record ? record.slotId.replace('_', '-') : 'slot';
  const actSlug = record ? `akt${record.meta.act}` : 'zapis';
  return `cyberblok4-${slotSlug}-${actSlug}-${datePart}.json`;
}

export type ParseImportResult =
  | { ok: true; kind: 'single'; record: SaveSlotRecord }
  | { ok: true; kind: 'bundle'; records: SaveSlotRecord[] }
  | { ok: false; error: string };

export function parseImportedSaveJson(
  rawText: string,
  validDialogueIds?: ReadonlySet<string>
): ParseImportResult {
  if (!rawText || typeof rawText !== 'string' || rawText.trim().length === 0) {
    return { ok: false, error: 'Plik zapisu jest pusty.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Nieprawidłowy format JSON — plik jest uszkodzony.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Plik JSON nie zawiera poprawnego obiektu zapisu.' };
  }

  const obj = parsed as Record<string, unknown>;

  // 1. Standard CyberBlok 4 single-slot export
  if (obj.app === 'cyberblok4' && obj.exportType === 'single' && obj.slot) {
    const rawSlot = obj.slot as Partial<SaveSlotRecord>;
    const slotId: SaveSlotId = isValidSlotId(rawSlot.slotId) ? rawSlot.slotId : 'manual_1';
    const hydrated = hydrateSlotRecord(slotId, rawSlot, validDialogueIds);
    if (!hydrated) {
      return { ok: false, error: 'Dane stanu gry wewnątrz pliku są uszkodzone lub niekompletne.' };
    }
    return { ok: true, kind: 'single', record: hydrated };
  }

  // 2. Standard CyberBlok 4 multi-slot bundle export
  if (obj.app === 'cyberblok4' && obj.exportType === 'bundle' && Array.isArray(obj.slots)) {
    const records: SaveSlotRecord[] = [];
    const usedIds = new Set<SaveSlotId>();
    for (const item of obj.slots) {
      if (!item || typeof item !== 'object') continue;
      const rawSlot = item as Partial<SaveSlotRecord>;
      if (!isValidSlotId(rawSlot.slotId) || usedIds.has(rawSlot.slotId)) continue;
      const hydrated = hydrateSlotRecord(rawSlot.slotId, rawSlot, validDialogueIds);
      if (hydrated) {
        usedIds.add(rawSlot.slotId);
        records.push(hydrated);
      }
    }
    if (records.length === 0) {
      return { ok: false, error: 'Paczka JSON nie zawiera żadnych poprawnych slotów zapisu.' };
    }
    return { ok: true, kind: 'bundle', records };
  }

  // 3. Fallback: raw legacy GameState JSON
  const legacyMigrated = migrateSavedState(parsed);
  if (legacyMigrated) {
    const cleanState = sanitizeStateForSave(legacyMigrated);
    if (
      cleanState.activeDialogueId &&
      validDialogueIds &&
      !validDialogueIds.has(cleanState.activeDialogueId)
    ) {
      cleanState.activeDialogueId = null;
    }
    const record: SaveSlotRecord = {
      slotId: 'manual_1',
      kind: 'manual',
      label: buildDefaultSlotLabel(cleanState),
      savedAt: new Date().toISOString(),
      meta: buildSlotMeta(cleanState),
      state: cleanState,
    };
    return { ok: true, kind: 'single', record };
  }

  return {
    ok: false,
    error: 'Ten plik nie jest poprawnym zapisem gry CyberBlok 4.',
  };
}

export function importSingleRecordIntoSlot(
  targetSlotId: SaveSlotId,
  record: SaveSlotRecord,
  storage: StorageLike | null = getBrowserStorage()
): { ok: boolean; store: SaveSlotsStore; record?: SaveSlotRecord; error?: string } {
  const store = readSaveStore(storage);
  const cleanState = sanitizeStateForSave(record.state);
  const savedRecord: SaveSlotRecord = {
    ...record,
    slotId: targetSlotId,
    kind: getSlotKind(targetSlotId),
    label: normalizeSlotLabel(record.label, cleanState),
    meta: buildSlotMeta(cleanState),
    state: cleanState,
  };
  const nextStore: SaveSlotsStore = {
    version: SAVE_SCHEMA_VERSION,
    slots: {
      ...store.slots,
      [targetSlotId]: savedRecord,
    },
  };
  const res = writeSaveStore(nextStore, storage);
  if (!res.ok) {
    return { ok: false, store, error: res.error };
  }
  return { ok: true, store: nextStore, record: savedRecord };
}

export function importBundleIntoStore(
  records: SaveSlotRecord[],
  storage: StorageLike | null = getBrowserStorage()
): { ok: boolean; importedCount: number; store: SaveSlotsStore; error?: string } {
  const store = readSaveStore(storage);
  const nextSlots: Partial<Record<SaveSlotId, SaveSlotRecord>> = { ...store.slots };
  let importedCount = 0;

  for (const rec of records) {
    const cleanState = sanitizeStateForSave(rec.state);
    nextSlots[rec.slotId] = {
      ...rec,
      kind: getSlotKind(rec.slotId),
      label: normalizeSlotLabel(rec.label, cleanState),
      meta: buildSlotMeta(cleanState),
      state: cleanState,
    };
    importedCount++;
  }

  const nextStore: SaveSlotsStore = {
    version: SAVE_SCHEMA_VERSION,
    slots: nextSlots,
  };
  const res = writeSaveStore(nextStore, storage);
  if (!res.ok) {
    return { ok: false, importedCount: 0, store, error: res.error };
  }
  return { ok: true, importedCount, store: nextStore };
}

export function formatPlayTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}h ${mins.toString().padStart(2, '0')}m`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatSaveTimestamp(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '—';
  const d = new Date(ms);
  const day = d.getDate().toString().padStart(2, '0');
  const month = (d.getMonth() + 1).toString().padStart(2, '0');
  const year = d.getFullYear();
  const hours = d.getHours().toString().padStart(2, '0');
  const minutes = d.getMinutes().toString().padStart(2, '0');
  return `${day}.${month}.${year}, ${hours}:${minutes}`;
}
