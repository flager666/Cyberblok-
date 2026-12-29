import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BOSS_TEST_START_LABELS,
  clampStat,
  createDefaultBossTestConfig,
  previewBossLoadout,
  type BossTestConfig,
  type BossTestGpu,
  type BossTestStart,
} from '../game/bossTest';
import { ABSOLUTE_STAT_CAP, CORE_STATS_META, CORE_STATS_ORDER } from '../game/rules';
import { DIFFICULTIES, DIFFICULTY_LABELS } from '../game/cyberRecords';
import type { CoreStatKey } from '../game/types';

interface BossTestModalProps {
  initialStats: Record<CoreStatKey, number>;
  onConfirm: (cfg: BossTestConfig) => void;
  onCancel: () => void;
}

const STORAGE_KEY = 'cyberblok4_dev_boss_test_v1';

function loadSaved(initialStats: Record<CoreStatKey, number>): BossTestConfig {
  const fallback = createDefaultBossTestConfig(initialStats);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const saved = JSON.parse(raw) as Partial<BossTestConfig>;
    return { ...fallback, ...saved, stats: { ...fallback.stats, ...(saved.stats ?? {}) } };
  } catch {
    return fallback;
  }
}

const GPU_OPTIONS: Array<{ id: BossTestGpu; label: string; effect: string }> = [
  { id: 'none', label: 'Brak / sprzedana', effect: 'bez bonusu' },
  { id: 'mounted', label: 'Zamontowana (Złoty Krzem)', effect: 'ostrzał o 15% szybszy' },
  { id: 'gifted_flager', label: 'Oddana Flagerowi', effect: '1 osłona Flagera przed trafieniem' },
];

function Toggle({
  checked,
  onChange,
  title,
  effect,
  testId,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  title: string;
  effect: string;
  testId: string;
}) {
  return (
    <label
      className={`flex items-start gap-3 px-3 py-2.5 min-h-[44px] border cursor-pointer transition-colors ${
        checked ? 'border-[#38bdf8]/70 bg-[#0e1b28]' : 'border-slate-700 bg-[#0b1016] hover:border-slate-500'
      }`}
    >
      <input
        type="checkbox"
        data-testid={testId}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 w-4 h-4 accent-[#38bdf8] shrink-0"
      />
      <span className="min-w-0">
        <span className="block text-sm text-slate-100">{title}</span>
        <span className="block text-xs font-mono text-slate-400">{effect}</span>
      </span>
    </label>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="font-mono text-xs tracking-[0.2em] text-[#38bdf8] uppercase">{title}</h3>
      {children}
    </section>
  );
}

/**
 * Developer loadout picker shown before the shortcut into the WITEK-OMEGA fight.
 * The last choice is remembered in localStorage so repeated tests start from it.
 */
export function BossTestModal({ initialStats, onConfirm, onCancel }: BossTestModalProps) {
  const [cfg, setCfg] = useState<BossTestConfig>(() => loadSaved(initialStats));
  const set = <K extends keyof BossTestConfig>(key: K, value: BossTestConfig[K]) =>
    setCfg((prev) => ({ ...prev, [key]: value }));
  const setStat = (key: CoreStatKey, value: number) =>
    setCfg((prev) => ({ ...prev, stats: { ...prev.stats, [key]: clampStat(value) } }));

  const preview = useMemo(() => previewBossLoadout(cfg), [cfg]);
  const atBoss = cfg.start !== 'stage1';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const confirm = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch {
      /* storage full / private mode: just start */
    }
    onConfirm(cfg);
  };

  const reset = () => setCfg(createDefaultBossTestConfig(initialStats));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Test walki z WITEK-OMEGA"
      data-testid="boss-test-modal"
      className="fixed inset-0 z-50 bg-black/84 flex items-center justify-center p-3 sm:p-5 touch:p-0"
    >
      <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col bg-[#0b1016] border border-amber-500/50 shadow-2xl overflow-hidden touch:max-w-none touch:h-full touch:max-h-none touch:border-0 touch:pl-[env(safe-area-inset-left)] touch:pr-[env(safe-area-inset-right)] touch:pt-[env(safe-area-inset-top)] touch:pb-[env(safe-area-inset-bottom)]">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono text-[11px] tracking-[0.25em] text-amber-400">TRYB DEWELOPERSKI</div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-white tracking-wide leading-tight truncate">
              Walka z WITEK-OMEGA
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Zamknij"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-5 py-4 grid grid-cols-1 gap-5 md:grid-cols-2 phone-land:grid-cols-2">
          <div className="space-y-5 min-w-0">
            <Section title="Start">
              <div className="grid gap-1.5">
                {(Object.keys(BOSS_TEST_START_LABELS) as BossTestStart[]).map((id) => (
                  <label
                    key={id}
                    className={`flex items-center gap-3 px-3 py-2 min-h-[44px] border cursor-pointer ${
                      cfg.start === id ? 'border-amber-400/70 bg-[#1a150b]' : 'border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    <input
                      type="radio"
                      name="boss-start"
                      data-testid={`boss-start-${id}`}
                      checked={cfg.start === id}
                      onChange={() => set('start', id)}
                      className="w-4 h-4 accent-amber-400"
                    />
                    <span className="text-sm text-slate-100">{BOSS_TEST_START_LABELS[id]}</span>
                  </label>
                ))}
              </div>
            </Section>

            <Section title="Poziom trudności">
              <div className="grid grid-cols-3 gap-1.5">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    data-testid={`boss-difficulty-${d}`}
                    onClick={() => set('difficulty', d)}
                    className={`min-h-[44px] border text-xs font-mono cursor-pointer ${
                      cfg.difficulty === d
                        ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                        : 'border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {DIFFICULTY_LABELS[d].name}
                  </button>
                ))}
              </div>
            </Section>

            <Section title="Przedmioty">
              <div className="grid gap-1.5">
                <Toggle
                  testId="boss-item-kartofel"
                  checked={cfg.kartofel}
                  onChange={(v) => set('kartofel', v)}
                  title="Naładowany Kartofel-Bank"
                  effect="jednorazowo: pełne tarcze, +1 bomba EMP, nietykalność"
                />
                <Toggle
                  testId="boss-item-firewall"
                  checked={cfg.firewall}
                  onChange={(v) => set('firewall', v)}
                  title="Moduł Prekompilowanego Firewalla v4"
                  effect="+1 tarcza, +1 bomba EMP (w grze daje też +2 SKRYPTY — ustaw niżej)"
                />
              </div>
              <div className="pt-1 text-xs font-mono text-slate-400">Karta GTX 1080 Ti</div>
              <div className="grid gap-1.5">
                {GPU_OPTIONS.map((o) => (
                  <label
                    key={o.id}
                    className={`flex items-start gap-3 px-3 py-2 min-h-[44px] border cursor-pointer ${
                      cfg.gpu === o.id ? 'border-[#38bdf8]/70 bg-[#0e1b28]' : 'border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    <input
                      type="radio"
                      name="boss-gpu"
                      data-testid={`boss-gpu-${o.id}`}
                      checked={cfg.gpu === o.id}
                      onChange={() => set('gpu', o.id)}
                      className="mt-1 w-4 h-4 accent-[#38bdf8]"
                    />
                    <span>
                      <span className="block text-sm text-slate-100">{o.label}</span>
                      <span className="block text-xs font-mono text-slate-400">{o.effect}</span>
                    </span>
                  </label>
                ))}
              </div>
            </Section>

            <Section title="Decyzje fabularne">
              <div className="grid gap-1.5">
                <Toggle
                  testId="boss-flag-cooled"
                  checked={cfg.serverCooled}
                  onChange={(v) => set('serverCooled', v)}
                  title="Serwer schłodzony (Akt IV)"
                  effect="+1 tarcza"
                />
                <Toggle
                  testId="boss-flag-bioreset"
                  checked={cfg.biologicalReset}
                  onChange={(v) => set('biologicalReset', v)}
                  title="Reset biologiczny"
                  effect="+1 tarcza"
                />
              </div>
            </Section>
          </div>

          <div className="space-y-5 min-w-0">
            <Section title="Cechy postaci">
              <div className="grid gap-1.5">
                {CORE_STATS_ORDER.map((k) => {
                  const meta = CORE_STATS_META[k];
                  const v = cfg.stats[k];
                  return (
                    <div key={k} className="flex items-center gap-2 px-3 py-1.5 border border-slate-800 bg-[#0a0e14]">
                      <span className="w-24 sm:w-28 shrink-0 font-mono text-xs" style={{ color: meta.colorHex }}>
                        {meta.label}
                        {k === 'skrypty' && <span className="block text-[10px] text-slate-400">wpływa na walkę</span>}
                      </span>
                      <button
                        type="button"
                        aria-label={`${meta.label} minus`}
                        onClick={() => setStat(k, v - 1)}
                        className="w-[44px] h-[44px] sm:w-9 sm:h-9 touch:w-[44px] touch:h-[44px] border border-slate-700 text-slate-200 hover:border-slate-500 cursor-pointer"
                      >
                        −
                      </button>
                      <input
                        type="range"
                        min={1}
                        max={ABSOLUTE_STAT_CAP}
                        value={v}
                        data-testid={`boss-stat-${k}`}
                        onChange={(e) => setStat(k, Number(e.target.value))}
                        className="flex-1 min-w-0 accent-[#38bdf8]"
                      />
                      <button
                        type="button"
                        aria-label={`${meta.label} plus`}
                        onClick={() => setStat(k, v + 1)}
                        className="w-[44px] h-[44px] sm:w-9 sm:h-9 touch:w-[44px] touch:h-[44px] border border-slate-700 text-slate-200 hover:border-slate-500 cursor-pointer"
                      >
                        +
                      </button>
                      <span className="w-6 text-right font-mono text-slate-100 tabular-nums">{v}</span>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-slate-400">
                SKRYPTY 5+ dają rakiety, 6+ drugi poziom broni na starcie, każdy punkt +6% obrażeń (maks. +45%).
              </p>
            </Section>

            <Section title={atBoss ? 'Broń przy bossie' : 'Broń (od etapu 1 wynika z SKRYPTÓW)'}>
              <div className={`space-y-2 ${atBoss ? '' : 'opacity-40 pointer-events-none'}`}>
                <div className="flex gap-1.5">
                  {(['vulcan', 'laser'] as const).map((w) => (
                    <button
                      key={w}
                      type="button"
                      data-testid={`boss-weapon-${w}`}
                      onClick={() => set('weapon', w)}
                      className={`flex-1 min-w-0 px-2 min-h-[44px] border text-sm font-mono uppercase cursor-pointer ${
                        cfg.weapon === w
                          ? w === 'vulcan'
                            ? 'border-red-400 bg-red-500/15 text-red-200'
                            : 'border-sky-400 bg-sky-500/15 text-sky-200'
                          : 'border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {w === 'vulcan' ? 'Vulcan (szeroki)' : 'Laser (przebija)'}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-mono text-slate-400 w-14 shrink-0">Poziom</span>
                  {[1, 2, 3, 4].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      data-testid={`boss-weapon-level-${lvl}`}
                      onClick={() => set('weaponLevel', lvl)}
                      className={`flex-1 min-w-0 min-h-[44px] border font-mono cursor-pointer ${
                        cfg.weaponLevel === lvl
                          ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                          : 'border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
                <Toggle
                  testId="boss-weapon-missiles"
                  checked={cfg.missiles}
                  onChange={(v) => set('missiles', v)}
                  title="Rakiety naprowadzane"
                  effect="dodatkowy ostrzał w cel"
                />
              </div>
            </Section>

            <Section title="Podgląd (z silnika walki)">
              <div
                data-testid="boss-test-preview"
                className="grid grid-cols-2 gap-x-4 gap-y-1 px-3 py-2.5 border border-slate-800 bg-[#070b10] font-mono text-xs text-slate-300"
              >
                <span>Tarcze</span>
                <span className="text-right text-slate-100">{preview.shield}</span>
                <span>Bomby EMP</span>
                <span className="text-right text-slate-100">{preview.bombs}</span>
                <span>Życia</span>
                <span className="text-right text-slate-100">{preview.lives}</span>
                <span>Broń</span>
                <span className="text-right text-slate-100">
                  {preview.weapon === 'vulcan' ? 'Vulcan' : 'Laser'} {preview.weaponLevel}
                  {preview.missiles ? ' + rakiety' : ''}
                </span>
                <span>Obrażenia</span>
                <span className="text-right text-slate-100">+{preview.damageBonusPercent}%</span>
                <span>Specjalne</span>
                <span className="text-right text-slate-100">
                  {[
                    preview.goldenSilicon ? 'Złoty Krzem' : null,
                    preview.flagerAegis ? 'Osłona Flagera' : null,
                    cfg.kartofel ? 'Kartofel' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </span>
              </div>
            </Section>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={reset}
            className="px-4 min-h-[44px] border border-slate-700 text-slate-300 hover:border-slate-500 text-sm cursor-pointer"
          >
            Domyślne
          </button>
          <div className="flex gap-2 ml-auto">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 min-h-[44px] border border-slate-700 text-slate-300 hover:border-slate-500 text-sm cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="button"
              data-testid="boss-test-start"
              onClick={confirm}
              className="px-6 min-h-[44px] bg-amber-400 hover:bg-amber-300 text-[#140d02] font-display font-bold tracking-wider uppercase cursor-pointer"
            >
              Do walki
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
