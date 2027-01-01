import type { SpeakerId } from '../assets/portraits';
import type { DialogueGestureCue, DialogueGestureId, DialogueNode } from './types';

/**
 * Picks the body language for each subtitle line of a conversation. DialogueBox calls the
 * director when a line starts (in sync with the voice, see subtitles.ts) and forwards the result
 * to the 3D scene through dialogueStage.ts. Rules, strongest first:
 * 1. hand-placed cues from the script (`node.gestures`, anchored to a fragment of the line);
 * 2. the implant link: away from his desk Flager talks over Fagatka's earpiece, so each of
 *    his lines makes her touch it (`radio_listen`), and so does each of her own lines, or answer,
 *    in that conversation (`radio_talk`);
 * 3. the stage note on a node's first line ("kiwa głową" -> `agree`), plus `implant_touch` for
 *    implant notifications;
 * 4. a few cautious cues in the line itself (greetings, "Dobra," ...);
 * 5. talking hands: a gesture that fits the words (a question, "nie", "tam", counting on fingers)
 *    or a plain one, on about every second line and never the same one twice in a row. Whoever
 *    listens nods now and then.
 * Automatic gestures are rate-limited per character so fast clicking never makes anyone twitch.
 * Nothing is random: the same conversation always plays the same way.
 */

export interface GestureCommand {
  /** `fagatka` is the player character. */
  actor: SpeakerId;
  gesture: DialogueGestureId;
}

/** Speakers heard over the implant link, unless she stands in front of them (`faceToFace`). */
export const REMOTE_SPEAKERS: ReadonlySet<SpeakerId> = new Set<SpeakerId>(['flager']);

/** Speakers whose lines say nothing about the room's company (narration, the player). */
const NEUTRAL_SPEAKERS: ReadonlySet<SpeakerId> = new Set<SpeakerId>(['fagatka', 'system']);

export const RADIO_GESTURE_GAP_MS = 1200;
export const CONTENT_GESTURE_GAP_MS = 4000;
/** A listener reacts at most this often, and not before this many lines of the other one. */
export const LISTENER_GAP_MS = 7000;
export const LISTENER_LINES = 3;

const STAGE_NOTE_RULES: ReadonlyArray<readonly [RegExp, DialogueGestureId]> = [
  [/płacz|płacze|łz[aąy]|szloch/i, 'cry'],
  [/klaszcz|klaskan|bije brawo/i, 'clap'],
  [/kiwa głową|kiwnięci|potakuj|przytakuj|skin(?:ie|ął|ęła) głową/i, 'agree'],
  [/krzyżuje (?:ręce|ramiona)|zakłada ręce|skrzyżowan/i, 'fold_arms'],
  [/krzyk|krzycz|wrzeszcz|wrzask|wściek|uderza pięścią|warczy/i, 'angry'],
  // Not "westchnienie ulgi" (relief) and not "przekrzywiony" (a tilted lamp post).
  [/^(?!.*ulg[iaą]).*(?:westchn|wzdycha|(?:^|\s)krzywi|zirytowan|irytacj|przewraca oczami)/i, 'frustrated'],
  [/wzrusza ramionami/i, 'shrug'],
  [/^wskazuje/i, 'point'],
  [/rozgląda|zerka|podejrzliwie|lustruje/i, 'look_around'],
  [/macha|wita się|pozdrawia|salutuje/i, 'greet'],
];

const IMPLANT_RULE = /implant|siatków|powiadomieni|aktualizacj/i;

/** Lookahead instead of \b: JS word boundaries do not understand Polish letters (cześć). */
const WORD_END = '(?=[\\s,.!?…:;—–-]|$)';
const OPENING = '^[„"«(\\s]*';
const GREETING_RULE = new RegExp(
  `${OPENING}(?:siema(?:nko|ka)?|cześć|hej|elo|witaj(?:cie)?|witam|dzień dobry|dobry wieczór|yo)${WORD_END}`,
  'i'
);
const AGREE_RULE = new RegExp(`${OPENING}(?:no dobra|tak|dobra|jasne|spoko|okej|ok|zgoda)(?=[,.!…])`, 'i');
const SWEAR_RULE = /kurw|pierdol|jeb|chuj/i;

const word = (alternatives: string) => new RegExp(`(?<![\\p{L}])(?:${alternatives})(?![\\p{L}])`, 'iu');

/** Talking hands by the words of a line, tried in order; each rule has a second choice. */
const TALK_RULES: ReadonlyArray<readonly [RegExp, DialogueGestureId, DialogueGestureId]> = [
  [word('nie wiem|kto wie|nieważne|trudno|wszystko jedno|jakoś|peszek|może|chyba|ładna próba|w sumie'), 'shrug', 'open_hands'],
  [word('czekaj|zaraz|hmm+|pamiętam|pamiętasz|dziwne|ciekawe|zastanów'), 'think', 'question'],
  [new RegExp(`${OPENING}(?:o )?nie${WORD_END}|(?<![\\p{L}])(?:żadn\\p{L}*|nigdy|ani)(?![\\p{L}])`, 'iu'), 'deny', 'explain_left'],
  [word('po pierwsze|po drugie|po trzecie|jeden:|dwa:|trzy:|dlatego|czyli|bo|żeby|algorytm|procent'), 'explain', 'explain_left'],
  [/\?/, 'question', 'open_hands'],
  [word('tam|patrz|zobacz|widzisz|widzicie|bierz|weź|łap|idź|spadaj|zmykaj|przyjdź|tę|tamtą'), 'point', 'explain'],
  [word('wszyscy|wszystko|wszystkie|milion\\p{L}*|cał\\p{L}+|zero|koniec|nikt|ludzie|ludzi|świat'), 'open_hands', 'explain'],
];
const TALK_FILLERS: readonly DialogueGestureId[] = ['explain', 'open_hands', 'explain_left'];

/** The talking gesture for a line; `last` is never repeated, `turn` rotates the plain ones. */
export function talkingGesture(line: string, last: DialogueGestureId | null, turn: number): DialogueGestureId {
  const worded = wordedGesture(line, last);
  if (worded) return worded;
  const at = turn % TALK_FILLERS.length;
  return TALK_FILLERS[at] === last ? TALK_FILLERS[(at + 1) % TALK_FILLERS.length] : TALK_FILLERS[at];
}

/** Only a gesture the words ask for, or null. */
function wordedGesture(line: string, last: DialogueGestureId | null): DialogueGestureId | null {
  for (const [rule, first, second] of TALK_RULES) {
    if (rule.test(line)) return first === last ? second : first;
  }
  return null;
}

const STRONG_GESTURES: ReadonlySet<DialogueGestureId> = new Set<DialogueGestureId>(['cry', 'angry', 'frustrated']);

/** A line worth a close-up: a shout, tears, an outburst. Other gestures need the hands in frame. */
export function isStrongLine({ node, stageNote, lines, lineIdx }: Omit<LineStart, 'nowMs'>): boolean {
  const line = lines[lineIdx] ?? '';
  if ((node.gestures ?? []).some((c) => (c.actor ?? node.speaker) === node.speaker && STRONG_GESTURES.has(c.gesture) && cueLineIndex(c, lines) === lineIdx)) {
    return true;
  }
  if (node.speaker === 'system') return false;
  const note = lineIdx === 0 ? gestureFromStageNote(stageNote) : null;
  if (note && STRONG_GESTURES.has(note)) return true;
  return /[?!]!|!\?/.test(line) || (line.includes('!') && SWEAR_RULE.test(line));
}

/** The stage-note gesture for a speaker who is in the room, or null. */
export function gestureFromStageNote(stageNote: string | undefined): DialogueGestureId | null {
  if (!stageNote) return null;
  for (const [rule, gesture] of STAGE_NOTE_RULES) {
    if (rule.test(stageNote)) return gesture;
  }
  return null;
}

/** A gesture suggested by the words of the line itself, or null. */
export function gestureFromLine(line: string): DialogueGestureId | null {
  if (GREETING_RULE.test(line)) return 'greet';
  if (AGREE_RULE.test(line)) return 'agree';
  if (line.includes('!') && SWEAR_RULE.test(line)) return 'angry';
  return null;
}

/** Index of the line a hand-placed cue belongs to, or -1 when its anchor matches no line. */
export function cueLineIndex(cue: DialogueGestureCue, lines: readonly string[]): number {
  if (!cue.onText) return lines.length > 0 ? 0 : -1;
  const needle = cue.onText.toLocaleLowerCase('pl');
  return lines.findIndex((l) => l.toLocaleLowerCase('pl').includes(needle));
}

export interface LineStart {
  node: Pick<DialogueNode, 'id' | 'speaker' | 'gestures' | 'autoGestures'>;
  /** The stage note shown for this node (tone variants included). */
  stageNote?: string;
  /** All subtitle lines of the node, and the one that starts now. */
  lines: readonly string[];
  lineIdx: number;
  nowMs: number;
}

/**
 * Gesty liczymy z polskich zdań, a na ekranie bywa tłumaczenie z inną liczbą napisów.
 * Rozkłada zdania równo na `cueCount` napisów: każde trafia dokładnie raz, w kolejności.
 */
export function matchLinesToCues(lines: readonly string[], cueCount: number): string[] {
  if (cueCount === lines.length) return [...lines];
  const out = Array.from({ length: cueCount }, () => '');
  lines.forEach((line, i) => {
    const at = Math.floor((i * cueCount) / lines.length);
    out[at] = out[at] ? `${out[at]} ${line}` : line;
  });
  return out;
}

/** One per conversation: remembers who spoke before and when each character last moved. */
export class GestureDirector {
  /** Flager sits right in front of her: no earpiece, and his hands talk too. */
  faceToFace = false;
  private lastNodeId: string | null = null;
  private radio = false;
  private lastRadioAt = new Map<SpeakerId, number>();
  private lastContentAt = new Map<SpeakerId, number>();
  /** The character in the room Fagatka talks to (`null` = nobody so far). */
  private present: SpeakerId | null = null;
  private lastGesture = new Map<SpeakerId, DialogueGestureId>();
  /** Lines each character has said since their hands last moved. */
  private quietLines = new Map<SpeakerId, number>();
  private talkTurn = 0;
  private heardLines = 0;
  private lastReactionAt = -Infinity;

  /** True while the conversation runs over the implant link. */
  get inRadioConversation(): boolean {
    return this.radio;
  }

  lineStarted({ node, stageNote, lines, lineIdx, nowMs }: LineStart): GestureCommand[] {
    if (node.id !== this.lastNodeId) {
      this.lastNodeId = node.id;
      if (this.isRemote(node.speaker)) this.radio = true;
      else if (!NEUTRAL_SPEAKERS.has(node.speaker)) {
        this.radio = false;
        this.present = node.speaker;
      }
    }

    const out: GestureCommand[] = [];
    const busy = new Set<SpeakerId>();
    for (const cue of node.gestures ?? []) {
      if (cueLineIndex(cue, lines) !== lineIdx) continue;
      const actor = cue.actor ?? node.speaker;
      if (busy.has(actor)) continue;
      busy.add(actor);
      out.push({ actor, gesture: cue.gesture });
      this.moved(actor, cue.gesture, nowMs);
    }
    if (node.autoGestures === false) return out;

    const speaker = node.speaker;
    const line = lines[lineIdx] ?? '';

    // 2. Implant link.
    if (this.radio && (this.isRemote(speaker) || speaker === 'fagatka') && !busy.has('fagatka')) {
      const last = this.lastRadioAt.get('fagatka');
      if (last === undefined || nowMs - last >= RADIO_GESTURE_GAP_MS) {
        out.push({ actor: 'fagatka', gesture: speaker === 'fagatka' ? 'radio_talk' : 'radio_listen' });
        this.lastRadioAt.set('fagatka', nowMs);
        busy.add('fagatka');
      }
    }

    // 3. - 5. Stage note, the words of the line, talking hands (speakers with a body only).
    if (speaker === 'system') {
      if (lineIdx === 0 && (IMPLANT_RULE.test(stageNote ?? '') || IMPLANT_RULE.test(line)) && !busy.has('fagatka')) {
        this.play(out, 'fagatka', 'implant_touch', nowMs);
      }
      return out;
    }
    if (this.isRemote(speaker)) return out;
    const quiet = this.quietLines.get(speaker) ?? 1;
    this.quietLines.set(speaker, quiet + 1);
    if (!busy.has(speaker)) {
      const fromNote = lineIdx === 0 ? gestureFromStageNote(stageNote) : null;
      const cued = fromNote ?? gestureFromLine(line);
      if (cued) this.play(out, speaker, cued, nowMs);
      else if (quiet >= 1 && line) {
        const last = this.lastGesture.get(speaker) ?? null;
        // Alone with her thoughts she has nobody to explain anything to.
        const thinking = speaker === 'fagatka' && !this.present;
        const talk = thinking ? wordedGesture(line, last) : talkingGesture(line, last, this.talkTurn);
        if (talk && this.play(out, speaker, talk, nowMs)) this.talkTurn++;
      }
    }

    // The other one listens: a nod every few lines, crossed arms at a shout.
    const listener: SpeakerId | null = speaker === 'fagatka' ? this.present : 'fagatka';
    if (listener && !busy.has(listener) && !(this.radio && listener === 'fagatka')) {
      this.heardLines++;
      if (this.heardLines >= LISTENER_LINES && nowMs - this.lastReactionAt >= LISTENER_GAP_MS) {
        const shouted = out.some((c) => c.actor === speaker && c.gesture === 'angry');
        if (this.play(out, listener, shouted ? 'fold_arms' : 'nod', nowMs)) {
          this.heardLines = 0;
          this.lastReactionAt = nowMs;
        }
      }
    }
    return out;
  }

  private isRemote(speaker: SpeakerId): boolean {
    return !this.faceToFace && REMOTE_SPEAKERS.has(speaker);
  }

  private moved(actor: SpeakerId, gesture: DialogueGestureId, nowMs: number): void {
    this.lastContentAt.set(actor, nowMs);
    this.lastGesture.set(actor, gesture);
    this.quietLines.set(actor, 0);
  }

  /** Adds the gesture unless this character's hands moved a moment ago. */
  private play(out: GestureCommand[], actor: SpeakerId, gesture: DialogueGestureId, nowMs: number): boolean {
    const last = this.lastContentAt.get(actor);
    if (last !== undefined && nowMs - last < CONTENT_GESTURE_GAP_MS) return false;
    out.push({ actor, gesture });
    // A nod is only the head: the hands stay free for this character's own next line.
    if (gesture !== 'nod') this.moved(actor, gesture, nowMs);
    return true;
  }

  /** The player picked an answer: over the link she presses the earpiece, face to face she talks. */
  choiceMade(nowMs: number): GestureCommand[] {
    if (!this.radio) {
      const out: GestureCommand[] = [];
      if (this.present) {
        const talk = talkingGesture('', this.lastGesture.get('fagatka') ?? null, this.talkTurn);
        if (this.play(out, 'fagatka', talk, nowMs)) this.talkTurn++;
      }
      return out;
    }
    const last = this.lastRadioAt.get('fagatka');
    if (last !== undefined && nowMs - last < RADIO_GESTURE_GAP_MS) return [];
    this.lastRadioAt.set('fagatka', nowMs);
    return [{ actor: 'fagatka', gesture: 'radio_talk' }];
  }
}
