import type { SpeakerId } from '../assets/portraits';
import { offsetToWorld, type CinematicCue, type CinematicShot, type Vec3 } from './cinematics';
import type { MapId, TileMapDef } from './types';

/**
 * Camera work of ordinary conversations (the nodes without a hand-made cue in cinematics.ts).
 *
 * DialogueBox says which line starts (through dialogueStage.ts), the 3D viewport knows where
 * everybody stands; `ConversationShotDirector` decides when to cut and to which shot, and
 * `planConversationShot` turns that into a world-space cue that fits the room. The grammar is the
 * classic one: a two-shot to open, over-the-shoulder shots of whoever speaks, a close-up on strong
 * lines, the camera always on one side of the line between the two heads, a slow move inside each
 * shot and never two cuts closer than `MIN_SHOT_MS`.
 *
 * Pure data and maths, no three.js and no randomness, so it can be tested.
 */

export type ShotId =
  /** Both of them from the side. */
  | 'two_shot'
  /** Over Fagatka's shoulder, at the partner (or the object she looks at). */
  | 'over_player'
  /** The partner from beside Fagatka: another angle, and it fits where nothing does behind her. */
  | 'beside_player'
  /** Over the partner's shoulder, at Fagatka. */
  | 'over_partner'
  | 'close_partner'
  | 'close_player'
  /** Fagatka alone (the implant link, thoughts), three-quarters from the front. */
  | 'solo_front'
  /** Fagatka alone from her side, the hand on the earpiece in frame. */
  | 'solo_side'
  | 'solo_wide'
  /** The object from beside Fagatka. */
  | 'object_close';

/** Who or what the camera has in front of Fagatka. */
export type PartnerKind =
  /** A character with a face worth a close-up. */
  | 'person'
  /** A character built of simple shapes, or turned away: no close-ups, no reverse of the face. */
  | 'figure'
  | 'object';

export interface ConversationPartner {
  kind: PartnerKind;
  /** Eye point of a character, or the point to look at on an object. */
  head: Vec3;
  /** Half of the object's footprint in metres (0.25 for a person). */
  radius: number;
}

export interface ConversationGeometry {
  mapId: MapId;
  /** Fagatka's eye point. */
  player: Vec3;
  /** The way she faces; used when there is no partner. */
  playerYaw: number;
  partner: ConversationPartner | null;
}

/** What the director needs to know about the line that starts. */
export interface ConversationLine {
  nodeId: string;
  lineIdx: number;
  speaker: SpeakerId;
  /** A shout, tears, a hand-placed gesture: worth a close-up. */
  strong?: boolean;
}

/** Shortest time between two cuts. */
export const MIN_SHOT_MS = 3500;
/** A speaker who goes on talking gets a new shot after this long (at a line start). */
export const LONG_SHOT_MS = 8000;
/** Seconds the slow move inside a shot takes; then it holds. */
export const SHOT_MOVE_SEC = 9;
/** Seconds of gliding from the chase camera into the first shot. */
export const FIRST_BLEND_SEC = 0.9;

export type ShotSubject = 'player' | 'partner' | 'both';

export function shotSubject(id: ShotId): ShotSubject {
  if (id === 'two_shot') return 'both';
  return id === 'over_player' || id === 'beside_player' || id === 'close_partner' || id === 'object_close' ? 'partner' : 'player';
}

/** The shots worth trying for a line, best first. */
export function shotsForLine(line: ConversationLine, partner: PartnerKind | null, remote: boolean): ShotId[] {
  const solo: ShotId[] = ['solo_front', 'solo_side', 'solo_wide'];
  if (remote || partner === null) return line.strong ? ['close_player', ...solo] : solo;
  if (partner === 'object') {
    // Narration describes the object; Fagatka's own lines are her thoughts about it.
    return line.speaker === 'fagatka' ? ['solo_side', 'solo_front', 'over_player'] : ['over_player', 'beside_player', 'object_close'];
  }
  if (line.speaker === 'system') return ['two_shot', 'over_player', 'beside_player'];
  if (line.speaker === 'fagatka') {
    return line.strong ? ['close_player', 'over_partner', 'solo_side'] : ['over_partner', 'close_player', 'solo_side'];
  }
  if (partner === 'figure') return ['over_player', 'beside_player', 'two_shot'];
  return line.strong ? ['close_partner', 'beside_player', 'over_player'] : ['over_player', 'beside_player', 'close_partner'];
}

export interface ShotRequest {
  /** Candidates, best first. */
  shots: ShotId[];
  /** The first shot of the conversation glides in from the chase camera. */
  first: boolean;
}

/**
 * Decides when the camera cuts. The viewport feeds it lines (`lineStarted`), the moment the
 * answers appear (`choicesShown`) and every frame (`tick`, for a cut that had to wait for
 * `MIN_SHOT_MS`), films what it asks for and reports the shot it used with `cutTo`.
 */
export class ConversationShotDirector {
  private current: ShotId | null = null;
  private cutAt = -Infinity;
  private waiting: ShotId[] | null = null;
  private opened = false;
  private choosing = false;

  get shot(): ShotId | null {
    return this.current;
  }

  lineStarted(line: ConversationLine, partner: PartnerKind | null, remote: boolean, nowMs: number): ShotRequest | null {
    this.waiting = null;
    this.choosing = false;
    let shots = shotsForLine(line, partner, remote);
    if (!this.opened) {
      this.opened = true;
      // Set the scene first: both of them, whoever speaks.
      if ((partner === 'person' || partner === 'figure') && !remote) shots = ['two_shot', ...shots];
      // Whatever she examines is shown before her thoughts about it.
      if (partner === 'object' && !remote) shots = [...new Set<ShotId>(['over_player', 'beside_player', 'object_close', ...shots])];
      return { shots, first: true };
    }
    if (this.current === null) return { shots, first: false };
    const age = nowMs - this.cutAt;
    const wanted = shotSubject(shots[0]);
    const onSubject = shotSubject(this.current) === wanted;
    if (onSubject && !(line.strong && shots[0] !== this.current)) {
      if (age < LONG_SHOT_MS) return null;
      // Still the same face: another angle, so a long speech does not hang on one picture.
      const at = shots.indexOf(this.current);
      shots = [...shots.slice(at + 1), ...shots.slice(0, Math.max(0, at)), this.current];
    }
    return this.request(shots, age);
  }

  /** The answers are on screen: one calm picture of Fagatka until the player picks. */
  choicesShown(partner: PartnerKind | null, remote: boolean, nowMs: number): ShotRequest | null {
    if (this.choosing || !this.opened) return null;
    this.choosing = true;
    this.waiting = null;
    if (this.current !== null && shotSubject(this.current) !== 'partner') return null;
    const shots: ShotId[] =
      remote || partner === null || partner === 'object'
        ? ['solo_front', 'solo_side', 'solo_wide']
        : ['over_partner', 'solo_side', 'two_shot'];
    return this.request(shots, nowMs - this.cutAt);
  }

  tick(nowMs: number): ShotRequest | null {
    if (!this.waiting || nowMs - this.cutAt < MIN_SHOT_MS) return null;
    const shots = this.waiting;
    this.waiting = null;
    return { shots, first: false };
  }

  /** What the camera shows now; `null` when nothing fitted (the chase camera stays). */
  cutTo(shot: ShotId | null, nowMs: number): void {
    this.current = shot;
    this.cutAt = nowMs;
  }

  /** A hand-made cutscene took the camera: the next line starts from a clean slate. */
  interrupted(): void {
    this.current = null;
    this.waiting = null;
    this.opened = true;
    this.cutAt = -Infinity;
  }

  reset(): void {
    this.interrupted();
    this.opened = false;
    this.choosing = false;
  }

  private request(shots: ShotId[], age: number): ShotRequest | null {
    if (age >= MIN_SHOT_MS) return { shots, first: false };
    this.waiting = shots;
    return null;
  }
}

// ── Geometry ───────────────────────────────────────────────────────────────────────────────────

const PLAYER_RADIUS = 0.25;

interface ShotLayout {
  /** Camera at the start and the end of the move, look point; pair frame (+z = to the partner). */
  from: Vec3;
  to: Vec3;
  look: Vec3;
  fov: number;
}

/** Yaw of the line from Fagatka to the partner, or the way she faces when she is alone. */
export function pairYaw(g: ConversationGeometry): number {
  if (!g.partner) return g.playerYaw;
  const dx = g.partner.head[0] - g.player[0];
  const dz = g.partner.head[2] - g.player[2];
  return Math.hypot(dx, dz) < 0.05 ? g.playerYaw : Math.atan2(dx, dz);
}

/**
 * Camera positions in the pair frame, relative to Fagatka's eyes: +z runs to the partner, `side`
 * (+1 = her left) says on which side of that line the camera stays. The look point sits a little
 * under the eyes, which lifts the face over the subtitles.
 */
function layout(id: ShotId, side: 1 | -1, dist: number, dy: number, radius: number): ShotLayout {
  const at = (x: number, y: number, z: number): Vec3 => [side * x, y, z];
  switch (id) {
    case 'two_shot': {
      const back = Math.max(1.75, dist * 0.95 + 0.85);
      const y = dy * 0.5;
      return {
        from: at(back + 0.12, y + 0.08, dist * 0.5 - 0.35),
        to: at(back - 0.08, y + 0.04, dist * 0.5 - 0.2),
        look: at(0, y - 0.2, dist * 0.5),
        fov: 40,
      };
    }
    case 'over_player':
      return {
        from: at(0.62, 0.14, -0.66),
        to: at(0.57, 0.1, -0.52),
        look: at(-0.14, dy - 0.09, dist),
        fov: 34,
      };
    case 'beside_player':
      return {
        from: at(0.95, dy * 0.4 + 0.12, -0.14),
        to: at(0.84, dy * 0.4 + 0.09, 0.02),
        look: at(0, dy - 0.12, dist),
        fov: 36,
      };
    case 'over_partner':
      return {
        from: at(0.62, dy + 0.14, dist + 0.66),
        to: at(0.57, dy + 0.1, dist + 0.52),
        look: at(-0.14, -0.09, 0),
        fov: 34,
      };
    case 'close_partner':
      return {
        from: at(0.5, dy + 0.02, dist - 1.0),
        to: at(0.44, dy + 0.0, dist - 0.82),
        look: at(0, dy - 0.06, dist),
        fov: 30,
      };
    case 'close_player':
      return {
        from: at(0.5, 0.02, 1.0),
        to: at(0.44, 0, 0.82),
        look: at(0, -0.06, 0),
        fov: 30,
      };
    case 'solo_front':
      return {
        from: at(0.62, 0.04, 1.2),
        to: at(0.5, 0.02, 1.02),
        // Room in front of her face, which also keeps it clear of the thoughts panel at the top.
        look: at(-0.18, -0.1, 0.09),
        fov: 34,
      };
    case 'solo_side':
      return {
        from: at(1.22, 0.02, 0.42),
        to: at(1.08, 0.0, 0.52),
        look: at(0, -0.1, 0.4),
        fov: 34,
      };
    case 'solo_wide':
      return {
        from: at(1.0, 0.16, 1.85),
        to: at(1.0, 0.12, 1.65),
        look: at(0, -0.22, 0),
        fov: 38,
      };
    case 'object_close': {
      const back = radius + 1.0;
      return {
        from: at(0.75, dy + 0.4, dist - back - 0.1),
        to: at(0.6, dy + 0.3, dist - back + 0.12),
        look: at(0, dy - 0.05, dist),
        fov: 38,
      };
    }
  }
}

export interface PlannedShot {
  id: ShotId;
  side: 1 | -1;
  cue: CinematicCue;
}

/** One shot in world space, without checking that it fits. */
export function buildConversationShot(
  id: ShotId,
  side: 1 | -1,
  g: ConversationGeometry,
  opts: { still?: boolean; blendIn?: number } = {}
): PlannedShot {
  const yaw = pairYaw(g);
  const p = g.partner;
  const dist = p ? Math.hypot(p.head[0] - g.player[0], p.head[2] - g.player[2]) : 0;
  const dy = p ? p.head[1] - g.player[1] : 0;
  const l = layout(id, side, dist, dy, p?.radius ?? PLAYER_RADIUS);
  const world = (local: Vec3): Vec3 => {
    const o = offsetToWorld(local, 'player', yaw);
    return [g.player[0] + o[0], Math.max(0.35, g.player[1] + o[1]), g.player[2] + o[2]];
  };
  const shot: CinematicShot = {
    anchor: { point: [0, 0, 0] },
    from: world(opts.still ? l.to : l.from),
    to: world(l.to),
    look: { anchor: { point: world(l.look) } },
    duration: SHOT_MOVE_SEC,
    fov: l.fov,
  };
  return { id, side, cue: { mapId: g.mapId, shots: [shot], letterbox: false, blendIn: opts.blendIn ?? 0 } };
}

/** Room the camera keeps from a wall. */
export const WALL_MARGIN = 0.28;

/**
 * No wall tile at the camera (with a margin) or between it and the target. The last `short` metres
 * are not checked: an object hung on a wall stands in the wall's own tile.
 */
export function clearOfWalls(
  map: Pick<TileMapDef, 'cols' | 'rows' | 'grid'>,
  [cx, , cz]: Vec3,
  target: Vec3,
  short = 0.3
): boolean {
  const wallAt = (x: number, z: number) => {
    const tx = Math.floor(x);
    const tz = Math.floor(z);
    return tx < 0 || tz < 0 || tx >= map.cols || tz >= map.rows || map.grid[tz][tx] === 1;
  };
  const m = WALL_MARGIN;
  if (wallAt(cx, cz) || wallAt(cx + m, cz) || wallAt(cx - m, cz) || wallAt(cx, cz + m) || wallAt(cx, cz - m)) return false;
  const dx = target[0] - cx;
  const dz = target[2] - cz;
  const flat = Math.hypot(dx, dz);
  for (let d = 0.2; d < flat - short; d += 0.2) if (wallAt(cx + (dx * d) / flat, cz + (dz * d) / flat)) return false;
  return true;
}

/** True when the camera may stand at `camera` and see `target`. */
export type ShotCheck = (camera: Vec3, target: Vec3) => boolean;

/** The camera has room and a clear view of everyone the shot is about, all through its move. */
function fits(planned: PlannedShot, g: ConversationGeometry, isClear: ShotCheck): boolean {
  const { from, to } = planned.cue.shots[0];
  const subject = shotSubject(planned.id);
  const faces = [
    ...(subject !== 'partner' ? [g.player] : []),
    ...(subject !== 'player' && g.partner ? [g.partner.head] : []),
  ];
  return faces.every((face) => isClear(from, face) && isClear(to ?? from, face));
}

/**
 * The first candidate that fits the room: the kept side first, then (a last resort for this shot,
 * better than filming through a wall) the other one. The start and the end of the move are both
 * checked. `null` when nothing fits: the chase camera is always a valid picture.
 */
export function planConversationShot(
  candidates: readonly ShotId[],
  side: 1 | -1,
  g: ConversationGeometry,
  isClear: ShotCheck,
  opts: { still?: boolean; blendIn?: number } = {}
): PlannedShot | null {
  for (const s of [side, -side as 1 | -1]) {
    for (const id of candidates) {
      if (!g.partner && shotSubject(id) !== 'player') continue;
      const planned = buildConversationShot(id, s, g, opts);
      if (fits(planned, g, isClear)) return planned;
    }
  }
  return null;
}

/**
 * The side of the line to film a conversation from: the one where more of its shots fit, the
 * left-hand one (Fagatka's earpiece) when both are as good.
 */
export function pickSide(g: ConversationGeometry, isClear: ShotCheck): 1 | -1 {
  // Alone, or on the link: always the side of the earpiece her hand goes to.
  if (g.partner === null) return 1;
  const ids: ShotId[] =
    g.partner.kind === 'object'
      ? ['over_player', 'solo_side', 'object_close']
      : ['two_shot', 'over_player', 'beside_player', 'over_partner', 'close_partner', 'close_player'];
  const score = (side: 1 | -1) =>
    ids.reduce((n, id) => n + (fits(buildConversationShot(id, side, g), g, isClear) ? 1 : 0), 0);
  return score(-1) > score(1) ? -1 : 1;
}

/**
 * Vertical field of view for a shot framed with `fov` on a landscape screen: on a phone held
 * upright it opens up so the picture keeps nearly the width it was planned for.
 */
export function widenForNarrowScreen(fov: number, aspect: number): number {
  const half = Math.tan((fov * Math.PI) / 360);
  const needed = (half * 0.95) / Math.max(0.2, aspect);
  if (needed <= half) return fov;
  return Math.min(66, (Math.atan(needed) * 360) / Math.PI);
}
