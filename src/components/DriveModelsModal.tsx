import { useCallback, useEffect, useState } from 'react';
import {
  clearCachedDriveAccessToken,
  getCachedDriveAccessToken,
  getDriveAuthState,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  subscribeDriveAuth,
  type DriveAuthState,
} from '../services/googleDriveAuth';
import {
  downloadDriveModelBuffer,
  DriveAuthExpiredError,
  find3DModelFolders,
  formatDriveFileSize,
  listDrive3DModels,
  type DriveFileItem,
  type DriveFolderItem,
} from '../services/googleDriveModels';
import {
  clearAllCustomGlbSlots,
  clearCustomGlbSlot,
  getAllCustomGlbSummaries,
  getSlotDescriptor,
  GLB_TARGET_SLOTS,
  registerCustomGlbFromBuffer,
  subscribeCustomGlbRegistry,
  updateCustomGlbOptions,
  type CustomGlbSlotSummary,
  type GlbAnimationMode,
  type GlbTargetSlot,
} from '../three/customGlbRegistry';
import { getLocale, t } from '../i18n';

interface DriveModelsModalProps {
  onClose: () => void;
  onModelApplied?: (message: string) => void;
}

type BrowseScope = 'folder' | 'all';

function formatModifiedDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(getLocale(), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function DriveModelsModal({ onClose, onModelApplied }: DriveModelsModalProps) {
  const [authState, setAuthState] = useState<DriveAuthState>(() => getDriveAuthState());
  const [signingIn, setSigningIn] = useState(false);

  const [browseScope, setBrowseScope] = useState<BrowseScope>('folder');
  const [folders, setFolders] = useState<DriveFolderItem[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [loadingFileId, setLoadingFileId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Target slot & transform configuration for the next loaded model
  const [targetSlot, setTargetSlot] = useState<GlbTargetSlot>('showcase');
  const [scale, setScale] = useState<number>(1.0);
  const [rotationYDeg, setRotationYDeg] = useState<number>(0);
  const [applyCelShading, setApplyCelShading] = useState<boolean>(true);
  const [lockRootMotion, setLockRootMotion] = useState<boolean>(true);
  const [animationMode, setAnimationMode] = useState<GlbAnimationMode>('auto');

  const [activeModels, setActiveModels] = useState<CustomGlbSlotSummary[]>(() =>
    getAllCustomGlbSummaries()
  );

  useEffect(() => subscribeDriveAuth(setAuthState), []);
  useEffect(
    () =>
      subscribeCustomGlbRegistry(() => {
        setActiveModels(getAllCustomGlbSummaries());
      }),
    []
  );

  // Close on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleAuthExpired = useCallback((err: DriveAuthExpiredError) => {
    clearCachedDriveAccessToken();
    setErrorMsg(err.message);
  }, []);

  const fetchDriveCatalog = useCallback(
    async (
      token: string,
      opts?: { scope?: BrowseScope; folderId?: string | null; query?: string; discoverFolders?: boolean }
    ) => {
      setLoadingFiles(true);
      setErrorMsg(null);
      try {
        let activeFolderId = opts?.folderId !== undefined ? opts.folderId : selectedFolderId;
        let activeScope = opts?.scope ?? browseScope;

        if (opts?.discoverFolders) {
          const foundFolders = await find3DModelFolders(token);
          setFolders(foundFolders);
          if (foundFolders.length > 0) {
            activeFolderId = foundFolders[0].id;
            setSelectedFolderId(foundFolders[0].id);
          } else {
            activeFolderId = null;
            setSelectedFolderId(null);
            activeScope = 'all';
            setBrowseScope('all');
            setInfoMsg(
              'Nie znaleziono folderu „3d model” — pokazano wszystkie pliki .glb / .gltf z Twojego Dysku Google.'
            );
          }
        }

        const listed = await listDrive3DModels(token, {
          folderId: activeScope === 'folder' ? activeFolderId : null,
          searchQuery: opts?.query !== undefined ? opts.query : searchQuery,
          includeAllFilesInFolder: activeScope === 'folder' && Boolean(activeFolderId),
        });
        setFiles(listed);
      } catch (err) {
        if (err instanceof DriveAuthExpiredError) {
          handleAuthExpired(err);
        } else {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Nie udało się pobrać listy modeli z Dysku Google.'
          );
        }
      } finally {
        setLoadingFiles(false);
      }
    },
    [browseScope, handleAuthExpired, searchQuery, selectedFolderId]
  );

  // Auto-load catalog if access token is already cached in memory
  useEffect(() => {
    const token = getCachedDriveAccessToken();
    if (token && authState.hasAccessToken) {
      void fetchDriveCatalog(token, { discoverFolders: folders.length === 0 });
    }
    // Only trigger when token availability transitions to true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authState.hasAccessToken]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const { accessToken } = await signInWithGoogleDrive();
      await fetchDriveCatalog(accessToken, { discoverFolders: true, scope: 'folder', query: '' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Logowanie przez Google zostało anulowane.';
      setErrorMsg(msg);
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    await signOutGoogleDrive();
    setFiles([]);
    setFolders([]);
    setSelectedFolderId(null);
  };

  const handleRefresh = () => {
    const token = getCachedDriveAccessToken();
    if (!token) return;
    setInfoMsg(null);
    void fetchDriveCatalog(token, {
      scope: browseScope,
      folderId: selectedFolderId,
      query: searchQuery,
      discoverFolders: browseScope === 'folder' && folders.length === 0,
    });
  };

  const handleScopeChange = (nextScope: BrowseScope) => {
    setBrowseScope(nextScope);
    setInfoMsg(null);
    const token = getCachedDriveAccessToken();
    if (!token) return;
    void fetchDriveCatalog(token, {
      scope: nextScope,
      folderId: selectedFolderId,
      query: searchQuery,
      discoverFolders: nextScope === 'folder' && folders.length === 0,
    });
  };

  const handleFolderSelect = (folderId: string) => {
    setSelectedFolderId(folderId);
    setBrowseScope('folder');
    setInfoMsg(null);
    const token = getCachedDriveAccessToken();
    if (!token) return;
    void fetchDriveCatalog(token, {
      scope: 'folder',
      folderId,
      query: searchQuery,
    });
  };

  const handleLoadModel = async (file: DriveFileItem) => {
    const token = getCachedDriveAccessToken();
    if (!token) {
      setErrorMsg('Zaloguj się przez Google, aby pobrać model.');
      return;
    }

    setLoadingFileId(file.id);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const buffer = await downloadDriveModelBuffer(token, file.id);
      const summary = await registerCustomGlbFromBuffer(
        targetSlot,
        file.id,
        file.name,
        buffer,
        {
          scale,
          rotationYDeg,
          applyCelShading,
          lockRootMotion,
          animationMode,
        }
      );
      const slotDesc = getSlotDescriptor(targetSlot);
      const msg = `Załadowano „${summary.fileName}” -> ${slotDesc.label}`;
      setInfoMsg(msg);
      onModelApplied?.(msg);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        handleAuthExpired(err);
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : `Nie udało się załadować modelu „${file.name}”.`
        );
      }
    } finally {
      setLoadingFileId(null);
    }
  };

  const handleClearSlot = (slot: GlbTargetSlot) => {
    clearCustomGlbSlot(slot);
    const desc = getSlotDescriptor(slot);
    const msg = `Przywrócono domyślny model 3D: ${desc.label}`;
    setInfoMsg(msg);
    onModelApplied?.(msg);
  };

  const handleClearAll = () => {
    clearAllCustomGlbSlots();
    const msg = 'Przywrócono wszystkie domyślne modele 3D CyberBloku 4.';
    setInfoMsg(msg);
    onModelApplied?.(msg);
  };

  const needsAuth = !authState.hasAccessToken;
  const activeFolderObj = folders.find((f) => f.id === selectedFolderId) ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Modele 3D z Dysku Google (.glb / .gltf)')}
      data-testid="drive-models-modal"
      className="fixed inset-0 z-50 bg-black/84 flex items-center justify-center p-3 sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#0a0f16] border border-[#38bdf8]/70 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 bg-[#070b11] border-b border-slate-800">
          <div className="min-w-0">
            <div className="text-[10px] font-mono tracking-widest text-[#38bdf8] uppercase">
              {t('GOOGLE DRIVE · LOADER MODELI 3D (.GLB / .GLTF)')}
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-white tracking-wide leading-tight">
              {t('MODELE 3D Z DYSKU GOOGLE')}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {authState.user && authState.hasAccessToken && (
              <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 bg-[#0e1722] border border-slate-700/80 text-xs font-mono text-slate-300">
                <span className="truncate max-w-[180px]" title={authState.user.email ?? undefined}>
                  {authState.user.email ?? authState.user.displayName ?? t('Połączono')}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="text-slate-400 hover:text-rose-400 underline cursor-pointer"
                >
                  {t('Wyloguj')}
                </button>
              </div>
            )}
            <button
              type="button"
              data-testid="drive-models-close-btn"
              onClick={onClose}
              className="px-3 py-1.5 bg-[#121a25] hover:bg-[#1c2838] border border-slate-700 text-slate-200 font-mono text-xs uppercase cursor-pointer"
            >
              {t('Zamknij [ESC]')}
            </button>
          </div>
        </div>

        {/* Status / Error banners */}
        {(errorMsg || infoMsg) && (
          <div className="px-4 sm:px-5 pt-3 space-y-2">
            {errorMsg && (
              <div
                role="alert"
                className="px-3 py-2 bg-rose-950/70 border border-rose-500/70 text-rose-200 text-xs font-mono"
              >
                {t(errorMsg)}
              </div>
            )}
            {infoMsg && (
              <div
                role="status"
                className="px-3 py-2 bg-[#0b2130] border border-[#38bdf8]/70 text-[#bae6fd] text-xs font-mono"
              >
                {t(infoMsg)}
              </div>
            )}
          </div>
        )}

        {/* Main Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {needsAuth ? (
            <div className="py-8 sm:py-10 max-w-lg mx-auto text-center space-y-5">
              <div className="w-14 h-14 mx-auto border border-[#38bdf8]/60 bg-[#0d1c2b] flex items-center justify-center text-[#38bdf8]">
                <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <path d="M12 3L4 7.5v9L12 21l8-4.5v-9L12 3z" />
                  <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
                </svg>
              </div>

              <div className="space-y-2">
                <h3 className="font-display font-bold text-2xl text-white tracking-wide">
                  {t('POŁĄCZ DYSK GOOGLE, ABY ZAŁADOWAĆ PLIKI .GLB')}
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {t('Po zalogowaniu gra automatycznie wyszuka Twój folder')}{' '}
                  <span className="font-mono text-[#7dd3fc]">3d model</span> {t('na Dysku Google i pozwoli wczytać modele')} <span className="font-mono text-slate-100">.glb / .gltf</span> {t('prosto do świata 3D CyberBloku 4 — jako podgląd obok gracza albo zamiennik Fagatki i obiektów.')}
                </p>
              </div>

              {/* Official Google Identity Sign-In Button styling */}
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  data-testid="google-drive-signin-btn"
                  disabled={signingIn}
                  onClick={handleGoogleSignIn}
                  className="inline-flex items-center justify-center gap-3 h-11 px-5 bg-white hover:bg-[#f8f9fa] active:bg-[#e8eaed] disabled:opacity-60 border border-[#747775] rounded-[4px] text-[#1f1f1f] text-sm font-medium tracking-[0.25px] shadow-sm transition-colors cursor-pointer"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 48 48"
                    className="w-5 h-5 shrink-0"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                  <span>{signingIn ? t('Łączenie z Google Drive...') : t('Zaloguj się przez Google')}</span>
                </button>
              </div>

              <div className="text-[11px] font-mono text-slate-500 pt-2">
                {t('Token sesji przechowywany jest wyłącznie w pamięci przeglądarki (bez zapisu na dysku).')}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left column: Drive browser & .glb file list */}
              <div className="lg:col-span-7 flex flex-col gap-3 min-w-0">
                {/* Scope Tabs + Refresh */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleScopeChange('folder')}
                      className={`px-3 py-1.5 text-xs font-mono border cursor-pointer transition-colors ${
                        browseScope === 'folder'
                          ? 'bg-[#0c2336] border-[#38bdf8] text-[#bae6fd]'
                          : 'bg-[#101722] border-slate-700 text-slate-300 hover:bg-[#172130]'
                      }`}
                    >
                      {t('Folder „')}{activeFolderObj ? t(activeFolderObj.name) : '3d model'}”
                    </button>
                    <button
                      type="button"
                      onClick={() => handleScopeChange('all')}
                      className={`px-3 py-1.5 text-xs font-mono border cursor-pointer transition-colors ${
                        browseScope === 'all'
                          ? 'bg-[#0c2336] border-[#38bdf8] text-[#bae6fd]'
                          : 'bg-[#101722] border-slate-700 text-slate-300 hover:bg-[#172130]'
                      }`}
                    >
                      {t('Cały Dysk (.glb/.gltf)')}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={loadingFiles}
                    className="px-2.5 py-1.5 bg-[#101824] hover:bg-[#192638] disabled:opacity-50 border border-slate-700 text-xs font-mono text-slate-200 cursor-pointer"
                  >
                    {loadingFiles ? t('Ładowanie...') : t('Odśwież')}
                  </button>
                </div>

                {/* Folder selector if multiple 3d folders exist */}
                {browseScope === 'folder' && folders.length > 1 && (
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <label htmlFor="drive-folder-select" className="text-slate-400 shrink-0">
                      {t('Folder:')}
                    </label>
                    <select
                      id="drive-folder-select"
                      value={selectedFolderId ?? ''}
                      onChange={(e) => handleFolderSelect(e.target.value)}
                      className="flex-1 bg-[#0e1520] border border-slate-700 px-2.5 py-1.5 text-slate-100 text-xs font-mono"
                    >
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Search bar */}
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleRefresh();
                  }}
                >
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('Filtruj po nazwie (np. cyber, rysiek, auto)...')}
                    className="flex-1 bg-[#0d141f] border border-slate-700 focus:border-[#38bdf8] px-3 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-500 select-text outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-[#152233] hover:bg-[#1f324a] border border-slate-700 text-xs font-mono text-[#7dd3fc] cursor-pointer"
                  >
                    {t('Szukaj')}
                  </button>
                </form>

                {/* File list */}
                <div className="border border-slate-800 bg-[#070b10] min-h-[240px] max-h-[380px] overflow-y-auto divide-y divide-slate-800/80">
                  {loadingFiles ? (
                    <div className="p-6 text-center text-xs font-mono text-slate-400">
                      {t('Pobieranie listy plików .glb / .gltf z Dysku Google...')}
                    </div>
                  ) : files.length === 0 ? (
                    <div className="p-6 text-center space-y-2">
                      <div className="text-xs font-mono text-slate-300">
                        {browseScope === 'folder'
                          ? t('Brak plików .glb / .gltf w wybranym folderze.')
                          : t('Nie znaleziono plików .glb / .gltf pasujących do filtra.')}
                      </div>
                      {browseScope === 'folder' && (
                        <button
                          type="button"
                          onClick={() => handleScopeChange('all')}
                          className="px-3 py-1.5 bg-[#112233] hover:bg-[#183149] border border-[#38bdf8]/60 text-xs font-mono text-[#7dd3fc] cursor-pointer"
                        >
                          {t('Przeszukaj cały Dysk Google')}
                        </button>
                      )}
                    </div>
                  ) : (
                    files.map((file) => {
                      const isBusy = loadingFileId === file.id;
                      return (
                        <div
                          key={file.id}
                          className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-[#0e1622] transition-colors"
                        >
                          <div className="min-w-0">
                            <div
                              className="text-xs sm:text-sm font-medium text-slate-100 truncate"
                              title={file.name}
                            >
                              {file.name}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 flex items-center gap-2 mt-0.5 tabular-nums">
                              <span>{formatDriveFileSize(file.sizeBytes)}</span>
                              {file.modifiedTime && (
                                <>
                                  <span aria-hidden="true" className="text-slate-600">·</span>
                                  <span>{formatModifiedDate(file.modifiedTime)}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={Boolean(loadingFileId)}
                            onClick={() => handleLoadModel(file)}
                            className="shrink-0 px-3 py-1.5 bg-[#38bdf8] hover:bg-[#7dd3fc] disabled:opacity-50 text-[#051018] font-mono text-xs font-bold uppercase cursor-pointer"
                          >
                            {isBusy ? t('Ładowanie...') : t('Załaduj')}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right column: Target Slot & Transform Controls + Active Overrides */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                <div className="p-3.5 bg-[#0e1520] border border-slate-800 space-y-3">
                  <div className="text-[11px] font-mono text-[#38bdf8] tracking-wider uppercase">
                    {t('USTAWIENIA DOCELOWE W SCENIE 3D')}
                  </div>

                  {/* Target slot */}
                  <div className="space-y-1">
                    <label
                      htmlFor="glb-target-slot"
                      className="block text-xs font-mono text-slate-300"
                    >
                      {t('Gdzie wstawić model:')}
                    </label>
                    <select
                      id="glb-target-slot"
                      value={targetSlot}
                      onChange={(e) => setTargetSlot(e.target.value as GlbTargetSlot)}
                      className="w-full bg-[#070b11] border border-slate-700 px-2.5 py-2 text-xs font-mono text-slate-100"
                    >
                      {GLB_TARGET_SLOTS.map((s) => (
                        <option key={s.slot} value={s.slot}>
                          {t(s.label)}
                        </option>
                      ))}
                    </select>
                    <div className="text-[11px] text-slate-400">
                      {t(getSlotDescriptor(targetSlot).locationHint)}
                    </div>
                  </div>

                  {/* Scale */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-slate-300">{t('Skala modelu')}</span>
                      <span className="text-[#7dd3fc] tabular-nums">{scale.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min="0.35"
                      max="2.5"
                      step="0.05"
                      value={scale}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setScale(next);
                        updateCustomGlbOptions(targetSlot, { scale: next });
                      }}
                      className="w-full accent-[#38bdf8] cursor-pointer"
                    />
                  </div>

                  {/* Rotation */}
                  <div className="space-y-1">
                    <div className="text-xs font-mono text-slate-300">{t('Obrót (oś Y):')}</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[0, 90, 180, 270].map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          onClick={() => {
                            setRotationYDeg(deg);
                            updateCustomGlbOptions(targetSlot, { rotationYDeg: deg });
                          }}
                          className={`py-1.5 text-xs font-mono border cursor-pointer tabular-nums ${
                            rotationYDeg === deg
                              ? 'bg-[#0b2336] border-[#38bdf8] text-[#bae6fd]'
                              : 'bg-[#080d14] border-slate-700 text-slate-300 hover:bg-[#131d2b]'
                          }`}
                        >
                          {deg}°
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Cel-shading toggle */}
                  <label className="flex items-center gap-2.5 pt-1 cursor-pointer text-xs text-slate-200">
                    <input
                      type="checkbox"
                      checked={applyCelShading}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setApplyCelShading(checked);
                        updateCustomGlbOptions(targetSlot, { applyCelShading: checked });
                      }}
                      className="w-4 h-4 accent-[#38bdf8] cursor-pointer"
                    />
                    <span>{t('Dopasuj styl komiksowy (Cel-Shading)')}</span>
                  </label>

                  {/* Root-motion In-Place lock */}
                  <label className="flex items-center gap-2.5 cursor-pointer text-xs text-slate-200">
                    <input
                      type="checkbox"
                      checked={lockRootMotion}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setLockRootMotion(checked);
                        updateCustomGlbOptions(targetSlot, { lockRootMotion: checked });
                      }}
                      className="w-4 h-4 accent-[#38bdf8] cursor-pointer"
                    />
                    <span>{t('Blokuj uciekanie z miejsca (In-Place)')}</span>
                  </label>

                  {/* Animation playback mode */}
                  <div className="space-y-1 pt-0.5">
                    <label
                      htmlFor="glb-anim-mode"
                      className="block text-xs font-mono text-slate-300"
                    >
                      {t('Tryb animacji:')}
                    </label>
                    <select
                      id="glb-anim-mode"
                      value={animationMode}
                      onChange={(e) => {
                        const next = e.target.value as GlbAnimationMode;
                        setAnimationMode(next);
                        updateCustomGlbOptions(targetSlot, { animationMode: next });
                      }}
                      className="w-full bg-[#070b11] border border-slate-700 px-2.5 py-1.5 text-xs font-mono text-slate-100"
                    >
                      <option value="auto">{t('Auto (tylko podczas ruchu / Idle↔Walk)')}</option>
                      <option value="loop">{t('Odtwarzaj w pętli')}</option>
                      <option value="paused">{t('Zatrzymana (poza bazowa)')}</option>
                    </select>
                  </div>
                </div>

                {/* Active loaded overrides */}
                <div className="p-3.5 bg-[#0e1520] border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-amber-300 tracking-wider uppercase">
                      {t('AKTYWNE MODELE (')}{activeModels.length})
                    </span>
                    {activeModels.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearAll}
                        className="text-[11px] font-mono text-rose-300 hover:text-rose-200 underline cursor-pointer"
                      >
                        {t('Przywróć wszystkie')}
                      </button>
                    )}
                  </div>

                  {activeModels.length === 0 ? (
                    <div className="text-xs text-slate-400 leading-relaxed">
                      {t('Brak załadowanych modeli z Dysku. Wybierz plik')}{' '}
                      <span className="font-mono text-slate-200">.glb</span> {t('z listy po lewej i kliknij')}{' '}
                      <span className="font-mono text-[#7dd3fc]">{t('Załaduj')}</span>.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-44 overflow-y-auto pr-0.5">
                      {activeModels.map((item) => {
                        const desc = getSlotDescriptor(item.slot);
                        return (
                          <div
                            key={item.slot}
                            className="p-2 bg-[#070b11] border border-slate-800 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-mono text-[#7dd3fc] truncate">
                                {t(desc.label)}
                              </div>
                              <div className="text-[11px] text-slate-300 truncate" title={item.fileName}>
                                {item.fileName} · {item.scale.toFixed(2)}× · {item.rotationYDeg}°
                                {item.hasAnimations ? ' · Anim' : ''}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleClearSlot(item.slot)}
                              className="shrink-0 px-2 py-1 bg-[#1b1216] hover:bg-rose-950 border border-rose-500/50 text-[11px] font-mono text-rose-200 cursor-pointer"
                            >
                              Reset
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
