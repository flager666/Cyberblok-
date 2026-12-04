/** Ustawienie jasności obrazu (mnożnik 0.5–1.6, 1.0 = domyślna), trwałe w localStorage. */
const KEY = 'cyberblok.brightness';
export const BRIGHTNESS_MIN = 0.5;
export const BRIGHTNESS_MAX = 1.6;
/** Bazowa ekspozycja renderera (przy jasności 1.0). */
export const BASE_EXPOSURE = 1.04;

export function clampBrightness(v: number): number {
  if (!Number.isFinite(v)) return 1;
  return Math.min(BRIGHTNESS_MAX, Math.max(BRIGHTNESS_MIN, v));
}

function load(): number {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    return raw === null ? 1 : clampBrightness(parseFloat(raw));
  } catch {
    return 1;
  }
}

let current = load();
const listeners = new Set<(v: number) => void>();

export function getBrightness(): number {
  return current;
}

export function setBrightness(v: number): void {
  current = clampBrightness(v);
  try {
    localStorage.setItem(KEY, String(current));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l(current));
}

export function subscribeBrightness(l: (v: number) => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}
