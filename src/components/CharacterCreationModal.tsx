import { useState } from 'react';
import { SPEAKERS } from '../assets/portraits';
import {
  ARCHETYPES,
  CORE_STATS_META,
  CORE_STATS_ORDER,
  MAX_START_STAT,
  MIN_START_STAT,
  SIGNATURE_STAT_CAP,
  STARTING_STAT_POOL,
} from '../game/rules';
import type { ArchetypeId, CharacterBuild, CoreStatKey } from '../game/types';
import { t } from '../i18n';

interface CharacterCreationModalProps {
  onConfirm: (build: CharacterBuild) => void;
  onCancel: () => void;
}

export function CharacterCreationModal({ onConfirm, onCancel }: CharacterCreationModalProps) {
  const defaultArch = ARCHETYPES[0];
  const [archetypeId, setArchetypeId] = useState<ArchetypeId>(defaultArch.id);
  const [signatureStat, setSignatureStat] = useState<CoreStatKey>(defaultArch.signatureStat);
  const [coreStats, setCoreStats] = useState<Record<CoreStatKey, number>>({
    ...defaultArch.coreStats,
  });
  const [imgError, setImgError] = useState(false);

  const spentPoints = CORE_STATS_ORDER.reduce((sum, key) => sum + coreStats[key], 0);
  const remainingPoints = STARTING_STAT_POOL - spentPoints;
  const activeArchetype = ARCHETYPES.find((a) => a.id === archetypeId) ?? null;

  const selectArchetype = (id: Exclude<ArchetypeId, 'custom'>) => {
    const found = ARCHETYPES.find((a) => a.id === id);
    if (!found) return;
    setArchetypeId(found.id);
    setSignatureStat(found.signatureStat);
    setCoreStats({ ...found.coreStats });
  };

  const adjustStat = (key: CoreStatKey, delta: number) => {
    const nextVal = coreStats[key] + delta;
    if (nextVal < MIN_START_STAT || nextVal > MAX_START_STAT) return;
    if (delta > 0 && remainingPoints <= 0) return;
    setCoreStats((prev) => ({ ...prev, [key]: nextVal }));
    setArchetypeId('custom');
  };

  const handleConfirm = () => {
    if (remainingPoints !== 0) return;
    onConfirm({
      archetypeId,
      signatureStat,
      coreStats: { ...coreStats },
    });
  };

  const fagatka = SPEAKERS.fagatka;

  return (
    <div
      data-testid="character-creation"
      role="dialog"
      aria-label={t('Kreator Postaci Fagatki — Kalibracja Implantu')}
      className="fixed inset-0 z-50 bg-[#070a0e] text-slate-100 overflow-y-auto flex items-center justify-center p-3 sm:p-6"
    >
      <div className="w-full max-w-5xl bg-[#0b1016] border border-slate-700/90 shadow-2xl">
        {/* Top metallic bar */}
        <div className="h-1 w-full bg-[#38bdf8]" aria-hidden="true" />

        {/* Header */}
        <div className="px-5 py-4 sm:px-7 sm:py-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono text-[#38bdf8] tracking-widest uppercase">
              {t('CYBERBLOK 4 · POZIOM -2 · KALIBRACJA IMPLANTU')}
            </div>
            <h1 className="font-display font-bold text-3xl sm:text-4xl text-white tracking-wide mt-0.5">
              {t('PROFIL PSYCHOTECHNICZNY FAGATKI')}
            </h1>
          </div>
          <div className="text-right font-mono">
            <div className="text-[11px] text-slate-400 uppercase tracking-wider">
              {t('PULA DO ROZDANIA')}
            </div>
            <div
              data-testid="remaining-points"
              className={`text-2xl font-bold tabular-nums ${
                remainingPoints === 0 ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {remainingPoints} / {STARTING_STAT_POOL}
            </div>
          </div>
        </div>

        {/* Main 2-column grid */}
        <div className="p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Portrait + 3 Archetypes */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-start gap-4 p-3.5 bg-[#0e141c] border border-slate-800">
              <div className="w-20 h-20 shrink-0 bg-[#070a0e] border border-slate-700 relative overflow-hidden">
                {fagatka.image && !imgError ? (
                  <img
                    src={fagatka.image}
                    alt={t(fagatka.name)}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-mono text-xs text-[#38bdf8]">
                    {t('FAGATKA')}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-mono text-slate-400">
                  {t('OBIEKT:')} <span className="text-slate-100">{t('FAGATKA (POZ. 1)')}</span>
                </div>
                <div className="text-sm font-semibold text-[#38bdf8] mt-0.5">
                  {activeArchetype ? t(activeArchetype.name) : t('Własna konfiguracja')}
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  {activeArchetype
                    ? t(activeArchetype.flavor)
                    : t('Ręcznie skalibrowany układ nerwowy. Każda z 5 cech otwiera unikalne głosy w dialogach, testy 2k6 i fizyczne akcje w lokacjach 3D.')}
                </p>
              </div>
            </div>

            <div>
              <div className="text-xs font-mono text-slate-400 uppercase tracking-wider mb-2">
                {t('GOTOWE ARCHETYPY (KLIKNIJ, BY WGRYWAĆ PROFIL)')}
              </div>
              <div className="space-y-2.5">
                {ARCHETYPES.map((arch) => {
                  const selected = archetypeId === arch.id;
                  const sigMeta = CORE_STATS_META[arch.signatureStat];
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      data-testid={`archetype-${arch.id}`}
                      onClick={() => selectArchetype(arch.id)}
                      className={`w-full text-left p-3.5 border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#132030] border-[#38bdf8] text-white'
                          : 'bg-[#0e141c] hover:bg-[#141d28] border-slate-800 text-slate-200'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-display font-bold text-lg tracking-wide">
                          {t(arch.name)}
                        </span>
                        <span
                          className="text-[11px] font-mono uppercase shrink-0"
                          style={{ color: sigMeta.colorHex }}
                        >
                          {t('SYGNATURA:')} {t(sigMeta.short)}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {t(arch.subtitle)}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono text-slate-300 tabular-nums">
                        {CORE_STATS_ORDER.map((k) => {
                          const bonus = arch.signatureStat === k ? 1 : 0;
                          return (
                            <span key={k}>
                              {t(CORE_STATS_META[k].short)}{' '}
                              <strong style={{ color: CORE_STATS_META[k].colorHex }}>
                                {arch.coreStats[k] + bonus}
                              </strong>
                            </span>
                          );
                        })}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3 bg-[#0d1218] border border-slate-800 text-xs text-slate-400 leading-relaxed">
              <span className="font-mono text-slate-200">{t('MECHANIKA 2k6:')}</span> {t('Testy w dialogach rzucają dwiema kośćmi (')}<span className="font-mono text-slate-200">{t('2k6 + Cecha + Modyfikatory')}</span>{t('). Wysokie cechy automatycznie odzywają się w rozmowach jako pasywne głosy i ujawniają ukryte obiekty 3D w pokojach.')}
            </div>
          </div>

          {/* Right Column: Manual Allocation + Signature Stat */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="text-xs font-mono text-slate-400 uppercase tracking-wider">
                  {t('5 GŁÓWNYCH STATYSTYK (ZAKRES 1–5 + SYGNATURA +1)')}
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  {t('Sygnatura:')} <strong style={{ color: CORE_STATS_META[signatureStat].colorHex }}>
                    {t(CORE_STATS_META[signatureStat].label)} {t('(+1, limit')} {SIGNATURE_STAT_CAP})
                  </strong>
                </span>
              </div>

              <div className="space-y-2.5">
                {CORE_STATS_ORDER.map((key) => {
                  const meta = CORE_STATS_META[key];
                  const baseVal = coreStats[key];
                  const isSig = signatureStat === key;
                  const finalVal = Math.min(SIGNATURE_STAT_CAP, baseVal + (isSig ? 1 : 0));

                  return (
                    <div
                      key={key}
                      data-testid={`stat-row-${key}`}
                      className={`p-3.5 border transition-colors ${
                        isSig
                          ? 'bg-[#121a25] border-slate-600'
                          : 'bg-[#0e141c] border-slate-800'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2">
                            <span
                              className="font-display font-bold text-lg tracking-wide"
                              style={{ color: meta.colorHex }}
                            >
                              {t(meta.label)}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">
                              {t(meta.domain)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5 leading-snug">
                            {t(meta.description)}
                          </p>
                        </div>

                        {/* Controls */}
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSignatureStat(key)}
                            aria-pressed={isSig}
                            className={`px-2.5 py-1.5 text-[11px] font-mono border transition-colors cursor-pointer whitespace-nowrap ${
                              isSig
                                ? 'bg-[#1b2939] border-[#38bdf8] text-[#7dd3fc]'
                                : 'bg-[#0b1016] hover:bg-[#151e2a] border-slate-700 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {isSig ? t('SYGNATURA (+1)') : t('Ustaw Sygnaturę')}
                          </button>

                          <div className="flex items-center border border-slate-700 bg-[#080c11]">
                            <button
                              type="button"
                              aria-label={t('Zmniejsz {0}', meta.label)}
                              data-testid={`stat-dec-${key}`}
                              disabled={baseVal <= MIN_START_STAT}
                              onClick={() => adjustStat(key, -1)}
                              className="w-8 h-8 font-mono text-base text-slate-200 hover:bg-[#17212e] disabled:text-slate-600 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed"
                            >
                              −
                            </button>
                            <div
                              data-testid={`stat-val-${key}`}
                              className="w-10 text-center font-mono text-base font-bold tabular-nums"
                              style={{ color: meta.colorHex }}
                            >
                              {finalVal}
                            </div>
                            <button
                              type="button"
                              aria-label={t('Zwiększ {0}', meta.label)}
                              data-testid={`stat-inc-${key}`}
                              disabled={baseVal >= MAX_START_STAT || remainingPoints <= 0}
                              onClick={() => adjustStat(key, 1)}
                              className="w-8 h-8 font-mono text-base text-slate-200 hover:bg-[#17212e] disabled:text-slate-600 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* 6-segment level meter */}
                      <div className="mt-2.5 grid grid-cols-6 gap-1.5" aria-hidden="true">
                        {[1, 2, 3, 4, 5, 6].map((slot) => {
                          const filled = slot <= finalVal;
                          const isSigSlot = isSig && slot === finalVal;
                          const lockedSlot = !isSig && slot === 6;
                          return (
                            <div
                              key={slot}
                              className="h-1.5 transition-colors"
                              style={{
                                backgroundColor: filled
                                  ? meta.colorHex
                                  : lockedSlot
                                    ? '#11161f'
                                    : '#1e293b',
                                opacity: isSigSlot ? 1 : filled ? 0.85 : 0.45,
                              }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer actions */}
            <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2.5 bg-[#121822] hover:bg-[#1b2433] border border-slate-700 text-xs font-mono uppercase tracking-wider text-slate-300 cursor-pointer"
              >
                {t('Wróć do menu')}
              </button>

              <div className="flex items-center gap-3">
                {remainingPoints > 0 && (
                  <span className="text-xs font-mono text-amber-400">
                    {t('Rozdaj jeszcze')} {remainingPoints} {t('pkt')}
                  </span>
                )}
                <button
                  type="button"
                  data-testid="confirm-character-btn"
                  disabled={remainingPoints !== 0}
                  onClick={handleConfirm}
                  className="px-6 py-3 bg-[#38bdf8] hover:bg-[#7dd3fc] disabled:bg-slate-800 disabled:text-slate-500 text-[#051018] font-display font-bold text-xl tracking-wider uppercase transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {t('Zatwierdź profil i wejdź do Kapsuły')}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
