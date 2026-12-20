import type { SpeakerId } from '../assets/portraits';
import type { GestureCommand } from './dialogueGestures';

/**
 * The bridge between the dialogue UI and the 3D scene: DialogueBox publishes what should move
 * when a subtitle line starts, the viewport plays it. A plain singleton (like `narrator`), so the
 * two components need no shared props.
 */

export type DialogueStageEvent =
  | { type: 'gestures'; commands: GestureCommand[] }
  /** Who takes part in the conversation now (their idle breakers wait); empty when it ends. */
  | { type: 'cast'; speakers: SpeakerId[] };

type Listener = (event: DialogueStageEvent) => void;

interface GestureLogEntry extends GestureCommand {
  at: number;
}

declare global {
  interface Window {
    /** DEV only: every gesture published, for tests. */
    __dialogueGestures?: GestureLogEntry[];
    /** DEV only: what the 3D scene did with each gesture (`played: false` = no body or no clip). */
    __dialogueGesturesPlayed?: (GestureLogEntry & { played: boolean })[];
  }
}

class DialogueStage {
  private listeners = new Set<Listener>();
  private cast: SpeakerId[] = [];

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    if (this.cast.length > 0) fn({ type: 'cast', speakers: [...this.cast] });
    return () => {
      this.listeners.delete(fn);
    };
  }

  publishGestures(commands: GestureCommand[]): void {
    if (commands.length === 0) return;
    if (import.meta.env?.DEV && typeof window !== 'undefined') {
      const log = (window.__dialogueGestures ??= []);
      const at = Date.now();
      for (const c of commands) log.push({ ...c, at });
    }
    this.emit({ type: 'gestures', commands });
  }

  setCast(speakers: SpeakerId[]): void {
    const next = [...new Set(speakers)];
    if (next.length === this.cast.length && next.every((s, i) => s === this.cast[i])) return;
    this.cast = next;
    this.emit({ type: 'cast', speakers: [...next] });
  }

  end(): void {
    this.setCast([]);
  }

  private emit(event: DialogueStageEvent): void {
    for (const fn of this.listeners) fn(event);
  }
}

export const dialogueStage = new DialogueStage();
