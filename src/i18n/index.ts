/**
 * Język gry. Kluczem tłumaczenia jest polski tekst: dane gry (dialogi, mapy, zasady) i zapisy
 * trzymają polski oryginał, a `t()` podmienia go dopiero przy wyświetlaniu. Dzięki temu język
 * można zmienić w trakcie gry, a stary zapis pokazuje się w nowym języku.
 */
import { useSyncExternalStore } from 'react';
import { EN } from './en';
import { createTranslator } from './translate';

export type Lang = 'pl' | 'en';

const KEY = 'cyberblok.lang';
const TITLES: Record<Lang, string> = {
  pl: 'CyberBlok 4: Protokół Pionizacja',
  en: 'CyberBlok 4: Spine Protocol',
};

export function isLang(v: unknown): v is Lang {
  return v === 'pl' || v === 'en';
}

/** Zapisany wybór wygrywa; bez niego polskie urządzenie dostaje polski, każde inne angielski. */
export function pickInitialLang(
  saved: string | null,
  deviceLangs: readonly string[],
  forced: string | null = null
): Lang {
  if (isLang(forced)) return forced;
  if (isLang(saved)) return saved;
  const first = deviceLangs[0];
  if (!first) return 'pl';
  return /^pl\b/i.test(first) ? 'pl' : 'en';
}

function load(): Lang {
  // Bez okna (testy, skrypty) zostaje polski oryginał.
  if (typeof window === 'undefined') return 'pl';
  let saved: string | null = null;
  let forced: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    /* ignore */
  }
  if (import.meta.env?.DEV) forced = new URLSearchParams(window.location.search).get('lang');
  return pickInitialLang(saved, navigator.languages ?? [navigator.language], forced);
}

let current: Lang = load();
const listeners = new Set<() => void>();

function applyToDocument(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = current;
  document.title = TITLES[current];
}
applyToDocument();

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  if (lang === current) return;
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
  applyToDocument();
  listeners.forEach((l) => l());
}

export function subscribeLang(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Bieżący język; komponent przerysuje się po zmianie. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribeLang, getLang, getLang);
}

/** Teksty bez tłumaczenia napotkane w tej sesji (tylko DEV, dla testów w przeglądarce). */
const missing = new Set<string>();
if (typeof window !== 'undefined' && import.meta.env?.DEV) {
  (window as unknown as { __i18nMissing: Set<string> }).__i18nMissing = missing;
}

const toEnglish = createTranslator(EN, (text) => {
  if (import.meta.env?.DEV) missing.add(text);
});

/**
 * Tekst w bieżącym języku. `args` wypełniają `{0}`, `{1}`… w kluczu, a tekstowe argumenty
 * same też są tłumaczone. Działa również na gotowych, sklejonych zdaniach z logiki gry.
 */
export function t(pl: string, ...args: Array<string | number>): string;
export function t(
  pl: string | null | undefined,
  ...args: Array<string | number>
): string | undefined;
export function t(
  pl: string | null | undefined,
  ...args: Array<string | number>
): string | undefined {
  if (pl === null || pl === undefined) return undefined;
  const text = current === 'pl' ? pl : toEnglish(pl);
  if (args.length === 0) return text;
  return text.replace(/\{(\d+)\}/g, (whole, i: string) => {
    const arg = args[Number(i)];
    if (arg === undefined) return whole;
    return typeof arg === 'string' && current !== 'pl' ? toEnglish(arg) : String(arg);
  });
}

export function getLocale(): string {
  return current === 'pl' ? 'pl-PL' : 'en-US';
}

export function formatNumber(n: number): string {
  return n.toLocaleString(getLocale());
}
