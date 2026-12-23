import type { SpeakerId } from '../assets/portraits';
import { getLang, type Lang } from '../i18n';

export type NarratorStatus = 'idle' | 'loading' | 'playing' | 'error';

export interface NarratorSnapshot {
  status: NarratorStatus;
  activeKey: string | null;
  error: string | null;
  endedKey: string | null;
}

const NARRATOR_PREF_KEY = 'cyberblok4_ai_narrator_v1';
const MAX_CLIENT_CACHE = 48;

export function resolveInitialNarratorEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(NARRATOR_PREF_KEY);
    if (saved === '0') return false;
    if (saved === '1') return true;
  } catch {
    // Ignore storage access errors
  }
  return true;
}

export function persistNarratorEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NARRATOR_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Cleans dialogue text for natural TTS narration (collapses excessive whitespace
 * and trims decorative brackets while preserving Polish diacritics & punctuation).
 */
export function prepareDialogueSpeechText(rawText: string): string {
  return rawText
    .replace(/\r\n/g, '\n')
    .replace(/([.!?…:;])\s*\n{2,}/g, '$1 ')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ' ')
    .replace(/[*`~]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

export function buildSpeechCacheKey(speaker: SpeakerId, text: string, lang: Lang = getLang()): string {
  return `${lang}:${speaker}:${prepareDialogueSpeechText(text)}`;
}

/** Lektor na żywo wymaga serwera gry; w aplikacji na telefon go nie ma. */
export function isLiveNarratorAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  const native = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return !native?.isNativePlatform?.();
}

type NarratorListener = (snapshot: NarratorSnapshot) => void;

class DialogueNarratorController {
  private audio: HTMLAudioElement | null = null;
  private abortController: AbortController | null = null;
  private cache = new Map<string, string>();
  private inFlightPrefetches = new Map<string, Promise<string | null>>();
  private listeners = new Set<NarratorListener>();
  private requestSeq = 0;
  private snapshot: NarratorSnapshot = {
    status: 'idle',
    activeKey: null,
    error: null,
    endedKey: null,
  };

  getSnapshot(): NarratorSnapshot {
    return this.snapshot;
  }

  subscribe(listener: NarratorListener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(next: NarratorSnapshot): void {
    this.snapshot = next;
    this.listeners.forEach((fn) => fn(next));
  }

  private putCache(key: string, objectUrl: string): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }
    this.cache.set(key, objectUrl);
    if (this.cache.size > MAX_CLIENT_CACHE) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        const oldUrl = this.cache.get(oldestKey);
        if (oldUrl && typeof URL !== 'undefined') {
          URL.revokeObjectURL(oldUrl);
        }
        this.cache.delete(oldestKey);
      }
    }
  }

  /**
   * Warms the client TTS cache in the background for an upcoming epilogue beat.
   */
  prefetch(rawText: string, speaker: SpeakerId): void {
    const cleanText = prepareDialogueSpeechText(rawText);
    if (!cleanText || typeof fetch === 'undefined' || !isLiveNarratorAvailable()) return;
    const lang = getLang();
    const cacheKey = buildSpeechCacheKey(speaker, cleanText, lang);
    if (this.cache.has(cacheKey) || this.inFlightPrefetches.has(cacheKey)) {
      return;
    }

    const task = fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleanText, speaker, lang }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const wavBlob = await res.blob();
        const objectUrl = URL.createObjectURL(wavBlob);
        this.putCache(cacheKey, objectUrl);
        return objectUrl;
      })
      .catch(() => null)
      .finally(() => {
        this.inFlightPrefetches.delete(cacheKey);
      });

    this.inFlightPrefetches.set(cacheKey, task);
  }

  pause(): void {
    if (this.audio && !this.audio.paused) {
      this.audio.pause();
    }
  }

  resume(): void {
    if (this.audio && this.audio.paused && this.snapshot.status === 'playing') {
      this.audio.play().catch(() => {});
    }
  }

  stop(): void {
    this.requestSeq += 1;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
      try {
        this.audio.currentTime = 0;
      } catch {
        // Ignore seek errors on unready audio elements
      }
      this.audio = null;
    }
    if (
      this.snapshot.status !== 'idle' ||
      this.snapshot.error !== null ||
      this.snapshot.endedKey !== null
    ) {
      this.emit({ status: 'idle', activeKey: null, error: null, endedKey: null });
    }
  }

  /**
   * Czas odtwarzania bieżącego nagrania (sekundy) — napisy dialogów idą za nim.
   * `duration` jest null, dopóki przeglądarka nie zna długości pliku.
   */
  getPlayback(): { currentTime: number; duration: number | null; paused: boolean } | null {
    if (!this.audio) return null;
    const d = this.audio.duration;
    return {
      currentTime: this.audio.currentTime,
      duration: Number.isFinite(d) && d > 0 ? d : null,
      paused: this.audio.paused,
    };
  }

  /** Przewija bieżące nagranie (przeskok napisu). */
  seek(seconds: number): void {
    if (!this.audio) return;
    try {
      this.audio.currentTime = Math.max(0, seconds);
    } catch {
      // Ignore seek errors on unready audio elements
    }
  }

  /**
   * Odtwarza gotowe nagranie z `public/voice/`. `false`, gdy pliku nie da się
   * odtworzyć i trzeba sięgnąć po inny głos.
   */
  async playUrl(key: string, url: string): Promise<boolean> {
    this.stop();
    const seq = this.requestSeq;
    this.emit({ status: 'loading', activeKey: key, error: null, endedKey: null });
    return this.startAudio(url, key, seq);
  }

  async speak(key: string, rawText: string, speaker: SpeakerId): Promise<void> {
    const cleanText = prepareDialogueSpeechText(rawText);
    if (!cleanText || !isLiveNarratorAvailable()) {
      this.stop();
      return;
    }

    this.stop();
    const seq = this.requestSeq;
    const lang = getLang();
    const cacheKey = buildSpeechCacheKey(speaker, cleanText, lang);

    const cachedUrl = this.cache.get(cacheKey);
    if (cachedUrl) {
      await this.playObjectUrl(cachedUrl, key, seq);
      return;
    }

    const pendingPrefetch = this.inFlightPrefetches.get(cacheKey);
    if (pendingPrefetch) {
      this.emit({ status: 'loading', activeKey: key, error: null, endedKey: null });
      const prefetchedUrl = await pendingPrefetch;
      if (seq !== this.requestSeq) return;
      if (prefetchedUrl) {
        await this.playObjectUrl(prefetchedUrl, key, seq);
        return;
      }
    }

    const controller = new AbortController();
    this.abortController = controller;
    this.emit({ status: 'loading', activeKey: key, error: null, endedKey: null });

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText, speaker, lang }),
        signal: controller.signal,
      });

      if (seq !== this.requestSeq) return;

      if (!res.ok) {
        let errMessage = 'Głos postaci chwilowo niedostępny.';
        try {
          const errJson = (await res.json()) as { error?: string };
          if (errJson?.error) errMessage = errJson.error;
        } catch {
          // Use fallback message
        }
        this.emit({ status: 'error', activeKey: key, error: errMessage, endedKey: null });
        return;
      }

      const wavBlob = await res.blob();
      if (seq !== this.requestSeq) return;

      const objectUrl = URL.createObjectURL(wavBlob);
      this.putCache(cacheKey, objectUrl);
      await this.playObjectUrl(objectUrl, key, seq);
    } catch (err) {
      if (seq !== this.requestSeq) return;
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      this.emit({
        status: 'error',
        activeKey: key,
        error: 'Brak połączenia z usługą głosu.',
        endedKey: null,
      });
    } finally {
      if (this.abortController === controller) {
        this.abortController = null;
      }
    }
  }

  private async playObjectUrl(url: string, key: string, seq: number): Promise<void> {
    const ok = await this.startAudio(url, key, seq);
    if (!ok) this.emitPlaybackError(key);
  }

  private emitPlaybackError(key: string): void {
    this.emit({ status: 'error', activeKey: key, error: 'Nie udało się odtworzyć nagrania.', endedKey: null });
  }

  /** `false` tylko wtedy, gdy plik jest zły; przerwanie i blokada autoodtwarzania to nie błąd pliku. */
  private async startAudio(url: string, key: string, seq: number): Promise<boolean> {
    if (seq !== this.requestSeq) return true;
    let started = false;
    const audio = new Audio(url);
    audio.volume = 0.92;
    this.audio = audio;

    audio.onended = () => {
      if (seq !== this.requestSeq) return;
      this.audio = null;
      this.emit({ status: 'idle', activeKey: null, error: null, endedKey: key });
    };

    audio.onerror = () => {
      // Błąd przed startem odrzuca `play()` i obsługuje go `catch` niżej.
      if (seq !== this.requestSeq || !started) return;
      this.audio = null;
      this.emitPlaybackError(key);
    };

    try {
      this.emit({ status: 'playing', activeKey: key, error: null, endedKey: null });
      await audio.play();
      started = true;
      return true;
    } catch (err) {
      if (seq !== this.requestSeq) return true;
      this.audio = null;
      if (err instanceof DOMException && err.name === 'NotSupportedError') return false;
      // Browser autoplay policy may block before user gesture; let caller handle fallback
      this.emit({ status: 'idle', activeKey: null, error: null, endedKey: null });
      return true;
    }
  }
}

export const narrator = new DialogueNarratorController();
