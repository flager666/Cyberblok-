import type { ActNumber, GameState, MapId, StoryFlags } from './types';

/**
 * In-engine cutscenes: camera shots, cinema bars, scene effects and transitions, played on top of
 * ordinary dialogue nodes (the subtitles and the voice stay with the dialogue). A registry kept
 * apart from script.ts, like the gestures. DialogueBox publishes the cue of the node on screen
 * through dialogueStage.ts; the 3D viewport frames the shots and plays the effects. A cutscene
 * lasts through consecutive nodes that have a cue and ends at the first node without one (or when
 * the conversation ends): the camera then blends back to the normal chase camera.
 *
 * Pure data and maths, no three.js, so it can be tested.
 */

export type Vec3 = readonly [number, number, number];

/**
 * What a shot is framed on.
 * - `player` (feet), `player_head` (eyes), `player_neck` (the port at the back of the head);
 * - `interactable`: the centre of an object's tile, `y` metres above the floor;
 * - `point`: a fixed point of the map (world x, y, z = tile column, height, tile row).
 */
export type CinematicAnchor =
  | 'player'
  | 'player_head'
  | 'player_neck'
  | { interactable: string; y?: number }
  | { point: Vec3 };

/**
 * One camera move. `from`/`to` are offsets from the anchor; the camera dollies from `from` to
 * `to` over `duration` seconds and then holds. For player anchors the offsets are in the player's
 * own frame by default (+z = where Fagatka faces, +x = her left-hand side, see `offsetToWorld`), for other anchors in the world frame (+z = south, away from the north wall).
 */
export interface CinematicShot {
  anchor: CinematicAnchor;
  from: Vec3;
  to?: Vec3;
  look: { anchor: CinematicAnchor; offset?: Vec3; offsetTo?: Vec3 };
  duration: number;
  ease?: CinematicEase;
  /** Vertical field of view in degrees (default 40). */
  fov?: number;
  /** Camera roll in radians (a Dutch angle). */
  roll?: number;
  /** Offsets frame; default `player` for player anchors, `world` for the rest. */
  frame?: 'player' | 'world';
  /** Seconds of blending in from the previous shot of the same cue; 0 (default) = a hard cut. */
  blend?: number;
}

export type CinematicEase = 'linear' | 'in_out' | 'out';

export type SceneFxId =
  | 'sparks'
  | 'lights_flicker'
  | 'purple_pulse'
  | 'hologram_materialize'
  | 'alarm_sweep'
  | 'monitor_flood'
  | 'red_steady'
  | 'ember_arc'
  | 'blackout';

export interface SceneFxCue {
  id: SceneFxId;
  /** Seconds after the node starts. */
  at?: number;
  /** Where it happens (sparks, monitor_flood, hologram_materialize, ember_arc's target). */
  anchor?: CinematicAnchor;
}

/** Scene effects that last until the cutscene ends (then fade), the rest play once. */
export const PERSISTENT_FX: ReadonlySet<SceneFxId> = new Set<SceneFxId>([
  'alarm_sweep',
  'red_steady',
  'blackout',
  'purple_pulse',
]);

export type CinematicOverlayId = 'rec' | 'stream_split' | 'rust_vignette';

export interface CinematicCue {
  /** The map the node plays on (anchors are checked against it). */
  mapId: MapId;
  shots: CinematicShot[];
  fx?: SceneFxCue[];
  overlay?: CinematicOverlayId;
  /** Cinema bars (default true). */
  letterbox?: boolean;
  /** Fagatka turns (yaw only) toward this anchor when the node starts. */
  face?: CinematicAnchor;
  /** Seconds of blending from wherever the camera is when the node starts (default 0.6). */
  blendIn?: number;
}

export type TransitionId = 'elevator' | 'jack_in' | 'jack_out';

export const TRANSITION_DURATION: Record<TransitionId, number> = {
  elevator: 2.8,
  jack_in: 2.4,
  jack_out: 2.4,
};

/** How long a transition covers the screen before the node's effects (map / mode switch) run. */
export const TRANSITION_COVER_DELAY = 0.45;

const router = (y = 0.95): CinematicAnchor => ({ interactable: 'basement_router', y });
const terminal = (y = 1.05): CinematicAnchor => ({ interactable: 'capsule_terminal', y });
const kondzioHolo = (y = 0): CinematicAnchor => ({ interactable: 'capsule_kondzio', y });
const streamCam = (y = 1.3): CinematicAnchor => ({ interactable: 'capsule_camera', y });
const console_ = (y = 1.1): CinematicAnchor => ({ interactable: 'server_main_console', y });
const flagerDesk = (y = 1.0): CinematicAnchor => ({ interactable: 'server_flager_desk', y });

/** Fagatka seen by the stream camera: the third window of the split screen. */
const STREAM_CAMERA_POV: CinematicShot = {
  anchor: 'player_head',
  from: [0.05, -0.02, 1.4],
  to: [0.03, -0.02, 1.3],
  look: { anchor: 'player_head', offset: [0, -0.1, 0] },
  duration: 6,
  fov: 34,
};

export const CINEMATICS: Record<string, CinematicCue> = {
  // ── Router w Piwnicy (Akt I) ─────────────────────────────────────────────────────────────────
  act1_router_anomaly: {
    mapId: 'basement',
    face: router(),
    shots: [
      {
        anchor: router(),
        from: [1.7, 0.55, 2.75],
        to: [1.05, 0.3, 2.2],
        look: { anchor: router(), offset: [0, -0.1, 0] },
        duration: 4.5,
        fov: 44,
      },
    ],
    fx: [{ id: 'monitor_flood', at: 0.3, anchor: router() }],
  },
  act1_router_flager_ignore: {
    mapId: 'basement',
    shots: [
      {
        anchor: 'player_head',
        from: [1.05, 0.05, 0.75],
        to: [0.9, 0.02, 0.6],
        look: { anchor: 'player_head', offset: [0, -0.05, 0] },
        duration: 4,
        fov: 36,
      },
    ],
  },
  act1_router_done: {
    mapId: 'basement',
    face: router(),
    shots: [
      {
        anchor: router(),
        from: [-1.5, 0.45, 2.5],
        to: [-1.3, 0.4, 2.3],
        look: { anchor: router() },
        duration: 1.4,
        fov: 44,
      },
      {
        anchor: 'player_head',
        from: [1.0, 0.05, 0.45],
        to: [1.7, 0.8, -1.6],
        look: { anchor: 'player_head', offset: [0, -0.2, 0] },
        duration: 5.5,
        fov: 42,
        ease: 'out',
      },
    ],
    fx: [
      { id: 'sparks', at: 0.15, anchor: router(1.05) },
      { id: 'lights_flicker', at: 0.1 },
    ],
  },

  // ── Przyjazd Kondzia (Akt I → II) ────────────────────────────────────────────────────────────
  act2_pubg_freeze: {
    mapId: 'capsule',
    face: terminal(),
    shots: [
      {
        anchor: terminal(),
        from: [1.05, 0.3, 1.6],
        to: [0.7, 0.12, 1.25],
        look: { anchor: terminal() },
        duration: 4,
        fov: 36,
      },
    ],
    fx: [
      { id: 'monitor_flood', at: 0.2, anchor: terminal() },
      { id: 'purple_pulse', at: 0.9 },
      { id: 'lights_flicker', at: 1.1 },
    ],
  },
  act2_fagatka_lag: {
    mapId: 'capsule',
    face: kondzioHolo(1.4),
    shots: [
      {
        anchor: kondzioHolo(),
        from: [1.3, 0.3, 1.25],
        to: [-0.55, 1.5, 1.7],
        look: { anchor: kondzioHolo(), offset: [0, 0.35, 0], offsetTo: [0, 1.45, 0] },
        duration: 5.5,
        fov: 40,
      },
    ],
    fx: [
      { id: 'hologram_materialize', at: 0, anchor: kondzioHolo() },
      { id: 'purple_pulse', at: 0 },
    ],
  },
  act2_flager_shock: {
    mapId: 'capsule',
    face: kondzioHolo(1.4),
    blendIn: 0.5,
    shots: [
      {
        anchor: 'player_head',
        from: [-0.5, 0.12, -0.95],
        to: [-0.42, 0.1, -0.8],
        look: { anchor: kondzioHolo(1.35) },
        duration: 5,
        fov: 38,
      },
    ],
  },

  // ── Start transmisji 20:00 (Akt III) ─────────────────────────────────────────────────────────
  act3_stream_intro_1: {
    mapId: 'capsule',
    face: streamCam(),
    overlay: 'rec',
    shots: [
      {
        anchor: streamCam(),
        from: [0.3, 0.1, 2.0],
        to: [0, 0, 0.95],
        look: { anchor: streamCam() },
        duration: 3.2,
        fov: 34,
        ease: 'in_out',
      },
      { ...STREAM_CAMERA_POV, blend: 0 },
    ],
  },
  act3_stream_intro_2: {
    mapId: 'capsule',
    face: streamCam(),
    overlay: 'stream_split',
    blendIn: 0,
    shots: [STREAM_CAMERA_POV],
  },
  act3_stream_intro_3: {
    mapId: 'capsule',
    face: streamCam(),
    overlay: 'stream_split',
    blendIn: 0,
    shots: [
      {
        anchor: 'player_head',
        from: [0.12, 0.04, 1.0],
        to: [0.08, 0.02, 0.8],
        look: { anchor: 'player_head', offset: [0, -0.06, 0] },
        duration: 7,
        fov: 32,
      },
    ],
  },
  act3_stream_intro_4: {
    mapId: 'capsule',
    face: streamCam(),
    overlay: 'stream_split',
    blendIn: 0,
    shots: [STREAM_CAMERA_POV],
  },
  act3_stream_intro_5: {
    mapId: 'capsule',
    face: streamCam(),
    overlay: 'rec',
    blendIn: 0,
    shots: [
      {
        anchor: 'player_head',
        from: [0, 0.04, 1.0],
        to: [0, 0.02, 0.68],
        look: { anchor: 'player_head', offset: [0, -0.05, 0] },
        duration: 9,
        fov: 32,
      },
    ],
  },
  act3_stream_intro_5_win: {
    mapId: 'capsule',
    face: streamCam(),
    overlay: 'stream_split',
    blendIn: 0,
    shots: [STREAM_CAMERA_POV],
  },

  // ── Zjazd windą na -2 (Akt III → IV) ─────────────────────────────────────────────────────────
  act3_descent_go: {
    mapId: 'capsule',
    face: { interactable: 'capsule_door', y: 1.2 },
    shots: [
      {
        anchor: 'player_head',
        from: [0.62, 0.05, 0.55],
        to: [0.55, 0.0, 0.5],
        look: { anchor: 'player_head', offset: [0, -0.05, 0] },
        duration: 4,
        fov: 38,
      },
    ],
  },
  act3_descent_arrive: {
    mapId: 'server_room',
    blendIn: 0,
    shots: [
      {
        anchor: { point: [8.3, 1.65, 8.5] },
        from: [0, 0, 0],
        to: [-0.25, 0.35, -2.3],
        look: { anchor: { point: [6.0, 1.0, 1.5] }, offset: [0, 0, 0], offsetTo: [0.8, 0.1, 0] },
        duration: 7,
        fov: 44,
        ease: 'out',
      },
    ],
  },

  // ── Alarm WITEK-OMEGA (Akt IV) ───────────────────────────────────────────────────────────────
  act4_crisis_1: {
    mapId: 'server_room',
    face: console_(),
    shots: [
      {
        anchor: console_(),
        from: [-1.35, 0.4, 1.9],
        to: [-0.85, 0.2, 1.4],
        look: { anchor: console_() },
        duration: 4.5,
        fov: 36,
      },
    ],
    fx: [
      { id: 'monitor_flood', at: 0, anchor: console_() },
      { id: 'alarm_sweep', at: 0.4 },
      { id: 'sparks', at: 1.2, anchor: console_(1.25) },
    ],
  },
  act4_crisis_2: {
    mapId: 'server_room',
    blendIn: 0,
    shots: [
      {
        anchor: { point: [7, 0, 5] },
        from: [-4.6, 3.4, 3.6],
        to: [4.2, 3.4, 3.6],
        look: { anchor: { point: [7, 0.8, 3.2] } },
        duration: 9,
        fov: 50,
        ease: 'linear',
      },
    ],
  },
  act4_crisis_3: {
    mapId: 'server_room',
    blendIn: 0,
    shots: [
      {
        anchor: 'player_head',
        from: [1.1, 0.08, 0.45],
        to: [0.95, 0.05, 0.4],
        look: { anchor: 'player_head', offset: [0, -0.05, 0] },
        duration: 5,
        fov: 36,
        roll: 0.06,
      },
    ],
  },
  act4_crisis_4: {
    mapId: 'server_room',
    blendIn: 0,
    shots: [
      {
        anchor: flagerDesk(1.2),
        from: [-1.75, 0.55, 1.25],
        to: [-1.35, 0.35, 0.95],
        look: { anchor: flagerDesk(1.15) },
        duration: 6,
        fov: 38,
      },
    ],
    fx: [{ id: 'lights_flicker', at: 0.8 }],
  },

  // ── Wpięcie kabla w potylicę (Akt IV) ────────────────────────────────────────────────────────
  act4_jack_in_1: {
    mapId: 'server_room',
    shots: [
      {
        anchor: 'player_head',
        from: [1.0, 0.05, 0.3],
        to: [0.82, 0.04, 0.25],
        look: { anchor: 'player_head', offset: [0, -0.04, 0] },
        duration: 6,
        fov: 34,
      },
    ],
  },
  act4_jack_in_trace_win: {
    mapId: 'server_room',
    blendIn: 0,
    shots: [
      {
        anchor: console_(),
        from: [0.45, 0.2, 1.7],
        to: [0.1, 0.1, 1.3],
        look: { anchor: console_() },
        duration: 5,
        fov: 36,
      },
    ],
    fx: [{ id: 'monitor_flood', at: 0.2, anchor: console_() }],
  },
  act4_jack_in_2: {
    mapId: 'server_room',
    face: flagerDesk(1.2),
    blendIn: 0,
    shots: [
      {
        anchor: 'player_head',
        from: [-0.62, 0.25, -1.25],
        to: [-0.55, 0.22, -1.1],
        look: { anchor: flagerDesk(1.15) },
        duration: 5,
        fov: 42,
      },
    ],
  },
  act4_jack_in_3: {
    mapId: 'server_room',
    blendIn: 0,
    shots: [
      {
        anchor: 'player_neck',
        from: [0.28, 0.1, -0.72],
        to: [0.08, 0.04, -0.4],
        look: { anchor: 'player_neck' },
        duration: 5,
        fov: 34,
      },
    ],
  },

  // ── Powrót z sieci (Akt V) ───────────────────────────────────────────────────────────────────
  act5_cisza_1: {
    mapId: 'server_room',
    overlay: 'rust_vignette',
    blendIn: 0,
    shots: [
      {
        anchor: 'player_neck',
        from: [-0.3, -0.02, -0.62],
        to: [-0.14, -0.04, -0.42],
        look: { anchor: 'player_neck', offset: [0, -0.02, 0] },
        duration: 6,
        fov: 34,
        roll: -0.05,
      },
    ],
    fx: [
      { id: 'red_steady', at: 0 },
      { id: 'sparks', at: 0.35, anchor: 'player_neck' },
    ],
  },
  act5_cisza_2: {
    mapId: 'server_room',
    blendIn: 0,
    shots: [
      {
        anchor: 'player',
        frame: 'world',
        from: [-2.6, 2.3, 4.2],
        to: [-2.1, 1.95, 3.5],
        look: { anchor: 'player_head', offset: [0, -0.3, 0] },
        duration: 7,
        fov: 46,
      },
    ],
    fx: [{ id: 'red_steady', at: 0 }],
  },

  // ── Ostatni szlug w mroku (Akt V) ────────────────────────────────────────────────────────────
  act5_cisza_7: {
    mapId: 'server_room',
    face: flagerDesk(1.1),
    shots: [
      {
        anchor: flagerDesk(0.45),
        from: [-1.9, 0.0, 3.3],
        to: [-1.45, 0.05, 2.65],
        look: { anchor: flagerDesk(0.45), offset: [0.2, 0.55, 0] },
        duration: 8,
        fov: 44,
      },
    ],
    fx: [
      // Lands by Flager's head, on the side the camera sees (he sits with his back to it).
      { id: 'ember_arc', at: 0.7, anchor: { point: [9.1, 1.3, 2.15] } },
      { id: 'blackout', at: 1.6 },
    ],
  },
  act5_cisza_8: {
    mapId: 'server_room',
    blendIn: 0.4,
    shots: [
      {
        anchor: flagerDesk(0.45),
        from: [-1.3, 0.35, 2.4],
        to: [-0.8, 0.4, 1.7],
        look: { anchor: flagerDesk(0.45), offset: [0.25, 0.75, 0] },
        duration: 10,
        fov: 40,
      },
    ],
    fx: [{ id: 'blackout', at: 0 }],
  },
};

/** Transitions start when the player advances past the node and cover its map / mode switch. */
export const TRANSITIONS: Record<string, TransitionId> = {
  act3_descent_go: 'elevator',
  act4_jack_in_3: 'jack_in',
  act5_freeze_3: 'jack_out',
};

/** The eight cutscenes, for the DEV preview (`?cinematic=<nodeId>`) and for the docs. */
export interface CinematicPreview {
  label: string;
  /** The node the preview opens on. */
  nodeId: string;
  act: ActNumber;
  mapId: MapId;
  mode?: GameState['mode'];
  x: number;
  y: number;
  flags?: Partial<StoryFlags>;
}

const ACT3_FLAGS: Partial<StoryFlags> = {
  nuggetsyDebuff: false,
  tookJacket: true,
  routerFixed: true,
  kondzioArrived: true,
  act2Complete: true,
};
const ACT4_FLAGS: Partial<StoryFlags> = { ...ACT3_FLAGS, streamDone: true, streamResult: 'triumph' };

export const CINEMATIC_PREVIEWS: readonly CinematicPreview[] = [
  {
    label: 'Router w Piwnicy',
    nodeId: 'act1_router_anomaly',
    act: 1,
    mapId: 'basement',
    x: 5.5,
    y: 2.6,
    flags: { nuggetsyDebuff: false, tookJacket: true },
  },
  {
    label: 'Przyjazd Kondzia',
    nodeId: 'act2_pubg_freeze',
    act: 1,
    mapId: 'capsule',
    x: 2.6,
    y: 2.55,
    flags: { nuggetsyDebuff: false, tookJacket: true, routerFixed: true },
  },
  {
    label: 'Start transmisji 20:00',
    nodeId: 'act3_stream_intro_1',
    act: 3,
    mapId: 'capsule',
    x: 3.5,
    y: 2.7,
    flags: ACT3_FLAGS,
  },
  {
    label: 'Zjazd windą na -2',
    nodeId: 'act3_descent_go',
    act: 3,
    mapId: 'capsule',
    x: 4.5,
    y: 5.1,
    flags: { ...ACT4_FLAGS, kondzioDebriefed: true },
  },
  {
    label: 'Alarm WITEK-OMEGA',
    nodeId: 'act4_crisis_1',
    act: 4,
    mapId: 'server_room',
    x: 5.5,
    y: 2.6,
    flags: ACT4_FLAGS,
  },
  {
    label: 'Wpięcie kabla w potylicę',
    nodeId: 'act4_jack_in_1',
    act: 4,
    mapId: 'server_room',
    x: 9.5,
    y: 2.6,
    flags: { ...ACT4_FLAGS, thermalCrisisActive: true, flagerVisorOff: true },
  },
  {
    label: 'Powrót z sieci',
    nodeId: 'act5_freeze_3',
    act: 4,
    mapId: 'server_room',
    mode: 'cyberspace',
    x: 8.5,
    y: 2.5,
    flags: { ...ACT4_FLAGS, thermalCrisisActive: true, flagerVisorOff: true },
  },
  {
    label: 'Ostatni szlug w mroku',
    nodeId: 'act5_cisza_7',
    act: 5,
    mapId: 'server_room',
    x: 8.6,
    y: 2.6,
    flags: {
      ...ACT4_FLAGS,
      thermalCrisisActive: true,
      flagerVisorOff: true,
      bossDefeated: true,
    },
  },
];

// ── Sampling ───────────────────────────────────────────────────────────────────────────────────

/** A shot frozen at one moment, before its anchors are resolved to world positions. */
export interface ShotFrame {
  anchor: CinematicAnchor;
  offset: Vec3;
  frame: 'player' | 'world';
  look: CinematicAnchor;
  lookOffset: Vec3;
  fov: number;
  roll: number;
}

export interface ShotSample {
  index: number;
  /** Eased progress of the current shot, 0..1. */
  progress: number;
  frame: ShotFrame;
  /** The previous shot's last frame and how much of it to mix in (1 = all previous). */
  previous?: ShotFrame;
  previousWeight: number;
}

export const DEFAULT_CINEMATIC_FOV = 40;

export function cueDuration(cue: CinematicCue): number {
  return cue.shots.reduce((sum, s) => sum + Math.max(0, s.duration), 0);
}

function ease(kind: CinematicEase | undefined, p: number): number {
  const t = Math.min(1, Math.max(0, p));
  switch (kind ?? 'in_out') {
    case 'linear':
      return t;
    case 'out':
      return 1 - (1 - t) * (1 - t) * (1 - t);
    default:
      return t * t * (3 - 2 * t);
  }
}

const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export function isPlayerAnchor(anchor: CinematicAnchor): anchor is 'player' | 'player_head' | 'player_neck' {
  return typeof anchor === 'string';
}

export function shotFrameAt(shot: CinematicShot, progress: number): ShotFrame {
  const p = ease(shot.ease, progress);
  const zero: Vec3 = [0, 0, 0];
  const lookFrom = shot.look.offset ?? zero;
  return {
    anchor: shot.anchor,
    offset: lerp3(shot.from, shot.to ?? shot.from, p),
    frame: shot.frame ?? (isPlayerAnchor(shot.anchor) ? 'player' : 'world'),
    look: shot.look.anchor,
    lookOffset: lerp3(lookFrom, shot.look.offsetTo ?? lookFrom, p),
    fov: shot.fov ?? DEFAULT_CINEMATIC_FOV,
    roll: shot.roll ?? 0,
  };
}

/**
 * Which shot plays `t` seconds into the cue, and its frame. Times outside the cue are clamped:
 * before the start = the first frame, after the end = the last shot holds its final frame.
 */
export function sampleShotSequence(cue: CinematicCue, t: number): ShotSample | null {
  if (cue.shots.length === 0) return null;
  const time = Number.isFinite(t) ? Math.max(0, t) : 0;
  let start = 0;
  for (let i = 0; i < cue.shots.length; i++) {
    const shot = cue.shots[i];
    const dur = Math.max(0, shot.duration);
    const isLast = i === cue.shots.length - 1;
    if (time < start + dur || isLast) {
      const local = time - start;
      const progress = dur > 0 ? Math.min(1, local / dur) : 1;
      const sample: ShotSample = {
        index: i,
        progress: ease(shot.ease, progress),
        frame: shotFrameAt(shot, progress),
        previousWeight: 0,
      };
      const blend = shot.blend ?? 0;
      if (i > 0 && blend > 0 && local < blend) {
        sample.previous = shotFrameAt(cue.shots[i - 1], 1);
        sample.previousWeight = 1 - ease('in_out', local / blend);
      }
      return sample;
    }
    start += dur;
  }
  return null;
}

/** The fx of a cue that start in the time window (prev, now], in order. */
export function fxDueBetween(cue: CinematicCue, prevT: number, nowT: number): SceneFxCue[] {
  if (!cue.fx) return [];
  return cue.fx.filter((fx) => {
    const at = fx.at ?? 0;
    return (prevT < 0 ? at >= 0 : at > prevT) && at <= nowT;
  });
}

/**
 * Turns an offset into world axes. In the player frame +z points where Fagatka faces
 * (yaw = atan2(dx, dz), the convention of the movement code).
 */
export function offsetToWorld(offset: Vec3, frame: 'player' | 'world', playerYaw: number): Vec3 {
  if (frame === 'world') return offset;
  const s = Math.sin(playerYaw);
  const c = Math.cos(playerYaw);
  // Local forward (0,0,1) -> (sin, 0, cos); local right (1,0,0) -> (cos, 0, -sin).
  return [offset[0] * c + offset[2] * s, offset[1], -offset[0] * s + offset[2] * c];
}

export function getCinematicPreview(nodeId: string): CinematicPreview | undefined {
  return CINEMATIC_PREVIEWS.find((p) => p.nodeId === nodeId);
}
