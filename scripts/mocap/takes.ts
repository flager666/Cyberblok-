import type { ActorKind } from './actors';
import type { Style } from './retarget';

/**
 * What the game may pick a take for. `tired` is only used while she is worn out, `cut` (leaning far
 * into a sharp turn at a run) only for an about-turn: in a common bend it looks like skating.
 * `act` is never picked: the game asks for it by name (see useActions.ts).
 */
export type TakeTag = 'walk' | 'jog' | 'run' | 'cut' | 'turn' | 'tired' | 'sleepy' | 'bold' | 'act';

export interface TakeSource {
  /** Name of the clip in the pack. */
  name: string;
  tag: TakeTag;
  actor: ActorKind;
  /** Recording without the extension: `104_02` is subject 104, take 2. */
  file: string;
  /** Part of the recording used, seconds. */
  from?: number;
  to?: number;
  /** How much faster than recorded it goes into the pack. */
  pace?: number;
  /** Shorter than what the game needs of it: its best stride goes round and round. */
  loop?: boolean;
  style?: Partial<Style>;
}

/** At a walk her arms swing beside her, clear of the jacket, and do not cross in front of her. */
const HANG = { upper: 24, fore: 12, drift: { upper: 0.3, fore: 0.2 } };
/** The regular walk leans a hint forward and looks ahead, not at the floor of the studio. */
const WALK: Partial<Style> = { chestLean: 5, headLean: 0, hang: HANG };
/** He strolls where Fagatka walks: with this her usual pace is his. */
const STROLL = 1.2;
/** Fagatka sets off and stops at once when the player says so. */
const HURRY = 1.7;
/** This subject was recorded at 60 frames a second, not at the 120 his files say; and a bit faster. */
const FIGURE_EIGHT = 0.5 * 1.25;
const BRISK: Partial<Style> = { chestLean: 7, headLean: 0, hang: HANG };
/** Sure of herself: the chest up, the chin with it, the head calm; his arms hang, hers swing. */
const BOLD: Partial<Style> = { chestLean: 1, headLean: -3, swing: 1.6, headStill: 0.5 };
const JOG: Partial<Style> = { chestLean: 17, headLean: 2 };
const RUN: Partial<Style> = { chestLean: 18, headLean: 2 };
/** He runs faster than she does: with these her full run is his. */
const EASY = 0.92;
const EASIER = 0.85;

/**
 * Fagatka's movement: almost all of it one actor (CMU subject 104), so that any frame may follow
 * any other without her turning into somebody else. The sharp turns at a run are from three others.
 */
export const TAKES: TakeSource[] = [
  { name: 'walk', tag: 'walk', actor: 'cmu', file: '104_02', to: 6.6, pace: STROLL, style: WALK },
  { name: 'walk_casual', tag: 'walk', actor: 'cmu', file: '104_19', from: 0.5, to: 6.8, pace: STROLL, style: WALK },
  { name: 'walk_eight', tag: 'walk', actor: 'cmu', file: '104_22', from: 1.5, to: 14.2, pace: STROLL, style: WALK },
  { name: 'walk_corners', tag: 'walk', actor: 'cmu', file: '104_27', from: 1, to: 20, pace: STROLL, style: WALK },
  { name: 'walk_start', tag: 'walk', actor: 'cmu', file: '104_02', to: 1.9, pace: HURRY, style: WALK },
  { name: 'walk_start_2', tag: 'walk', actor: 'cmu', file: '104_19', from: 0.8, to: 2.8, pace: HURRY, style: WALK },
  { name: 'walk_start_3', tag: 'walk', actor: 'cmu', file: '104_22', from: 1.6, to: 3.6, pace: HURRY, style: WALK },
  { name: 'walk_stop', tag: 'walk', actor: 'cmu', file: '104_02', from: 4, to: 7, pace: HURRY, style: WALK },
  { name: 'walk_stop_2', tag: 'walk', actor: 'cmu', file: '104_19', from: 4.6, to: 7.2, pace: HURRY, style: WALK },
  { name: 'walk_brisk_eight', tag: 'walk', actor: 'cmu', file: '104_33', from: 2.6, to: 11.4, pace: 0.9, style: BRISK },
  { name: 'walk_brisk_corners', tag: 'walk', actor: 'cmu', file: '104_32', from: 1.2, to: 13, pace: 0.9, style: BRISK },
  { name: 'jog', tag: 'jog', actor: 'cmu', loop: true, file: '104_04', style: JOG },
  { name: 'jog_2', tag: 'jog', actor: 'cmu', loop: true, file: '104_06', from: 1.4, pace: 1.1, style: { ...JOG, chestLean: 20 } },
  { name: 'jog_start', tag: 'jog', actor: 'cmu', file: '104_06', style: { chestLean: 11, headLean: 0 } },
  { name: 'jog_start_2', tag: 'jog', actor: 'cmu', file: '104_08', from: 0.3, style: { chestLean: 11, headLean: 0 } },
  { name: 'jog_stop', tag: 'jog', actor: 'cmu', file: '104_09', style: { chestLean: 4, headLean: -3 } },
  { name: 'jog_stop_2', tag: 'jog', actor: 'cmu', file: '104_10', style: { chestLean: 4, headLean: -3 } },
  { name: 'run', tag: 'run', actor: 'cmu', loop: true, file: '104_37', pace: EASY, style: RUN },
  { name: 'run_2', tag: 'run', actor: 'cmu', loop: true, file: '104_48', pace: EASIER, style: RUN },
  { name: 'run_start', tag: 'run', actor: 'cmu', file: '104_53', from: 0.3, style: { chestLean: 19, headLean: 6 } },
  { name: 'run_start_2', tag: 'run', actor: 'cmu', file: '104_54', style: { chestLean: 23, headLean: 8 } },
  { name: 'run_start_3', tag: 'run', actor: 'cmu', file: '104_55', from: 1.2, to: 3.4, style: { chestLean: 21, headLean: 7 } },
  { name: 'run_stop', tag: 'run', actor: 'cmu', file: '104_56', to: 2.8, style: { chestLean: 4, headLean: -1 } },
  { name: 'run_stop_2', tag: 'run', actor: 'cmu', file: '104_57', to: 2.8, style: { chestLean: 5, headLean: -2 } },
  { name: 'run_eight', tag: 'cut', actor: 'cmu', file: '143_04', from: 1.3, to: 8.2, pace: FIGURE_EIGHT, style: { chestLean: 14, headLean: 1 } },
  { name: 'run_corner', tag: 'cut', actor: 'cmu', file: '16_51', style: RUN },
  { name: 'run_corner_2', tag: 'cut', actor: 'cmu', file: '16_53', style: { chestLean: 16, headLean: 3 } },
  { name: 'run_corner_3', tag: 'cut', actor: 'cmu', file: '16_43', style: JOG },
  { name: 'run_cut', tag: 'cut', actor: 'cmu', file: '127_09' },
  { name: 'run_cut_2', tag: 'cut', actor: 'cmu', file: '127_11' },
  { name: 'run_quick_stop', tag: 'cut', actor: 'cmu', file: '127_19' },
  { name: 'turn_steps', tag: 'turn', actor: 'cmu', file: '69_16', to: 5, style: WALK },
  { name: 'turn_steps_2', tag: 'turn', actor: 'cmu', file: '69_17', from: 0.8, to: 4, style: WALK },
  { name: 'pick_up', tag: 'act', actor: 'cmu', file: '69_68', from: 2.15, to: 3.75 },
  { name: 'sleepy', tag: 'sleepy', actor: 'cmu', file: '104_35', from: 2, to: 7.2, pace: 1.5, style: { chestLean: 8, headLean: 7 } },
  { name: 'bold', tag: 'bold', actor: 'cmu', file: '104_45', from: 2, to: 16, pace: 1.35, style: BOLD },
  { name: 'tired_eight', tag: 'tired', actor: 'cmu', file: '104_36', from: 1.2, to: 13.2, style: { chestLean: 10, headLean: 9 } },
  { name: 'tired_corners', tag: 'tired', actor: 'cmu', file: '104_39', from: 1, to: 11, style: { chestLean: 10, headLean: 9 } },
  // New ones go at the end: her height is measured on every so many frames from the start.
  { name: 'stumble', tag: 'act', actor: 'cmu', file: '104_13', from: 0.4, to: 2 },
  { name: 'bump', tag: 'act', actor: 'cmu', file: '104_13', from: 1.1, to: 2.6 },
];

/** Where a recording comes from and what may be done with it. */
export const ACTORS: Record<ActorKind, { title: string; licence: string; path(file: string): string }> = {
  cmu: {
    title: 'CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), BVH: Bruce Hahne',
    licence: 'dowolne użycie, także komercyjne',
    path: (file) => `${file.split('_')[0].padStart(3, '0')}/${file}.bvh`,
  },
  bandai: {
    title: 'Bandai-Namco-Research-Motiondataset, © 2022 Bandai Namco Research Inc.',
    licence: 'CC BY-NC 4.0 (tylko niekomercyjnie)',
    path: (file) => `Bandai-Namco-Research-Motiondataset-2/data/dataset-2_${file}.bvh`,
  },
};
