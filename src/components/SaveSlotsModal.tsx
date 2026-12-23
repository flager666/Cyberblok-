import { useRef, useState } from 'react';
import {
  buildDefaultSlotLabel,
  buildExportFilename,
  findRecommendedImportSlot,
  formatPlayTime,
  formatSaveTimestamp,
  getAllSavedRecords,
  getSlotDisplayTitle,
  MANUAL_SLOT_IDS,
  parseImportedSaveJson,
  serializeBundleExport,
  serializeSlotExport,
  type ManualSlotId,
  type ParseImportResult,
  type SaveSlotId,
  type SaveSlotRecord,
  type SaveSlotsStore,
} from '../game/saveSlots';
import type { GameState } from '../game/types';
import { getLocale, t } from '../i18n';

interface SaveSlotsModalProps {
  store: SaveSlotsStore;
  currentState: GameState | null;
  canSave: boolean;
  initialTab: 'save' | 'load';
  validDialogueIds: ReadonlySet<string>;
  onSaveSlot: (slotId: SaveSlotId, customLabel?: string) => { ok: boolean; error?: string };
  onLoadSlot: (slotId: SaveSlotId) => { ok: boolean; error?: string };
  onRenameSlot: (slotId: ManualSlotId, label: string) => { ok: boolean; error?: string };
  onDeleteSlot: (slotId: SaveSlotId) => { ok: boolean; error?: string };
  onImportSingle: (
    targetSlotId: SaveSlotId,
    record: SaveSlotRecord
  ) => { ok: boolean; error?: string };
  onImportBundle: (
    records: SaveSlotRecord[]
  ) => { ok: boolean; importedCount: number; error?: string };
  onClose: () => void;
}

const ACT_LABELS: Record<number, string> = {
  1: 'Akt I',
  2: 'Akt II',
  3: 'Akt III',
  4: 'Akt IV',
  5: 'Akt V',
};

function triggerJsonDownload(filename: string, content: string) {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SaveSlotsModal({
  store,
  currentState,
  canSave,
  initialTab,
  validDialogueIds,
  onSaveSlot,
  onLoadSlot,
  onRenameSlot,
  onDeleteSlot,
  onImportSingle,
  onImportBundle,
  onClose,
}: SaveSlotsModalProps) {
  const [activeTab, setActiveTab] = useState<'save' | 'load'>(canSave ? initialTab : 'load');
  // Untouched default labels stay Polish in the save, so they follow a later language change.
  const defaultLabel = currentState ? buildDefaultSlotLabel(currentState) : '';
  const [newSaveLabel, setNewSaveLabel] = useState<string>(() => t(defaultLabel));
  const [confirmAction, setConfirmAction] = useState<{
    type: 'overwrite' | 'delete';
    slotId: SaveSlotId;
  } | null>(null);
  const [renamingSlot, setRenamingSlot] = useState<ManualSlotId | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const [pendingImport, setPendingImport] = useState<
    | { kind: 'single'; record: SaveSlotRecord; targetSlotId: ManualSlotId }
    | { kind: 'bundle'; records: SaveSlotRecord[] }
    | null
  >(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const savedCount = getAllSavedRecords(store).length;

  const handleSaveClick = (slotId: SaveSlotId) => {
    if (!canSave) return;
    const existing = store.slots[slotId];
    if (existing && slotId !== 'quicksave' && confirmAction?.slotId !== slotId) {
      setConfirmAction({ type: 'overwrite', slotId });
      setFeedback(null);
      return;
    }
    const labelToUse =
      slotId === 'quicksave'
        ? currentState
          ? buildDefaultSlotLabel(currentState)
          : undefined
        : (newSaveLabel === t(defaultLabel) ? defaultLabel : newSaveLabel.trim()) || undefined;
    const res = onSaveSlot(slotId, labelToUse);
    setConfirmAction(null);
    if (res.ok) {
      setFeedback({
        tone: 'info',
        text: `Zapisano grę w slocie ${getSlotDisplayTitle(slotId)}.`,
      });
    } else {
      setFeedback({
        tone: 'error',
        text: res.error ?? 'Nie udało się zapisać gry.',
      });
    }
  };

  const handleLoadClick = (slotId: SaveSlotId) => {
    setConfirmAction(null);
    const res = onLoadSlot(slotId);
    if (!res.ok) {
      setFeedback({
        tone: 'error',
        text: res.error ?? 'Nie udało się wczytać zapisu.',
      });
    }
  };

  const handleDeleteClick = (slotId: SaveSlotId) => {
    if (confirmAction?.type !== 'delete' || confirmAction.slotId !== slotId) {
      setConfirmAction({ type: 'delete', slotId });
      setFeedback(null);
      return;
    }
    const res = onDeleteSlot(slotId);
    setConfirmAction(null);
    if (res.ok) {
      setFeedback({
        tone: 'info',
        text: `Usunięto zapis ze slotu ${getSlotDisplayTitle(slotId)}.`,
      });
    } else {
      setFeedback({
        tone: 'error',
        text: res.error ?? 'Nie udało się usunąć zapisu.',
      });
    }
  };

  const handleStartRename = (slotId: ManualSlotId, currentLabel: string) => {
    setConfirmAction(null);
    setRenamingSlot(slotId);
    setRenameDraft(t(currentLabel));
  };

  const handleCommitRename = (slotId: ManualSlotId) => {
    const current = store.slots[slotId]?.label ?? '';
    const res = onRenameSlot(slotId, renameDraft === t(current) ? current : renameDraft);
    setRenamingSlot(null);
    if (res.ok) {
      setFeedback({ tone: 'info', text: `Zaktualizowano nazwę slotu ${getSlotDisplayTitle(slotId)}.` });
    } else {
      setFeedback({ tone: 'error', text: res.error ?? 'Nie udało się zmienić nazwy.' });
    }
  };

  const handleExportSingle = (record: SaveSlotRecord) => {
    const json = serializeSlotExport(record);
    const filename = buildExportFilename('single', record);
    triggerJsonDownload(filename, json);
    setFeedback({
      tone: 'info',
      text: `Wyeksportowano ${getSlotDisplayTitle(record.slotId)} do pliku ${filename}.`,
    });
  };

  const handleExportAll = () => {
    if (savedCount === 0) return;
    const json = serializeBundleExport(store);
    const filename = buildExportFilename('bundle');
    triggerJsonDownload(filename, json);
    setFeedback({
      tone: 'info',
      text: `Wyeksportowano wszystkie zapisy (${savedCount}) do pliku ${filename}.`,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: ParseImportResult = parseImportedSaveJson(text, validDialogueIds);
      if (!parsed.ok) {
        setPendingImport(null);
        setFeedback({ tone: 'error', text: parsed.error });
        return;
      }
      setConfirmAction(null);
      setFeedback(null);
      if (parsed.kind === 'single') {
        setPendingImport({
          kind: 'single',
          record: parsed.record,
          targetSlotId: findRecommendedImportSlot(store),
        });
      } else {
        setPendingImport({
          kind: 'bundle',
          records: parsed.records,
        });
      }
    } catch {
      setPendingImport(null);
      setFeedback({ tone: 'error', text: 'Nie udało się odczytać wybranego pliku.' });
    }
  };

  const handleConfirmImport = () => {
    if (!pendingImport) return;
    if (pendingImport.kind === 'single') {
      const res = onImportSingle(pendingImport.targetSlotId, pendingImport.record);
      if (res.ok) {
        setFeedback({
          tone: 'info',
          text: `Zaimportowano zapis do ${getSlotDisplayTitle(pendingImport.targetSlotId)}.`,
        });
        setActiveTab('load');
      } else {
        setFeedback({ tone: 'error', text: res.error ?? 'Import nie powiódł się.' });
      }
      setPendingImport(null);
    } else {
      const res = onImportBundle(pendingImport.records);
      if (res.ok) {
        setFeedback({
          tone: 'info',
          text: `Zaimportowano paczkę zapisów (${res.importedCount} slotów).`,
        });
        setActiveTab('load');
      } else {
        setFeedback({ tone: 'error', text: res.error ?? 'Import paczki nie powiódł się.' });
      }
      setPendingImport(null);
    }
  };

  const renderSlotCard = (slotId: SaveSlotId, isSystem: boolean) => {
    const record = store.slots[slotId];
    const title = getSlotDisplayTitle(slotId);
    const isManual = !isSystem;
    const isConfirmingOverwrite =
      confirmAction?.type === 'overwrite' && confirmAction.slotId === slotId;
    const isConfirmingDelete =
      confirmAction?.type === 'delete' && confirmAction.slotId === slotId;
    const isEditingName = isManual && renamingSlot === slotId;
    const canSaveIntoThisSlot = canSave && activeTab === 'save' && slotId !== 'autosave';

    return (
      <article
        key={slotId}
        data-testid={`save-slot-${slotId}`}
        className={`border p-4 transition-colors ${
          record
            ? 'bg-[#0e1520] border-slate-700/90'
            : 'bg-[#0a0f16] border-slate-800/90'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono text-slate-400">
              <span className={record ? 'text-[#38bdf8] font-semibold' : 'text-slate-400'}>
                {t(title)}
              </span>
              {slotId === 'quicksave' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{t('Skrót F5 / F9')}</span>
                </>
              )}
              {slotId === 'autosave' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{t('Aktualizowany automatycznie')}</span>
                </>
              )}
              {record && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatSaveTimestamp(record.savedAt)}</span>
                </>
              )}
            </div>

            {record ? (
              isEditingName ? (
                <form
                  className="mt-2 flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleCommitRename(slotId as ManualSlotId);
                  }}
                >
                  <label htmlFor={`rename-input-${slotId}`} className="sr-only">
                    {t('Nowa nazwa slotu')} {t(title)}
                  </label>
                  <input
                    id={`rename-input-${slotId}`}
                    type="text"
                    maxLength={64}
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.stopPropagation();
                        setRenamingSlot(null);
                      }
                    }}
                    autoFocus
                    className="min-w-0 flex-1 bg-[#070b11] border border-[#38bdf8] px-2.5 py-1.5 text-sm text-slate-100 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#051018] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {t('Zapisz')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenamingSlot(null)}
                    className="px-2.5 py-1.5 bg-[#141c27] hover:bg-[#1e293b] border border-slate-700 text-slate-300 text-xs cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {t('Anuluj')}
                  </button>
                </form>
              ) : (
                <h3 className="mt-1 font-display font-bold text-xl text-slate-100 tracking-wide truncate">
                  {t(record.label)}
                </h3>
              )
            ) : (
              <div className="mt-1.5 text-sm text-slate-400">
                {t('Pusty slot — brak zapisanego stanu gry.')}
              </div>
            )}
          </div>
        </div>

        {record && (
          <div className="mt-2.5 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono tabular-nums text-slate-300">
              <span className="text-slate-100 font-semibold">{t(ACT_LABELS[record.meta.act])}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="truncate max-w-[230px]">{t(record.meta.locationTitle)}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-[#7dd3fc]">{t('Poz')} {record.meta.level}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-amber-400">
                {record.meta.kredyty.toLocaleString(getLocale())} K
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>{t('Czas')} {formatPlayTime(record.meta.playTimeSeconds)}</span>
            </div>
            <p className="text-xs text-slate-400 truncate" title={t(record.meta.objectivePreview)}>
              {t(record.meta.objectivePreview)}
            </p>
          </div>
        )}

        {/* Inline confirmation bars (no window.confirm) */}
        {isConfirmingOverwrite && (
          <div
            data-testid={`confirm-overwrite-${slotId}`}
            className="mt-3 p-2.5 bg-[#1c160b] border border-amber-500/70 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span className="text-amber-200">{t('Nadpisać istniejący zapis w')} {t(title)}?</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleSaveClick(slotId)}
                className="px-3 py-1 bg-amber-400 hover:bg-amber-300 text-[#090b0f] font-semibold cursor-pointer whitespace-nowrap"
              >
                {t('Potwierdź nadpisanie')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-2.5 py-1 bg-[#141c27] hover:bg-[#1e293b] border border-slate-700 text-slate-300 cursor-pointer whitespace-nowrap"
              >
                {t('Anuluj')}
              </button>
            </div>
          </div>
        )}

        {isConfirmingDelete && (
          <div
            data-testid={`confirm-delete-${slotId}`}
            className="mt-3 p-2.5 bg-[#1e0d12] border border-rose-500/70 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span className="text-rose-200">{t('Usunąć na stałe zapis w')} {t(title)}?</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleDeleteClick(slotId)}
                className="px-3 py-1 bg-rose-500 hover:bg-rose-400 text-white font-semibold cursor-pointer whitespace-nowrap"
              >
                {t('Potwierdź usunięcie')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-2.5 py-1 bg-[#141c27] hover:bg-[#1e293b] border border-slate-700 text-slate-300 cursor-pointer whitespace-nowrap"
              >
                {t('Anuluj')}
              </button>
            </div>
          </div>
        )}

        {/* Action row */}
        {(canSaveIntoThisSlot || Boolean(record)) && (
          <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center gap-1.5">
            {canSaveIntoThisSlot && (
              <button
                type="button"
                data-testid={`btn-save-${slotId}`}
                onClick={() => handleSaveClick(slotId)}
                className="px-3 py-1.5 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#051018] text-xs font-bold tracking-wide cursor-pointer whitespace-nowrap transition-colors"
              >
                {record ? t('Nadpisz') : t('Zapisz tutaj')}
              </button>
            )}

            {record && (
              <button
                type="button"
                data-testid={`btn-load-${slotId}`}
                onClick={() => handleLoadClick(slotId)}
                className={`px-3 py-1.5 text-xs font-bold tracking-wide cursor-pointer whitespace-nowrap transition-colors ${
                  activeTab === 'load' || !canSaveIntoThisSlot
                    ? 'bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#051018]'
                    : 'bg-[#141f2d] hover:bg-[#1c2b3f] border border-slate-600 text-slate-100'
                }`}
              >
                {t('Wczytaj')}
              </button>
            )}

            {record && isManual && !isEditingName && (
              <button
                type="button"
                onClick={() => handleStartRename(slotId as ManualSlotId, record.label)}
                title={t('Zmień nazwę zapisu')}
                className="px-2.5 py-1.5 bg-[#121923] hover:bg-[#1b2534] border border-slate-700 text-slate-300 text-xs cursor-pointer whitespace-nowrap transition-colors"
              >
                {t('Nazwa')}
              </button>
            )}

            {record && (
              <button
                type="button"
                onClick={() => handleExportSingle(record)}
                title={t('Eksportuj slot do pliku JSON')}
                className="px-2.5 py-1.5 bg-[#121923] hover:bg-[#1b2534] border border-slate-700 text-slate-300 text-xs cursor-pointer whitespace-nowrap transition-colors"
              >
                {t('Eksport JSON')}
              </button>
            )}

            {record && (
              <button
                type="button"
                data-testid={`btn-delete-${slotId}`}
                onClick={() => handleDeleteClick(slotId)}
                className="ml-auto px-2.5 py-1.5 bg-transparent hover:bg-rose-950/50 border border-slate-800 hover:border-rose-500/60 text-slate-400 hover:text-rose-300 text-xs cursor-pointer whitespace-nowrap transition-colors"
              >
                {t('Usuń')}
              </button>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Zapisz i wczytaj grę')}
      data-testid="save-slots-modal"
      className="fixed inset-0 z-50 bg-black/84 flex items-center justify-center p-3 sm:p-5 touch:p-0"
    >
      <div className="w-full max-w-4xl max-h-[90dvh] flex flex-col bg-[#0b1016] border border-slate-700 shadow-2xl overflow-hidden touch:max-w-none touch:h-full touch:max-h-none touch:border-0 touch:pl-[env(safe-area-inset-left)] touch:pr-[env(safe-area-inset-right)] touch:pt-[env(safe-area-inset-top)] touch:pb-[env(safe-area-inset-bottom)]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-3xl text-white tracking-wide leading-none">
              {t('Zapisy gry')}
            </h2>
            <p className="mt-1 text-xs font-mono text-slate-400">
              {t('Auto-zapis · Szybki zapis (F5 / F9) · 4 ręczne sloty · Kopie JSON')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canSave && (
              <div className="flex items-center bg-[#070b10] border border-slate-800 p-0.5">
                <button
                  type="button"
                  data-testid="save-tab-save"
                  onClick={() => {
                    setActiveTab('save');
                    setConfirmAction(null);
                  }}
                  className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    activeTab === 'save'
                      ? 'bg-[#38bdf8] text-[#051018]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t('Zapisz grę')}
                </button>
                <button
                  type="button"
                  data-testid="save-tab-load"
                  onClick={() => {
                    setActiveTab('load');
                    setConfirmAction(null);
                  }}
                  className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    activeTab === 'load'
                      ? 'bg-[#38bdf8] text-[#051018]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t('Wczytaj grę')}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleExportAll}
              disabled={savedCount === 0}
              className="px-3 py-1.5 bg-[#121923] hover:bg-[#1b2534] disabled:opacity-40 disabled:cursor-not-allowed border border-slate-700 text-slate-200 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors"
            >
              {t('Eksportuj wszystko (')}{savedCount})
            </button>

            <button
              type="button"
              data-testid="save-import-json-btn"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 bg-[#121923] hover:bg-[#1b2534] border border-slate-700 text-slate-200 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors"
            >
              {t('Importuj JSON')}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
              aria-label={t('Wybierz plik zapisu JSON do importu')}
            />

            <button
              type="button"
              data-testid="save-slots-close-btn"
              onClick={onClose}
              className="px-3 py-1.5 bg-[#141c27] hover:bg-[#1e293b] border border-slate-700 text-slate-200 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors"
            >
              {t('Zamknij [Esc]')}
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Custom name input when saving */}
          {canSave && activeTab === 'save' && (
            <div className="bg-[#0e1520] border border-slate-800 p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
              <label
                htmlFor="new-save-slot-label"
                className="text-xs font-mono text-slate-300 shrink-0"
              >
                {t('Nazwa nowego zapisu:')}
              </label>
              <input
                id="new-save-slot-label"
                type="text"
                maxLength={64}
                value={newSaveLabel}
                onChange={(e) => setNewSaveLabel(e.target.value)}
                placeholder={t('np. Przed negocjacjami z Ryśkiem')}
                className="flex-1 min-w-0 bg-[#070b11] border border-slate-700 focus:border-[#38bdf8] px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
            </div>
          )}

          {/* Feedback banner */}
          {feedback && (
            <div
              role="status"
              data-testid="save-slots-feedback"
              className={`px-3.5 py-2.5 border text-xs font-mono ${
                feedback.tone === 'error'
                  ? 'bg-[#1e0d12] border-rose-500/70 text-rose-200'
                  : 'bg-[#0b1824] border-[#38bdf8]/60 text-[#bae6fd]'
              }`}
            >
              {t(feedback.text)}
            </div>
          )}

          {/* Pending JSON import confirmation */}
          {pendingImport && (
            <div
              data-testid="save-import-confirm-box"
              className="p-4 bg-[#0d1924] border border-[#38bdf8]/70 space-y-3"
            >
              <div className="text-sm font-semibold text-white">
                {pendingImport.kind === 'single'
                  ? t('Gotowy do importu zapis: „{0}”', pendingImport.record.label)
                  : t('Gotowa do importu paczka zapisów ({0} slotów)', pendingImport.records.length)}
              </div>

              {pendingImport.kind === 'single' ? (
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="font-mono text-slate-300 tabular-nums">
                    {t(ACT_LABELS[pendingImport.record.meta.act])} ·{' '}
                    {t(pendingImport.record.meta.locationTitle)} {t('· Poz')}{' '}
                    {pendingImport.record.meta.level} ·{' '}
                    {pendingImport.record.meta.kredyty.toLocaleString(getLocale())} K
                  </span>
                  <div className="flex items-center gap-2 ml-auto">
                    <label htmlFor="import-target-slot" className="text-slate-300">
                      {t('Zapisz w:')}
                    </label>
                    <select
                      id="import-target-slot"
                      value={pendingImport.targetSlotId}
                      onChange={(e) =>
                        setPendingImport({
                          ...pendingImport,
                          targetSlotId: e.target.value as ManualSlotId,
                        })
                      }
                      className="bg-[#070b11] border border-slate-600 px-2.5 py-1 text-xs text-slate-100"
                    >
                      {MANUAL_SLOT_IDS.map((id) => (
                        <option key={id} value={id}>
                          {t(getSlotDisplayTitle(id))}
                          {store.slots[id] ? t(' (nadpisze)') : t(' (pusty)')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-300">
                  {t('Import paczki uzupełni lub nadpisze odpowiadające sloty zapisu w pamięci przeglądarki.')}
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="confirm-import-btn"
                  onClick={handleConfirmImport}
                  className="px-4 py-1.5 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#051018] text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  {t('Zatwierdź import')}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingImport(null)}
                  className="px-3 py-1.5 bg-[#141c27] hover:bg-[#1e293b] border border-slate-700 text-slate-300 text-xs cursor-pointer whitespace-nowrap"
                >
                  {t('Anuluj')}
                </button>
              </div>
            </div>
          )}

          {/* System slots */}
          <section aria-label={t('Sloty systemowe')} className="space-y-2.5">
            <h3 className="text-xs font-mono text-slate-400 tracking-wider">
              {t('Sloty systemowe')}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {renderSlotCard('autosave', true)}
              {renderSlotCard('quicksave', true)}
            </div>
          </section>

          {/* 4 Manual slots */}
          <section aria-label={t('Sloty ręczne')} className="space-y-2.5">
            <h3 className="text-xs font-mono text-slate-400 tracking-wider">
              {t('Sloty ręczne (1–4)')}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {MANUAL_SLOT_IDS.map((id) => renderSlotCard(id, false))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
