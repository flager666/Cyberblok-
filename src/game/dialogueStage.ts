import type { SpeakerId } from '../assets/portraits';
import type { CinematicCue } from './cinematics';
import type { ConversationLine } from './conversationShots';
import type { GestureCommand } from './dialogueGestures';

/**
 * The bridge between the dialogue UI and the 3D scene: DialogueBox publishes what should move
 * when a subtitle line starts, the viewport plays it. A plain singleton (like `narrator`), so the
 * two components need no shared props.
 */

export type DialogueStageEvent =
  | { type: 'gestures'; commands: GestureCommand[] }
  /** Who takes part in the conversation now (their idle breakers wait); empty when it ends. */
  | { type: 'cast'; speakers: SpeakerId[] }
  /** A subtitle line starts: the camera may cut to whoever speaks (conversationShots.ts). */
  | { type: 'line'; line: ConversationLine }
  /** The answers appeared: the camera calms down on Fagatka until one is picked. */
  | { type: 'choices' }
  /** The cutscene cue of the node on screen (`null` = no cutscene, back to the normal camera). */
  | { type: 'cinematic'; nodeId: string | null; cue: CinematicCue | null };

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
    /** DEV only: every shot the conversation camera cut to (`shot: null` = the chase camera). */
    __conversationShots?: { nodeId: string; lineIdx: number; shot: string | null; side: number; at: number }[];
    /** DEV only: every cutscene cue change (`nodeId: null` = the cutscene ended). */
    __cinematicLog?: { nodeId: string | null; at: number }[];
    /** DEV only: what the cutscene camera frames now. */
    __cinematicCamera?: { nodeId: string | null; t: number; shot: number };
    /** DEV only: jumps the cutscene camera to `seconds` into the current node's shots. */
    __cinematicSeek?: (seconds: number) => void;
  }
}

class DialogueStage {
  /** Whether Flager is in front of her and not on the link; the 3D scene says. */
  facingFlager: () => boolean = () => false;
  private listeners = new Set<Listener>();
  private cast: SpeakerId[] = [];
  /** For a viewport that mounts in the middle of a conversation. */
  private lastLine: ConversationLine | null = null;
  private cinematic: { nodeId: string; cue: CinematicCue } | null = null;

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    if (this.cast.length > 0) fn({ type: 'cast', speakers: [...this.cast] });
    if (this.cinematic) fn({ type: 'cinematic', ...this.cinematic });
    if (this.lastLine) fn({ type: 'line', line: this.lastLine });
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

  publishLine(line: ConversationLine): void {
    this.lastLine = line;
    this.emit({ type: 'line', line });
  }

  publishChoices(): void {
    this.emit({ type: 'choices' });
  }

  setCast(speakers: SpeakerId[]): void {
    const next = [...new Set(speakers)];
    if (next.length === this.cast.length && next.every((s, i) => s === this.cast[i])) return;
    this.cast = next;
    this.emit({ type: 'cast', speakers: [...next] });
  }

  /** Called on every node change; repeated calls for the same node do nothing. */
  setCinematic(nodeId: string, cue: CinematicCue | null): void {
    const next = cue ? { nodeId, cue } : null;
    if (next?.nodeId === this.cinematic?.nodeId && next?.cue === this.cinematic?.cue) return;
    this.cinematic = next;
    if (import.meta.env?.DEV && typeof window !== 'undefined') {
      (window.__cinematicLog ??= []).push({ nodeId: next ? nodeId : null, at: Date.now() });
    }
    this.emit({ type: 'cinematic', nodeId: next ? nodeId : null, cue });
  }

  getCinematic(): { nodeId: string; cue: CinematicCue } | null {
    return this.cinematic;
  }

  end(): void {
    this.lastLine = null;
    this.setCast([]);
    if (this.cinematic) this.setCinematic('', null);
  }

  private emit(event: DialogueStageEvent): void {
    for (const fn of this.listeners) fn(event);
  }
}

export const dialogueStage = new DialogueStage();
