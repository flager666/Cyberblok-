import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { applyToonAndOutlines } from './celStyle';
import { bakeDialogueGestureClips, type BakedGestureClip } from './dialogueGestureClips';
import { disposeObject3DGeometryAndMaterials } from './glUtils';
import { bakeCalmLookClip, bakeCalmStandClip, CALM_LOOK_CLIP, CALM_STAND_CLIP } from './calmStand';
import { bakeHandsOnHipsClip, HANDS_ON_HIPS_CLIP } from './handsOnHips';
import { bakeLivingIdleClip, LIVING_IDLE_CLIP } from './livingIdle';
import { bakeLivingRunClip, EASY_RUN_CLIP, EASY_RUN_STEP, LIVING_RUN_CLIP } from './livingRun';
import { bakeLivingTurnClips, PIVOT_CLIPS, TURN_CLIPS } from './livingTurns';
import { bakeLivingWalkClip, EASY_WALK_CLIP, EASY_WALK_STEP, LIVING_WALK_CLIP, LIVING_WALK_STEP } from './livingWalk';
import {
  bakePoseClip,
  buildProceduralGaitSet,
  composeUpperBodyClip,
  measureLocomotionClip,
  refreshAuthoredWalk,
  resolveHumanoidRig,
  type GaitClipInfo,
  type HumanoidRig,
  type LocomotionCycleInfo,
  type ProceduralGaitSet,
  type SeatedPoseId,
} from './proceduralGait';
import type { TextureBank } from './textures';

export type GlbTargetSlot =
  | 'showcase'
  | 'player'
  | 'player_underwear'
  | 'rysiek_stall'
  | 'inpost_locker'
  | 'npc_melci'
  | 'npc'
  | 'hologram'
  | 'terminal'
  | 'vending'
  | 'cyber_goat'
  | 'streetlamp'
  | 'router'
  | 'old_router'
  | 'boiler'
  | 'hazmat_drums'
  | 'storage_rack'
  | 'fuse_box'
  | 'terminal_desk'
  | 'ddr4_box'
  | 'bigos_tin'
  | 'jacket_iron'
  | 'holo_projector'
  | 'test_console'
  | 'flager_console'
  | 'swivel_chair'
  | 'coolant_tank'
  | 'valve_wheel'
  | 'transformer'
  | 'parcel_locker'
  | 'locker_door'
  | 'stall_frame'
  | 'stall_goods'
  | 'hydro_crate'
  | 'hydro_lid'
  | 'crt_wall'
  | 'danek_stool'
  | 'potted_grass'
  | 'copper_crate'
  | 'store_247'
  | 'metro_entrance'
  | 'signs_block'
  | 'signs_far'
  | 'signs_alley'
  | 'tin_shelter'
  | 'flager'
  | 'bed'
  | 'camera'
  | 'floor_vent'
  | 'beer_cans'
  | 'passer_girl'
  | 'door'
  | 'crypto_miner'
  | 'ewaste_pile'
  | 'street_junction'
  | 'shed_door'
  | 'kartofel_scrap'
  | 'jasnowidz'
  | 'shmup_player'
  | 'shmup_scout'
  | 'shmup_carrier'
  | 'shmup_interceptor'
  | 'shmup_heavy'
  | 'shmup_turret'
  | 'shmup_bunker'
  | 'shmup_battery'
  | 'shmup_cruiser'
  | 'shmup_guardian'
  | 'shmup_hunter'
  | 'witek_ship'
  | 'witek_mech';

/** Slots that hold Fagatka herself: both get the player's locomotion state machine and gait. */
export function isPlayerSlot(slot: GlbTargetSlot): boolean {
  return slot === 'player' || slot === 'player_underwear';
}

export type GlbAnimationMode = 'auto' | 'loop' | 'paused';

export interface GlbSlotDescriptor {
  slot: GlbTargetSlot;
  label: string;
  locationHint: string;
  defaultHeight: number;
  celMode: 'character' | 'prop';
}

export const GLB_TARGET_SLOTS: readonly GlbSlotDescriptor[] = [
  {
    slot: 'showcase',
    label: 'Podgląd 3D w pokoju (obok gracza)',
    locationHint: 'Widoczny od razu w każdej lokacji',
    defaultHeight: 1.55,
    celMode: 'prop',
  },
  {
    slot: 'player',
    label: 'Fagatka (Postać gracza)',
    locationHint: 'Główny bohater w całej grze',
    defaultHeight: 1.54,
    celMode: 'character',
  },
  {
    slot: 'player_underwear',
    label: 'Fagatka w bieliźnie (start gry)',
    locationHint: 'Prolog i Kapsuła 4A, do podniesienia kurtki',
    defaultHeight: 1.54,
    celMode: 'character',
  },
  {
    slot: 'rysiek_stall',
    label: 'Kram Ryśka (Stragan)',
    locationHint: 'Zaułek za CyberBlokiem 4',
    defaultHeight: 2.05,
    celMode: 'prop',
  },
  {
    slot: 'inpost_locker',
    label: 'Paczkomat InPost-2026 (404)',
    locationHint: 'Zaułek za CyberBlokiem 4',
    defaultHeight: 2.1,
    celMode: 'prop',
  },
  {
    slot: 'npc_melci',
    label: 'Myszka Melci (NPC)',
    locationHint: 'Ulica przed CyberBlokiem 4',
    defaultHeight: 1.52,
    celMode: 'character',
  },
  {
    slot: 'npc',
    label: 'Sąsiad 4B / NPC (Flager / Kondzio)',
    locationHint: 'Korytarz / Kapsuła / Serwerownia',
    defaultHeight: 1.56,
    celMode: 'character',
  },
  {
    slot: 'hologram',
    label: 'Hologram Kondzia',
    locationHint: 'Kapsuła 4A / Serwerownia',
    defaultHeight: 1.58,
    celMode: 'character',
  },
  {
    slot: 'terminal',
    label: 'Terminal CRT Fagatki',
    locationHint: 'Kapsuła 4A',
    defaultHeight: 1.38,
    celMode: 'prop',
  },
  {
    slot: 'vending',
    label: 'Automat z Nuggetsami',
    locationHint: 'Korytarz CyberBloku / Ulica',
    defaultHeight: 1.98,
    celMode: 'prop',
  },
  {
    slot: 'cyber_goat',
    label: 'Cyber-Koza',
    locationHint: 'Blaszana Szopa',
    defaultHeight: 1.15,
    celMode: 'character',
  },
  {
    slot: 'streetlamp',
    label: 'Latarnia Uliczna',
    locationHint: 'Ulica / Zaułek',
    defaultHeight: 2.9,
    celMode: 'prop',
  },
  {
    slot: 'router',
    label: 'Router w Piwnicy',
    locationHint: 'Piwnica Sieciowa',
    defaultHeight: 1.35,
    celMode: 'prop',
  },
  {
    slot: 'old_router',
    label: 'Stary router',
    locationHint: 'Piwnica: szafa rozdzielcza',
    defaultHeight: 0.44,
    celMode: 'prop',
  },
  {
    slot: 'boiler',
    label: 'Kocioł',
    locationHint: 'Piwnica Techniczna',
    defaultHeight: 2.2,
    celMode: 'prop',
  },
  {
    slot: 'hazmat_drums',
    label: 'Beczki z odpadami',
    locationHint: 'Piwnica Techniczna',
    defaultHeight: 0.8,
    celMode: 'prop',
  },
  {
    slot: 'storage_rack',
    label: 'Regał magazynowy',
    locationHint: 'Piwnica Techniczna',
    defaultHeight: 1.5,
    celMode: 'prop',
  },
  {
    slot: 'fuse_box',
    label: 'Skrzynka bezpieczników',
    locationHint: 'Ściany wnętrz i zaułka',
    defaultHeight: 0.56,
    celMode: 'prop',
  },
  {
    slot: 'terminal_desk',
    label: 'Biurko z terminalem',
    locationHint: 'Kapsuła 4A / Serwerownia',
    defaultHeight: 1.25,
    celMode: 'prop',
  },
  {
    slot: 'ddr4_box',
    label: 'Karton z pamięcią DDR4',
    locationHint: 'Kapsuła 4A',
    defaultHeight: 0.4,
    celMode: 'prop',
  },
  {
    slot: 'bigos_tin',
    label: 'Menażka z bigosem',
    locationHint: 'Kapsuła 4A',
    defaultHeight: 0.3,
    celMode: 'prop',
  },
  {
    slot: 'jacket_iron',
    label: 'Kurtka z lutownicą',
    locationHint: 'Kapsuła 4A',
    defaultHeight: 0.28,
    celMode: 'prop',
  },
  {
    slot: 'holo_projector',
    label: 'Projektor hologramu',
    locationHint: 'Kapsuła 4A / Serwerownia',
    defaultHeight: 0.215,
    celMode: 'prop',
  },
  {
    slot: 'test_console',
    label: 'Konsola testowa',
    locationHint: 'Serwerownia',
    defaultHeight: 1.42,
    celMode: 'prop',
  },
  {
    slot: 'flager_console',
    label: 'Biurko Flagera',
    locationHint: 'Serwerownia',
    defaultHeight: 1.75,
    celMode: 'prop',
  },
  {
    slot: 'swivel_chair',
    label: 'Fotel obrotowy',
    locationHint: 'Serwerownia',
    defaultHeight: 0.98,
    celMode: 'prop',
  },
  {
    slot: 'coolant_tank',
    label: 'Zbiornik chłodziwa',
    locationHint: 'Serwerownia',
    defaultHeight: 1.55,
    celMode: 'prop',
  },
  {
    slot: 'valve_wheel',
    label: 'Koło zaworu',
    locationHint: 'Serwerownia',
    defaultHeight: 0.46,
    celMode: 'prop',
  },
  {
    slot: 'transformer',
    label: 'Transformator',
    locationHint: 'Ulica przed CyberBlokiem 4',
    defaultHeight: 1.65,
    celMode: 'prop',
  },
  {
    slot: 'parcel_locker',
    label: 'Automat paczkowy',
    locationHint: 'Zaułek za CyberBlokiem 4',
    defaultHeight: 1.75,
    celMode: 'prop',
  },
  {
    slot: 'locker_door',
    label: 'Drzwiczki skrytki 404',
    locationHint: 'Zaułek za CyberBlokiem 4',
    defaultHeight: 0.4025,
    celMode: 'prop',
  },
  {
    slot: 'stall_frame',
    label: 'Kram: stelaż z plandeką',
    locationHint: 'Zaułek za CyberBlokiem 4',
    defaultHeight: 1.875,
    celMode: 'prop',
  },
  {
    slot: 'stall_goods',
    label: 'Kram: stół i narzędzia',
    locationHint: 'Zaułek za CyberBlokiem 4',
    defaultHeight: 0.9465,
    celMode: 'prop',
  },
  {
    slot: 'hydro_crate',
    label: 'Skrzynia hydroponiczna',
    locationHint: 'Zaułek za CyberBlokiem 4',
    defaultHeight: 0.381,
    celMode: 'prop',
  },
  {
    slot: 'hydro_lid',
    label: 'Wieko skrzyni',
    locationHint: 'Zaułek za CyberBlokiem 4',
    defaultHeight: 0.081,
    celMode: 'prop',
  },
  {
    slot: 'crt_wall',
    label: 'Regał z kineskopami',
    locationHint: 'Dziupla Danka',
    defaultHeight: 1.75,
    celMode: 'prop',
  },
  {
    slot: 'danek_stool',
    label: 'Stołek ze słojem',
    locationHint: 'Dziupla Danka',
    defaultHeight: 0.88,
    celMode: 'prop',
  },
  {
    slot: 'potted_grass',
    label: 'Trawa w doniczce',
    locationHint: 'Blaszana Szopa',
    defaultHeight: 0.62,
    celMode: 'prop',
  },
  {
    slot: 'copper_crate',
    label: 'Skrzynka miedzi',
    locationHint: 'Blaszana Szopa',
    defaultHeight: 0.42,
    celMode: 'prop',
  },
  {
    slot: 'store_247',
    label: 'Sklep 24/7',
    locationHint: 'Ulica przed CyberBlokiem 4',
    defaultHeight: 4.207,
    celMode: 'prop',
  },
  {
    slot: 'metro_entrance',
    label: 'Wejście do metra',
    locationHint: 'Ulica przed CyberBlokiem 4',
    defaultHeight: 8.5118,
    celMode: 'prop',
  },
  {
    slot: 'signs_block',
    label: 'Szyldy na CyberBloku',
    locationHint: 'Ulica przed CyberBlokiem 4',
    defaultHeight: 3.8343,
    celMode: 'prop',
  },
  {
    slot: 'signs_far',
    label: 'Szyldy po drugiej stronie',
    locationHint: 'Ulica przed CyberBlokiem 4',
    defaultHeight: 4.9952,
    celMode: 'prop',
  },
  {
    slot: 'signs_alley',
    label: 'Szyldy w Zaułku',
    locationHint: 'Zaułek za CyberBlokiem 4',
    defaultHeight: 3.4923,
    celMode: 'prop',
  },
  {
    slot: 'tin_shelter',
    label: 'Blaszana wiata',
    locationHint: 'Serwerownia / Epilog',
    defaultHeight: 2.782,
    celMode: 'prop',
  },
  {
    slot: 'flager',
    label: 'Flager',
    locationHint: 'Serwerownia / Epilog',
    defaultHeight: 1.72,
    celMode: 'character',
  },
  {
    slot: 'bed',
    label: 'Koja / Łóżko',
    locationHint: 'Kapsuła 4A',
    defaultHeight: 1.45,
    celMode: 'prop',
  },
  {
    slot: 'camera',
    label: 'Kamera do Transmisji',
    locationHint: 'Kapsuła 4A',
    defaultHeight: 1.22,
    celMode: 'prop',
  },
  {
    slot: 'floor_vent',
    label: 'Kratka Wentylacyjna',
    locationHint: 'Podłogi wszystkich lokacji i schowek w kapsule',
    defaultHeight: 0.11,
    celMode: 'prop',
  },
  {
    slot: 'beer_cans',
    label: 'Puszki po piwie',
    locationHint: 'Kapsuła / Zaułek / Dziupla Danka',
    defaultHeight: 0.34,
    celMode: 'prop',
  },
  {
    slot: 'passer_girl',
    label: 'Przechodząca dziewczyna',
    locationHint: 'Ulica przed CyberBlokiem 4',
    defaultHeight: 1.62,
    celMode: 'character',
  },
  {
    slot: 'door',
    label: 'Drzwi Żelazne',
    locationHint: 'Kapsuła / Korytarz / Piwnica / Ulica',
    defaultHeight: 2.15,
    celMode: 'prop',
  },
  {
    slot: 'crypto_miner',
    label: 'Nielegalna Koparka Krypto',
    locationHint: 'Piwnica Techniczna',
    defaultHeight: 1.15,
    celMode: 'prop',
  },
  {
    slot: 'ewaste_pile',
    label: 'Worki z e-odpadami',
    locationHint: 'Ulica przed CyberBlokiem 4',
    defaultHeight: 0.95,
    celMode: 'prop',
  },
  {
    slot: 'street_junction',
    label: 'Uszkodzona Skrzynka Sieciowa',
    locationHint: 'Ulica przed CyberBlokiem 4',
    defaultHeight: 1.45,
    celMode: 'prop',
  },
  {
    slot: 'shed_door',
    label: 'Blaszana Szopa',
    locationHint: 'Ulica przed CyberBlokiem 4',
    defaultHeight: 2.35,
    celMode: 'prop',
  },
  {
    slot: 'kartofel_scrap',
    label: 'Bio-Pendrive Kartofel-Bank (e-odpady)',
    locationHint: 'Piwnica Techniczna',
    defaultHeight: 0.58,
    celMode: 'prop',
  },
  {
    slot: 'jasnowidz',
    label: 'Danek Jasnowidz (NPC)',
    locationHint: 'Ulica przed CyberBlokiem 4',
    defaultHeight: 1.62,
    celMode: 'character',
  },
  // Cyberspace shooter craft: modelled nose along +Y, so `defaultHeight` is the craft's length.
  {
    slot: 'shmup_player',
    label: 'Myśliwiec gracza (strzelanka)',
    locationHint: 'Cyberprzestrzeń',
    defaultHeight: 2.3,
    celMode: 'prop',
  },
  {
    slot: 'shmup_scout',
    label: 'Wróg: Scout (strzelanka)',
    locationHint: 'Cyberprzestrzeń',
    defaultHeight: 1.1,
    celMode: 'prop',
  },
  {
    slot: 'shmup_carrier',
    label: 'Wróg: Carrier (strzelanka)',
    locationHint: 'Cyberprzestrzeń',
    defaultHeight: 1.7,
    celMode: 'prop',
  },
  {
    slot: 'shmup_interceptor',
    label: 'Wróg: Interceptor (strzelanka)',
    locationHint: 'Cyberprzestrzeń',
    defaultHeight: 1.55,
    celMode: 'prop',
  },
  {
    slot: 'shmup_heavy',
    label: 'Wróg: Bombowiec Heavy (strzelanka)',
    locationHint: 'Cyberprzestrzeń',
    defaultHeight: 2.0,
    celMode: 'prop',
  },
  {
    slot: 'shmup_turret',
    label: 'Wróg: Czołg-wieżyczka (strzelanka)',
    locationHint: 'Cyberprzestrzeń',
    defaultHeight: 1.6,
    celMode: 'prop',
  },
  {
    slot: 'shmup_bunker',
    label: 'Wróg: Wieżyczka kwadratowa (strzelanka)',
    locationHint: 'Cyberprzestrzeń',
    defaultHeight: 1.5,
    celMode: 'prop',
  },
  {
    slot: 'shmup_battery',
    label: 'Wróg: Bateria (strzelanka)',
    locationHint: 'Cyberprzestrzeń',
    defaultHeight: 1.9,
    celMode: 'prop',
  },
  {
    slot: 'shmup_cruiser',
    label: 'Wróg: Krążownik (strzelanka)',
    locationHint: 'Cyberprzestrzeń',
    defaultHeight: 2.2,
    celMode: 'prop',
  },
  // Until a guardian's own file is loaded it borrows the bomber or the interceptor
  {
    slot: 'shmup_guardian',
    label: 'Strażnik Zapory (strzelanka)',
    locationHint: 'Cyberprzestrzeń',
    defaultHeight: 4.3,
    celMode: 'prop',
  },
  {
    slot: 'shmup_hunter',
    label: 'Łowca z pary (strzelanka)',
    locationHint: 'Cyberprzestrzeń',
    defaultHeight: 3.0,
    celMode: 'prop',
  },
  // WITEK-OMEGA: the battleship (13 loose segments, nose along +Y, so this is its length) and the
  // rigged mech it reassembles into (standing, so this is its height).
  {
    slot: 'witek_ship',
    label: 'Boss: WITEK-OMEGA, statek (strzelanka)',
    locationHint: 'Cyberprzestrzeń',
    defaultHeight: 7.5,
    celMode: 'prop',
  },
  {
    slot: 'witek_mech',
    label: 'Boss: WITEK-OMEGA, mech (strzelanka)',
    locationHint: 'Cyberprzestrzeń',
    defaultHeight: 4.4,
    celMode: 'prop',
  },
];

/**
 * Idle-breaker gestures for a standing NPC: every `min..max` seconds one of `clips` is played
 * once over the base loop. Keeps a character that never walks from reading as a shop mannequin.
 */
export interface AmbientGestureOptions {
  /** clip names to pick from (names missing on the model are ignored) */
  clips: string[];
  minDelaySec: number;
  maxDelaySec: number;
}

export interface CustomGlbOptions {
  scale: number;
  rotationYDeg: number;
  applyCelShading: boolean;
  lockRootMotion?: boolean;
  animationMode?: GlbAnimationMode;
  /**
   * Bake UE5-style procedural walk/jog cycles (leg IK, pelvis/spine/arm counter-motion) for humanoid
   * rigs and drive them with a speed-synced blendspace. Defaults to true for the `player` slot.
   */
  proceduralGait?: boolean;
  /**
   * Clip looped as the resting animation, bypassing the idle-name heuristic. Needed when a model
   * ships a poor stand-still clip whose name still matches the heuristic (Tripo's `wait.001`).
   */
  baseClip?: string;
  /** Randomly triggered idle breakers played over the base loop (`loop` animation mode only). */
  ambientGestures?: AmbientGestureOptions;
  /** Seated loops baked from the rig at registration (`sit_cross`, `sit_trance`). */
  proceduralPoses?: SeatedPoseId[];
}

export interface CustomGlbSlotSummary {
  slot: GlbTargetSlot;
  fileId: string;
  fileName: string;
  scale: number;
  rotationYDeg: number;
  applyCelShading: boolean;
  lockRootMotion: boolean;
  animationMode: GlbAnimationMode;
  hasAnimations: boolean;
  animationCount: number;
  animationNames: string[];
  /** True when UE5-style procedural walk/jog cycles were baked for this rig. */
  hasProceduralGait?: boolean;
  loadedAt: number;
}

interface StoredCustomGlbEntry extends CustomGlbSlotSummary {
  template: THREE.Group;
  animations: THREE.AnimationClip[];
  gait: ProceduralGaitSet | null;
  baseClip?: string;
  ambientGestures?: AmbientGestureOptions;
}

export interface CustomGlbAnimator {
  slot?: GlbTargetSlot;
  update: (dt: number, isMoving: boolean, actualSpeed?: number, isRunning?: boolean) => void;
  playOneShot?: (clipPattern: RegExp, fadeSec?: number) => boolean;
  /** While true, random idle breakers wait (a conversation drives the gestures instead). */
  setDialogueBusy?: (busy: boolean) => void;
  /** Returns true once per heel strike (animation-synced footsteps), when supported. */
  consumeFootstep?: () => boolean;
  /** Holds the body of a turn on the spot, or null when there is none (the player only). */
  setTurn?: (turn: TurnPose | null) => void;
  /** The foot that leaves the ground first when she next walks off. */
  setLeadFoot?: (side: 'left' | 'right') => void;
  /** A full-body one-shot (a gesture, looking around) is playing or fading. */
  isOneShotActive?: () => boolean;
  hasWalkAnimation: boolean;
}

/** How far a turn has come (0..1); see livingTurns.ts. */
export interface TurnPose {
  kind: 'turn' | 'pivot';
  side: 'left' | 'right';
  progress: number;
}

const slotEntries = new Map<GlbTargetSlot, StoredCustomGlbEntry>();
const listeners = new Set<() => void>();
let registryVersion = 0;
/** Per-slot change counters, so a scene can ignore models it never shows. */
const slotVersions = new Map<GlbTargetSlot, number>();

function bumpVersion(slot?: GlbTargetSlot): void {
  registryVersion += 1;
  if (slot) {
    slotVersions.set(slot, (slotVersions.get(slot) ?? 0) + 1);
  } else {
    // A change with no single slot (clear-all) invalidates every slot.
    for (const key of new Set<GlbTargetSlot>([...slotVersions.keys(), ...slotEntries.keys()])) {
      slotVersions.set(key, (slotVersions.get(key) ?? 0) + 1);
    }
  }
  listeners.forEach((fn) => fn());
}

export function getCustomGlbVersion(): number {
  return registryVersion;
}

/**
 * Sum of change counters of the given slots. Bundled models stream in one by one at boot, so a
 * scene keyed on the global version would rebuild — and recompile, and drop whatever its
 * characters were animating — for every model that finishes loading, shown in it or not.
 */
export function getCustomGlbSlotsVersion(slots: Iterable<string>): number {
  let total = 0;
  for (const slot of slots) total += slotVersions.get(slot as GlbTargetSlot) ?? 0;
  return total;
}

let slotUsageRecorder: Set<string> | null = null;

/**
 * Runs `build` and returns every slot it asked about or instantiated — loaded or not — so the
 * caller can rebuild only when one of those slots changes.
 */
export function recordGlbSlotUsage<T>(build: () => T): { result: T; slots: Set<string> } {
  const outer = slotUsageRecorder;
  const slots = new Set<string>();
  slotUsageRecorder = slots;
  try {
    return { result: build(), slots };
  } finally {
    slotUsageRecorder = outer;
    if (outer) for (const slot of slots) outer.add(slot);
  }
}

export function subscribeCustomGlbRegistry(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSlotDescriptor(slot: GlbTargetSlot): GlbSlotDescriptor {
  return (
    GLB_TARGET_SLOTS.find((d) => d.slot === slot) ?? {
      slot,
      label: slot,
      locationHint: '',
      defaultHeight: 1.5,
      celMode: 'prop',
    }
  );
}

export function hasCustomGlbSlot(slot: string): boolean {
  slotUsageRecorder?.add(slot);
  return slotEntries.has(slot as GlbTargetSlot);
}

export function getCustomGlbSlotSummary(slot: GlbTargetSlot): CustomGlbSlotSummary | null {
  const entry = slotEntries.get(slot);
  if (!entry) return null;
  const {
    template: _t,
    animations: _a,
    gait: _g,
    baseClip: _b,
    ambientGestures: _ag,
    ...summary
  } = entry;
  return summary;
}

export function getAllCustomGlbSummaries(): CustomGlbSlotSummary[] {
  return Array.from(slotEntries.values()).map(
    ({
      template: _t,
      animations: _a,
      gait: _g,
      baseClip: _b,
      ambientGestures: _ag,
      ...summary
    }) => summary
  );
}

/**
 * World rotation of `node`'s parent at a clip time, as the clip itself poses it: ancestors the
 * clip keys use their keyed rotation, the rest keep the model's own. Tripo clips key every bone,
 * `BoneRoot` included, and a clip grafted from another Tripo export carries that export's root
 * orientation (up to 166° off), so the model's rest frame would put the travel on the wrong axes.
 */
export function parentQuaternionSampler(
  clip: THREE.AnimationClip,
  node: THREE.Object3D | undefined,
  rootObject: THREE.Object3D
): (time: number, out: THREE.Quaternion) => THREE.Quaternion {
  const chain: THREE.Object3D[] = [];
  for (let o = node?.parent ?? null; o; o = o.parent) {
    chain.unshift(o);
    if (o === rootObject) break;
  }
  const top = chain[0]?.parent ?? null;
  const above = top ? top.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion();
  const keyed = new Map<THREE.Object3D, THREE.KeyframeTrack>();
  for (const track of clip.tracks) {
    if (!track.name.endsWith('.quaternion')) continue;
    const raw = track.name.slice(0, -'.quaternion'.length);
    const short = raw.includes('/') ? raw.slice(raw.lastIndexOf('/') + 1) : raw;
    const owner = chain.find(
      (o) => o.name && (o.name === short || THREE.PropertyBinding.sanitizeNodeName(o.name) === short)
    );
    if (owner) keyed.set(owner, track);
  }
  const local = new THREE.Quaternion();
  const next = new THREE.Quaternion();
  const sample = (track: THREE.KeyframeTrack, time: number) => {
    const { times, values } = track;
    let lo = 0;
    let hi = times.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (times[mid] <= time) lo = mid;
      else hi = mid - 1;
    }
    const i = lo;
    local.fromArray(values, i * 4);
    if (i < times.length - 1 && time > times[i]) {
      next.fromArray(values, (i + 1) * 4);
      local.slerp(next, (time - times[i]) / (times[i + 1] - times[i]));
    }
    return local.normalize();
  };
  return (time, out) => {
    out.copy(above);
    for (const o of chain) {
      const track = keyed.get(o);
      if (track) {
        out.multiply(sample(track, time));
      } else {
        out.multiply(o.quaternion);
      }
    }
    return out;
  };
}

/**
 * Strips horizontal world-space (X/Z) root-motion drift from an AnimationClip while
 * preserving vertical (Y) walking bounce and all bone rotations, regardless of whether
 * the GLB rig is Y-up, Z-up, or Mixamo 90-deg Armature-rotated. The travel is measured in the
 * frame the clip poses the parent in (see `parentQuaternionSampler`).
 */
function createInPlaceClip(
  sourceClip: THREE.AnimationClip,
  rootObject: THREE.Object3D
): THREE.AnimationClip {
  const clonedClip = sourceClip.clone();
  rootObject.updateMatrixWorld(true);

  const nodeByName = new Map<string, THREE.Object3D>();
  rootObject.traverse((obj) => {
    if (obj.name) {
      nodeByName.set(obj.name, obj);
      const sanitized = THREE.PropertyBinding.sanitizeNodeName(obj.name);
      if (sanitized) nodeByName.set(sanitized, obj);
    }
  });

  const parentWorldQuat = new THREE.Quaternion();
  const invParentWorldQuat = new THREE.Quaternion();
  const deltaLocal = new THREE.Vector3();
  const deltaWorld = new THREE.Vector3();

  for (const track of clonedClip.tracks) {
    if (!track.name.endsWith('.position')) continue;
    const vals = track.values;
    if (vals.length < 6) continue;

    const rawNodeName = track.name.slice(0, -'.position'.length);
    const shortNodeName = rawNodeName.includes('/')
      ? rawNodeName.slice(rawNodeName.lastIndexOf('/') + 1)
      : rawNodeName;
    const targetNode =
      nodeByName.get(rawNodeName) ??
      nodeByName.get(shortNodeName) ??
      nodeByName.get(THREE.PropertyBinding.sanitizeNodeName(shortNodeName));

    const x0 = vals[0];
    const y0 = vals[1];
    const z0 = vals[2];
    const anchorX = targetNode ? targetNode.position.x : x0;
    const anchorY = targetNode ? targetNode.position.y : y0;
    const anchorZ = targetNode ? targetNode.position.z : z0;

    let maxDrift = 0;
    for (let i = 0; i < vals.length; i += 3) {
      const dist = Math.hypot(vals[i] - anchorX, vals[i + 1] - anchorY, vals[i + 2] - anchorZ);
      if (dist > maxDrift) maxDrift = dist;
    }

    const isRootBone =
      targetNode instanceof THREE.Bone && !(targetNode.parent instanceof THREE.Bone);
    const isRootNamed = /root|hips|pelvis|armature|bip01|character/i.test(shortNodeName);

    if (!isRootBone && !isRootNamed && maxDrift < 0.08) {
      continue;
    }

    const parentAt = parentQuaternionSampler(clonedClip, targetNode, rootObject);
    const times = track.times;

    for (let i = 0; i < vals.length; i += 3) {
      parentAt(times[i / 3], parentWorldQuat);
      invParentWorldQuat.copy(parentWorldQuat).invert();
      deltaLocal.set(vals[i] - anchorX, vals[i + 1] - anchorY, vals[i + 2] - anchorZ);
      deltaWorld.copy(deltaLocal).applyQuaternion(parentWorldQuat);
      // Lock horizontal X/Z travel so the character walks cleanly in place; preserve vertical Y bob
      deltaWorld.x = 0;
      deltaWorld.z = 0;
      deltaLocal.copy(deltaWorld).applyQuaternion(invParentWorldQuat);
      vals[i] = anchorX + deltaLocal.x;
      vals[i + 1] = anchorY + deltaLocal.y;
      vals[i + 2] = anchorZ + deltaLocal.z;
    }
  }

  return clonedClip;
}

/** Gait phase (0 = left foot furthest forward) at which the left foot has just left the ground. */
const LEAD_PHASE = 0.7;

/**
 * UE5-style locomotion state machine for the player: Idle <-> (Walk/Run 1D blendspace by ground speed).
 * The walk and the run are baked from mocap (`walk_live`, `run_live`); the IK-baked cycles only
 * stand in until those clips are on the model. Turns on the spot are held on top (`setTurn`). All cycles share one normalised gait phase that
 * advances by distance travelled / stride length (distance matching), so the planted foot moves with
 * the ground and the cycles stay in sync.
 */
function buildGaitBlendAnimator(
  slot: GlbTargetSlot,
  mixer: THREE.AnimationMixer,
  clips: THREE.AnimationClip[],
  idleClip: THREE.AnimationClip | null,
  gait: ProceduralGaitSet,
  worldScale: number,
  ambient?: AmbientGestureOptions
): CustomGlbAnimator {
  interface CycleSource {
    clip: THREE.AnimationClip;
    /** world units per left+right cycle */
    stride: number;
    cycles: number;
    /** clip fraction where the left foot is furthest forward (shared phase origin) */
    offset: number;
    /** part of a cycle from there to the foot touching down */
    contact: number;
  }
  const cycleSource = (clip: THREE.AnimationClip, info: LocomotionCycleInfo): CycleSource => ({
    clip,
    stride: info.strideLength * worldScale,
    cycles: info.cycles,
    offset: info.leftForwardAt,
    contact: info.contactDelay,
  });
  const authored = (info: LocomotionCycleInfo | null): CycleSource | null => {
    const clip = info ? clips.find((c) => c.name === info.clipName) : null;
    return info && clip ? cycleSource(clip, info) : null;
  };
  const baked = (cycle: GaitClipInfo, info: LocomotionCycleInfo | null): CycleSource =>
    info
      ? cycleSource(cycle.clip, info)
      : { clip: cycle.clip, stride: cycle.strideLength * worldScale, cycles: 1, offset: 0, contact: 0 };
  // The mocap walk and the run baked from mocap when the model has them: far more natural than the
  // IK-baked cycles.
  const livingWalkSrc = authored(gait.livingWalk);
  const walkSrc = livingWalkSrc ?? authored(gait.authoredWalk) ?? baked(gait.walk, gait.walkCycle);
  const strollSrc = livingWalkSrc ? authored(gait.livingEasyWalk) : null;
  const runSrc = authored(gait.authoredRun) ?? baked(gait.jog, gait.jogCycle);
  const easySrc = gait.authoredRun ? authored(gait.authoredEasyRun) : null;
  // From the slowest cycle to the fastest; the blend moves along this row.
  const gears = [strollSrc, walkSrc, easySrc, runSrc].filter((g): g is CycleSource => g !== null);
  const gearActions = gears.map((g) => mixer.clipAction(g.clip));
  const idleAction = idleClip ? mixer.clipAction(idleClip) : null;

  for (const action of gearActions) {
    action.play();
    action.paused = true;
    action.setEffectiveWeight(0);
  }
  idleAction?.play().setEffectiveWeight(1);

  const refSpeed = (g: CycleSource) => (g.stride * g.cycles) / g.clip.duration;
  // The mocap walk's own pace: the living walk takes longer steps in the same time.
  const walkRefSpeed = refSpeed(walkSrc) / (livingWalkSrc ? LIVING_WALK_STEP : 1);
  // Full walking pace stays pure walk (mixing the run into a mocap walk makes it look mechanical).
  const blendLo = walkRefSpeed * 1.45;
  // Pure run well below its mocap speed: she runs a little slower than the mocap sprinter did.
  const blendHi = Math.max(blendLo + 0.1, Math.min(refSpeed(runSrc) * 0.9, walkRefSpeed * 2.3));
  /** Ground speeds between which one gear gives way to the next. */
  const easyRunAt = blendLo + (blendHi - blendLo) * 0.22;
  const shifts = [
    ...(strollSrc ? [[walkRefSpeed * 0.55, walkRefSpeed * 1.15]] : []),
    ...(easySrc ? [[blendLo, easyRunAt], [easyRunAt, blendHi]] : [[blendLo, blendHi]]),
  ];
  const gearFor = (speed: number) =>
    shifts.reduce((gear, [from, to]) => {
      const t = THREE.MathUtils.clamp((speed - from) / (to - from), 0, 1);
      return gear + t * t * (3 - 2 * t);
    }, 0);
  /** How much gear `i` plays at blend position `gear`. */
  const gearShare = (i: number, gear: number) => Math.max(0, 1 - Math.abs(gear - i));
  const mixed = (gear: number, value: (g: CycleSource) => number) =>
    gears.reduce((sum, g, i) => sum + value(g) * gearShare(i, gear), 0);
  const strideOf = (g: CycleSource) => g.stride;
  const contactOf = (g: CycleSource) => g.contact;
  // Never let the legs crawl in slow motion while the blend is still fading in (UE play-rate clamp).
  const minCadence = (0.62 * walkSrc.cycles) / walkSrc.clip.duration;
  /** clip time for a given cycle count (phase + whole cycles) */
  const timeFor = (src: CycleSource, cyclePos: number) =>
    ((((cyclePos % src.cycles) / src.cycles + src.offset) % 1) + 1) % 1 * src.clip.duration;
  let cycleCount = 0;

  let phase = 0;
  let moveWeight = 0;
  /** Position in the row of gears: 0 the walk, the last one the full run. */
  let gear = 0;
  let footstepPending = false;
  // Turns on the spot: no clock of their own, the time is how far she has turned.
  const turnActions = [TURN_CLIPS, PIVOT_CLIPS].flatMap((names, i) =>
    (['left', 'right'] as const).flatMap((side) => {
      const clip = clips.find((c) => c.name === names[side]);
      if (!clip) return [];
      const action = mixer.clipAction(clip);
      action.play();
      action.paused = true;
      action.setEffectiveWeight(0);
      return [{ kind: i === 0 ? ('turn' as const) : ('pivot' as const), side, action, clip, weight: 0, lead: 0 }];
    })
  );
  let turn: TurnPose | null = null;
  let leadFoot: 'left' | 'right' = 'left';
  let wasMoving = false;
  let oneShot: THREE.AnimationAction | null = null;
  let oneShotWeight = 0;
  let oneShotTarget = 0;
  let dialogueBusy = false;
  const breakerClips = (ambient?.clips ?? []).filter((name) => clips.some((c) => c.name === name));
  const breaker = ambient && breakerClips.length > 0 ? createPlayerIdleBreaker({ ...ambient, clips: breakerClips }) : null;
  const startOneShot = (target: THREE.AnimationClip) => {
    if (oneShot) oneShot.stop();
    oneShot = mixer.clipAction(target);
    oneShot.setLoop(THREE.LoopOnce, 1);
    oneShot.clampWhenFinished = true;
    oneShot.reset().play();
    oneShotTarget = 1;
  };

  mixer.addEventListener('finished', (e: { action?: THREE.AnimationAction }) => {
    if (oneShot && e.action === oneShot) oneShotTarget = 0;
  });

  return {
    slot,
    hasWalkAnimation: true,
    consumeFootstep: () => {
      const pending = footstepPending;
      footstepPending = false;
      return pending;
    },
    playOneShot: (clipPattern: RegExp) => {
      const target = clips.find((c) => clipPattern.test(c.name));
      if (!target) return false;
      breaker?.external();
      startOneShot(target);
      return true;
    },
    setDialogueBusy: (busy: boolean) => {
      dialogueBusy = busy;
    },
    setTurn: (next: TurnPose | null) => {
      turn = next;
    },
    setLeadFoot: (side: 'left' | 'right') => {
      leadFoot = side;
    },
    isOneShotActive: () => oneShot !== null && (oneShotTarget > 0 || oneShotWeight > 0.25),
    update: (dt: number, isMoving: boolean, actualSpeed = 0) => {
      const speed = Math.max(0, actualSpeed);

      let turnWeight = 0;
      for (const t of turnActions) {
        const on = turn !== null && turn.kind === t.kind && turn.side === t.side;
        // Eased twice, so the arms set off softly.
        const ease = 1 - Math.exp(-(on ? 30 : 20) * dt);
        t.lead += ((on ? 1 : 0) - t.lead) * ease;
        t.weight += (t.lead - t.weight) * ease;
        if (!on && t.weight < 0.002) t.weight = 0;
        if (on && turn) t.action.time = THREE.MathUtils.clamp(turn.progress, 0, 1) * t.clip.duration * 0.999;
        turnWeight += t.weight;
      }
      turnWeight = Math.min(1, turnWeight);

      const moveRate = isMoving ? 10 : 7.5;
      moveWeight += ((isMoving ? 1 : 0) - moveWeight) * (1 - Math.exp(-moveRate * dt));
      if (!isMoving && moveWeight < 0.002) moveWeight = 0;

      if (breaker) {
        const step = breaker.update(dt, {
          standing: !isMoving && moveWeight === 0 && turnWeight === 0,
          busy: dialogueBusy,
          oneShotActive: oneShot !== null && oneShotTarget > 0,
        });
        if (step.cancel) oneShotTarget = 0;
        const target = step.start ? clips.find((c) => c.name === step.start) : null;
        if (target) startOneShot(target);
      }

      gear += (gearFor(speed) - gear) * (1 - Math.exp(-7 * dt));

      // Unseen cycles wait with the lead foot just off the ground, the other one under her: the
      // way she walks off from standing or out of a turn.
      const unseen = moveWeight === 0 || turnWeight > 0.97 || (isMoving && !wasMoving && moveWeight < 0.25);
      wasMoving = isMoving;
      if (!unseen) {
        let cadence = speed / mixed(gear, strideOf);
        if (isMoving) cadence = Math.max(cadence, minCadence);
        const prevPhase = phase;
        phase += cadence * dt;
        while (phase >= 1) {
          phase -= 1;
          cycleCount = (cycleCount + 1) % 1024;
        }
        // Phase 0 is the left foot furthest forward; the step sounds when it (or, half a cycle
        // later, the right one) lands.
        const contact = mixed(gear, contactOf);
        const landed = Math.floor((prevPhase - contact) * 2) !== Math.floor((prevPhase + cadence * dt - contact) * 2);
        if (landed && moveWeight > 0.4 && speed > 0.2) {
          footstepPending = true;
        }
      } else {
        phase = leadFoot === 'left' ? LEAD_PHASE : LEAD_PHASE - 0.5;
        cycleCount = 0;
      }

      for (let i = 0; i < gears.length; i++) gearActions[i].time = timeFor(gears[i], cycleCount + phase);

      oneShotWeight += (oneShotTarget - oneShotWeight) * (1 - Math.exp(-10 * dt));
      if (oneShot && oneShotTarget === 0 && oneShotWeight < 0.01) {
        oneShot.stop();
        oneShot = null;
        oneShotWeight = 0;
      }
      oneShot?.setEffectiveWeight(oneShotWeight);

      const base = (1 - oneShotWeight) * (1 - turnWeight);
      for (const t of turnActions) t.action.setEffectiveWeight(t.weight * (1 - oneShotWeight));
      idleAction?.setEffectiveWeight((1 - moveWeight) * base);
      for (let i = 0; i < gears.length; i++) {
        gearActions[i].setEffectiveWeight(moveWeight * gearShare(i, gear) * base);
      }

      mixer.update(dt);
    },
  };
}

/**
 * The player's idle breakers (`look_around` after standing a while): the countdown runs only
 * while she stands still, no conversation or menu holds the game and no other gesture plays, and
 * starts over whenever any of that stops being true. A breaker in progress is faded out as soon as
 * she moves or a conversation starts.
 */
export function createPlayerIdleBreaker(
  options: AmbientGestureOptions,
  rng: () => number = Math.random
): {
  update: (
    dt: number,
    state: { standing: boolean; busy: boolean; oneShotActive: boolean }
  ) => { start: string | null; cancel: boolean };
  /** Another one-shot (a conversation gesture) took over. */
  external: () => void;
} | null {
  const scheduler = createAmbientGestureScheduler(options, rng);
  if (!scheduler) return null;
  let breakerPlaying = false;
  return {
    external: () => {
      breakerPlaying = false;
      scheduler.reset();
    },
    update: (dt, { standing, busy, oneShotActive }) => {
      let cancel = false;
      if (breakerPlaying) {
        if (!standing || busy) {
          cancel = true;
          breakerPlaying = false;
        } else if (!oneShotActive) {
          breakerPlaying = false;
        }
      }
      if (!standing || busy || oneShotActive || cancel) {
        scheduler.reset();
        return { start: null, cancel };
      }
      const start = scheduler.update(dt, false);
      if (start) breakerPlaying = true;
      return { start, cancel };
    },
  };
}

export interface AmbientGestureScheduler {
  /** Advances the countdown; returns the clip name to start now, or null. */
  update: (dt: number, busy: boolean) => string | null;
  /** Restarts the countdown (called when a gesture or an external one-shot ends). */
  reset: () => void;
}

/**
 * Picks an idle breaker every `minDelaySec..maxDelaySec` seconds, never the same one twice in a
 * row, and stays quiet while something else drives the character (`busy`). The RNG is injectable
 * so the schedule is testable.
 */
export function createAmbientGestureScheduler(
  options: AmbientGestureOptions,
  rng: () => number = Math.random
): AmbientGestureScheduler | null {
  const pool = options.clips.filter((name) => name.length > 0);
  if (pool.length === 0) return null;

  const minDelay = Math.max(0.5, Math.min(options.minDelaySec, options.maxDelaySec));
  const maxDelay = Math.max(minDelay, options.maxDelaySec);
  const nextWait = () => minDelay + rng() * (maxDelay - minDelay);

  let timer = 0;
  let wait = nextWait();
  let lastIdx = -1;

  return {
    reset: () => {
      timer = 0;
      wait = nextWait();
    },
    update: (dt: number, busy: boolean) => {
      if (busy) return null;
      timer += dt;
      if (timer < wait) return null;
      timer = 0;
      wait = nextWait();
      let idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
      if (pool.length > 1 && idx === lastIdx) idx = (idx + 1) % pool.length;
      lastIdx = idx;
      return pool[idx];
    },
  };
}

function buildAnimator(
  slot: GlbTargetSlot,
  cloned: THREE.Group,
  rawClips: THREE.AnimationClip[],
  lockRootMotion: boolean,
  animationMode: GlbAnimationMode,
  gait: ProceduralGaitSet | null = null,
  worldScale = 1,
  extras: { baseClip?: string; ambientGestures?: AmbientGestureOptions } = {}
): CustomGlbAnimator | undefined {
  if (rawClips.length === 0 && !gait) return undefined;

  const clips = lockRootMotion
    ? rawClips.map((c) => createInPlaceClip(c, cloned))
    : rawClips;

  const mixer = new THREE.AnimationMixer(cloned);

  const idleClip =
    clips.find((c) => /idle|stand|breath|wait|rest|stoi|fold_arms/i.test(c.name)) ?? null;

  if (gait && isPlayerSlot(slot) && animationMode === 'auto') {
    // The baked living stand (`idle_live`) once it exists; the mocap `wait` until then.
    const requestedIdle = extras.baseClip ? clips.find((c) => c.name === extras.baseClip) ?? null : null;
    return buildGaitBlendAnimator(slot, mixer, clips, requestedIdle ?? idleClip, gait, worldScale, extras.ambientGestures);
  }
  if (clips.length === 0) return undefined;
  const runClip =
    clips.find((c) => /\brun\b|sprint|bieg/i.test(c.name)) ?? null;
  const walkClip =
    clips.find((c) => /walk|jog|move|stride|chod/i.test(c.name)) ??
    runClip ??
    (clips.length > 1 ? clips.find((c) => c !== idleClip) ?? clips[0] : clips[0]);

  const primaryClip = idleClip ?? walkClip ?? clips[0];

  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  cloned.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      skinnedMeshes.push(obj as THREE.SkinnedMesh);
    }
  });

  const resetBindPose = () => {
    for (const sm of skinnedMeshes) {
      sm.skeleton?.pose();
    }
  };

  if (animationMode === 'paused') {
    resetBindPose();
    return {
      hasWalkAnimation: false,
      update: () => {
        // Stay cleanly in bind pose
      },
    };
  }

  // Non-player props/showcase or forced 'loop' mode: loop idle/primary clip cleanly in place
  if (animationMode === 'loop' || !isPlayerSlot(slot)) {
    // An explicit base clip beats the name heuristic: Tripo ships stiff `wait.001` clips whose
    // name matches /wait/ and which sit before a grafted, far richer `idle` in the clip list.
    const requestedBase = extras.baseClip
      ? clips.find((c) => c.name === extras.baseClip) ?? null
      : null;
    const loopClip = requestedBase ?? (isPlayerSlot(slot) ? primaryClip : idleClip ?? clips[0]);
    const loopAction = mixer.clipAction(loopClip);
    loopAction.reset().play();

    let activeOneShot: THREE.AnimationAction | null = null;
    let activeFade = 0.2;
    let dialogueBusy = false;

    const gestureNames = (extras.ambientGestures?.clips ?? []).filter(
      (name) => name !== loopClip.name && clips.some((c) => c.name === name)
    );
    const gestures =
      extras.ambientGestures && gestureNames.length > 0
        ? createAmbientGestureScheduler({ ...extras.ambientGestures, clips: gestureNames })
        : null;

    const startOneShot = (target: THREE.AnimationClip, fade: number): void => {
      const action = mixer.clipAction(target);
      const fromAction = activeOneShot ?? loopAction;
      activeOneShot = action;
      action.enabled = true;
      action.setLoop(THREE.LoopOnce, 1);
      // Holds its last frame while it fades out; a finished, unclamped action drops to weight 0 at
      // once and the bind pose shows through the fade.
      action.clampWhenFinished = true;
      activeFade = Math.max(0.2, fade);
      action.reset().setEffectiveWeight(1).play();
      if (fromAction !== action) {
        fromAction.crossFadeTo(action, fade, false);
      }
    };

    mixer.addEventListener('finished', (e: { action?: THREE.AnimationAction }) => {
      if (activeOneShot && e.action === activeOneShot) {
        const finished = activeOneShot;
        activeOneShot = null;
        loopAction.enabled = true;
        loopAction.reset().setEffectiveWeight(1).play();
        finished.crossFadeTo(loopAction, activeFade, false);
        gestures?.reset();
      }
    });

    return {
      slot,
      hasWalkAnimation: true,
      playOneShot: (clipPattern: RegExp, fadeSec = 0.12) => {
        const target = clips.find((c) => clipPattern.test(c.name));
        if (!target) return false;
        startOneShot(target, fadeSec);
        return true;
      },
      setDialogueBusy: (busy: boolean) => {
        if (dialogueBusy && !busy) gestures?.reset();
        dialogueBusy = busy;
      },
      update: (dt: number) => {
        const gesture = gestures?.update(dt, activeOneShot !== null || dialogueBusy) ?? null;
        if (gesture) {
          const target = clips.find((c) => c.name === gesture);
          if (target) startOneShot(target, 0.12);
        }
        mixer.update(dt);
      },
    };
  }

  // Reference ground speeds (tiles/s) that correspond to clip timeScale = 1.0
  // (fagatka.glb walk: 1.54 height, 2.333s clip = 2 full L+R strides ≈ 1.45 tiles/s at 1.0x)
  const GLB_WALK_REF_SPEED = 1.45;
  const GLB_RUN_REF_SPEED = 3.15;
  const computeWalkTimeScale = (actualSpeed?: number) => {
    const spd = actualSpeed ?? GLB_WALK_REF_SPEED;
    return THREE.MathUtils.clamp(spd / GLB_WALK_REF_SPEED, 0.45, 1.85);
  };
  const computeRunTimeScale = (actualSpeed?: number) => {
    const spd = actualSpeed ?? GLB_RUN_REF_SPEED;
    return THREE.MathUtils.clamp(spd / GLB_RUN_REF_SPEED, 0.65, 1.55);
  };

  // 'auto' mode for player character:
  // Case 1: Model has separate Idle and Walk (and optional Run) clips -> smooth 3-state crossfade!
  if (idleClip && walkClip && idleClip !== walkClip) {
    const idleAction = mixer.clipAction(idleClip);
    const walkAction = mixer.clipAction(walkClip);
    const hasDistinctRun = Boolean(runClip && runClip !== walkClip && runClip !== idleClip);
    const runAction = hasDistinctRun && runClip ? mixer.clipAction(runClip) : null;

    idleAction.reset().play();
    walkAction.reset().play();
    idleAction.setEffectiveWeight(1);
    walkAction.setEffectiveWeight(0);
    if (runAction) {
      runAction.reset().play();
      runAction.setEffectiveWeight(0);
    }

    type MoveAnimState = 'idle' | 'walk' | 'run';
    let activeState: MoveAnimState = 'idle';
    let currentTimeScale = 1.0;
    let activeOneShot: THREE.AnimationAction | null = null;

    const getActionForState = (st: MoveAnimState): THREE.AnimationAction => {
      if (st === 'run' && runAction) return runAction;
      if (st === 'walk') return walkAction;
      return idleAction;
    };

    mixer.addEventListener('finished', (e: { action?: THREE.AnimationAction }) => {
      if (activeOneShot && e.action === activeOneShot) {
        const finished = activeOneShot;
        activeOneShot = null;
        const targetAction = getActionForState(activeState);
        targetAction.enabled = true;
        targetAction.reset().setEffectiveWeight(1).play();
        finished.crossFadeTo(targetAction, 0.2, false);
      }
    });

    return {
      slot,
      hasWalkAnimation: true,
      playOneShot: (clipPattern: RegExp) => {
        const target = clips.find((c) => clipPattern.test(c.name));
        if (!target) return false;
        const action = mixer.clipAction(target);
        const fromAction = activeOneShot ?? getActionForState(activeState);
        activeOneShot = action;
        action.enabled = true;
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = false;
        action.reset().setEffectiveWeight(1).play();
        if (fromAction !== action) {
          fromAction.crossFadeTo(action, 0.14, false);
        }
        return true;
      },
      update: (dt: number, isMoving: boolean, actualSpeed?: number, isRunning = false) => {
        const desired: MoveAnimState = !isMoving
          ? 'idle'
          : isRunning && runAction
            ? 'run'
            : 'walk';

        if (!activeOneShot) {
          if (desired === 'walk') {
            const targetTs = computeWalkTimeScale(actualSpeed);
            currentTimeScale += (targetTs - currentTimeScale) * (1 - Math.exp(-12 * dt));
            walkAction.setEffectiveTimeScale(currentTimeScale);
          } else if (desired === 'run' && runAction) {
            const targetTs = computeRunTimeScale(actualSpeed);
            currentTimeScale += (targetTs - currentTimeScale) * (1 - Math.exp(-12 * dt));
            runAction.setEffectiveTimeScale(currentTimeScale);
          }
        }

        if (desired !== activeState && !activeOneShot) {
          const prevAction = getActionForState(activeState);
          const nextAction = getActionForState(desired);
          activeState = desired;

          if (desired === 'walk') {
            currentTimeScale = computeWalkTimeScale(actualSpeed);
            nextAction.enabled = true;
            nextAction.setEffectiveTimeScale(currentTimeScale).setEffectiveWeight(1);
            prevAction.crossFadeTo(nextAction, 0.18, false);
          } else if (desired === 'run') {
            currentTimeScale = computeRunTimeScale(actualSpeed);
            nextAction.enabled = true;
            nextAction.setEffectiveTimeScale(currentTimeScale).setEffectiveWeight(1);
            prevAction.crossFadeTo(nextAction, 0.2, false);
          } else {
            nextAction.reset().setEffectiveTimeScale(1).setEffectiveWeight(1);
            prevAction.crossFadeTo(nextAction, 0.22, false);
          }
        }
        mixer.update(dt);
      },
    };
  }

  // Case 2: Model has ONLY ONE clip (typical single walk/run animation from Meshy/Mixamo)
  // Play smoothly while walking, and smoothly settle back to standing bind pose when idle!
  const walkAction = mixer.clipAction(walkClip);
  walkAction.reset().play();
  walkAction.setEffectiveWeight(0);
  walkAction.paused = true;
  mixer.update(0);

  let currentWeight = 0;
  let currentTimeScale = 1.0;

  return {
    hasWalkAnimation: true,
    update: (dt: number, isMoving: boolean, actualSpeed?: number) => {
      if (isMoving) {
        const targetTs = computeWalkTimeScale(actualSpeed);
        currentTimeScale += (targetTs - currentTimeScale) * (1 - Math.exp(-12 * dt));
        walkAction.paused = false;
        walkAction.setEffectiveTimeScale(currentTimeScale);
        currentWeight = Math.min(1, currentWeight + dt * 10);
        walkAction.setEffectiveWeight(currentWeight);
        mixer.update(dt);
      } else {
        if (currentWeight > 0.001) {
          currentWeight = Math.max(0, currentWeight - dt * 9);
          walkAction.setEffectiveWeight(currentWeight);
          // Blend smoothly toward original standing pose without taking extra steps
          walkAction.paused = true;
          mixer.update(0);
          if (currentWeight <= 0.001) {
            walkAction.time = 0;
            walkAction.setEffectiveWeight(0);
            mixer.update(0);
            resetBindPose();
          }
        }
      }
    },
  };
}

/**
 * Parses a binary .glb or JSON .gltf ArrayBuffer with Three.js GLTFLoader
 * and registers it in memory for the requested in-game target slot.
 */
export async function registerCustomGlbFromBuffer(
  slot: GlbTargetSlot,
  fileId: string,
  fileName: string,
  buffer: ArrayBuffer,
  options: CustomGlbOptions
): Promise<CustomGlbSlotSummary> {
  const loader = new GLTFLoader();
  // gltfpack output (EXT_meshopt_compression); the decoder's WASM is inlined, so it works offline.
  loader.setMeshoptDecoder(MeshoptDecoder);

  const gltf = await new Promise<GLTF>((resolve, reject) => {
    loader.parse(
      buffer,
      '',
      (parsed) => resolve(parsed),
      (err) => {
        const msg = err instanceof Error ? err.message : String(err ?? 'Nieznany błąd parsera GLTF');
        reject(new Error(`Nie udało się wczytać modelu 3D „${fileName}”: ${msg}`));
      }
    );
  });

  const previous = slotEntries.get(slot);
  if (previous) {
    disposeObject3DGeometryAndMaterials(previous.template);
  }

  const template = new THREE.Group();
  template.name = `CustomGLB_Template_${slot}`;
  template.add(gltf.scene);

  let anims = gltf.animations ?? [];

  if (options.proceduralPoses?.length) {
    const rig = resolveHumanoidRig(template);
    if (rig) {
      const baked = options.proceduralPoses.map((pose) => bakePoseClip(template, rig, pose).clip);
      anims = [...anims.filter((c) => !options.proceduralPoses!.includes(c.name as SeatedPoseId)), ...baked];
    } else {
      console.warn(`[customGlbRegistry] Seated poses skipped for „${fileName}”: no humanoid rig`);
    }
  }

  const wantsGait = options.proceduralGait ?? isPlayerSlot(slot);
  let gait: ProceduralGaitSet | null = null;
  if (wantsGait) {
    try {
      gait = buildProceduralGaitSet(template, anims);
    } catch (err) {
      console.warn(`[customGlbRegistry] Procedural gait skipped for „${fileName}”:`, err);
      gait = null;
    }
  }

  const entry: StoredCustomGlbEntry = {
    slot,
    fileId,
    fileName,
    scale: THREE.MathUtils.clamp(options.scale, 0.25, 4.0),
    rotationYDeg: ((options.rotationYDeg % 360) + 360) % 360,
    applyCelShading: options.applyCelShading,
    lockRootMotion: options.lockRootMotion ?? true,
    animationMode: options.animationMode ?? 'auto',
    hasAnimations: anims.length > 0,
    animationCount: anims.length,
    animationNames: anims.map((c, idx) => c.name || `Klip ${idx + 1}`),
    hasProceduralGait: gait !== null,
    loadedAt: Date.now(),
    template,
    animations: anims,
    gait,
    baseClip: options.baseClip,
    ambientGestures: options.ambientGestures,
  };

  slotEntries.set(slot, entry);
  bumpVersion(slot);

  const {
    template: _t,
    animations: _a,
    gait: _g,
    baseClip: _b,
    ambientGestures: _ag,
    ...summary
  } = entry;
  return summary;
}

function nodeIndex(root: THREE.Object3D): Map<string, THREE.Object3D> {
  const byName = new Map<string, THREE.Object3D>();
  root.traverse((obj) => {
    if (!obj.name) return;
    if (!byName.has(obj.name)) byName.set(obj.name, obj);
    const sanitized = THREE.PropertyBinding.sanitizeNodeName(obj.name);
    if (sanitized && !byName.has(sanitized)) byName.set(sanitized, obj);
  });
  return byName;
}

function resolveTrackNode(
  byName: Map<string, THREE.Object3D>,
  rawNode: string
): THREE.Object3D | null {
  const shortNode = rawNode.includes('/') ? rawNode.slice(rawNode.lastIndexOf('/') + 1) : rawNode;
  return (
    byName.get(rawNode) ??
    byName.get(shortNode) ??
    byName.get(THREE.PropertyBinding.sanitizeNodeName(shortNode)) ??
    null
  );
}

/**
 * Rest-pose rotation of every node relative to `root` (from the local transforms, so a template
 * that was posed and restored, or never had its world matrices updated, still reads right).
 */
function restWorldQuaternions(root: THREE.Object3D): Map<THREE.Object3D, THREE.Quaternion> {
  const out = new Map<THREE.Object3D, THREE.Quaternion>();
  out.set(root, new THREE.Quaternion());
  root.traverse((node) => {
    if (node === root) return;
    const parent = (node.parent && out.get(node.parent)) ?? new THREE.Quaternion();
    out.set(node, parent.clone().multiply(node.quaternion));
  });
  return out;
}

/**
 * Rest-pose direction of every bone relative to `root`: the mean direction to its child joints
 * (one child: along the bone; the chest: up between neck and clavicles). Leaf bones and joints
 * sitting on top of their children have none.
 */
function restBoneDirections(root: THREE.Object3D): Map<THREE.Object3D, THREE.Vector3> {
  const world = new Map<THREE.Object3D, THREE.Matrix4>();
  world.set(root, new THREE.Matrix4());
  root.traverse((node) => {
    if (node === root) return;
    const parent = (node.parent && world.get(node.parent)) ?? new THREE.Matrix4();
    world.set(node, parent.clone().multiply(new THREE.Matrix4().compose(node.position, node.quaternion, node.scale)));
  });
  const out = new Map<THREE.Object3D, THREE.Vector3>();
  const at = (node: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(world.get(node)!);
  // Joints closer than this carry no direction: `BoneRoot` sits 4 mm off `Hip`, in front of it on
  // one export and behind on another, which would read as a half turn.
  let minY = Infinity;
  let maxY = -Infinity;
  root.traverse((node) => {
    if (!(node instanceof THREE.Bone)) return;
    const y = at(node).y;
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  });
  const minLength = Math.max(1e-5, (maxY - minY) * 0.015);
  root.traverse((node) => {
    if (!(node instanceof THREE.Bone)) return;
    const from = at(node);
    const sum = new THREE.Vector3();
    for (const child of node.children) {
      if (!(child instanceof THREE.Bone)) continue;
      const offset = at(child).sub(from);
      if (offset.length() > minLength) sum.add(offset.normalize());
    }
    if (sum.length() > 0.3) out.set(node, sum.normalize());
  });
  return out;
}

/**
 * Per target bone, the rotation that turns its rest direction onto the source bone's rest
 * direction. Identity when both rigs rest in the same pose; ~60° on the arms between an A-pose and
 * a T-pose export. Each bone starts from its parent's turn and adds the shortest arc still missing,
 * so a raised arm comes down as a whole and the hand keeps its roll. A bone without a direction
 * takes its parent's, so fingertips and twist bones follow their limb.
 *
 * Arcs under 15° are left alone and the turn fades in up to 30°: two exports of the same A-pose
 * still differ by 12–17° on the hip, feet, clavicles and fingers because each skeleton was fitted to
 * its own mesh (a foot bone 14° steeper on a flat foot), and bending those would lift heels and toes.
 */
function restPoseAlignment(
  srcTemplate: THREE.Object3D,
  dstTemplate: THREE.Object3D,
  srcNodes: Map<string, THREE.Object3D>,
  turnOfFacing: THREE.Quaternion
): Map<THREE.Object3D, THREE.Quaternion> {
  const srcDirs = restBoneDirections(srcTemplate);
  const dstDirs = restBoneDirections(dstTemplate);
  const out = new Map<THREE.Object3D, THREE.Quaternion>();
  dstTemplate.traverse((node) => {
    const inherited = (node.parent && out.get(node.parent)) ?? new THREE.Quaternion();
    const srcNode = node instanceof THREE.Bone ? resolveTrackNode(srcNodes, node.name) : null;
    const s = srcNode ? srcDirs.get(srcNode)?.clone().applyQuaternion(turnOfFacing) : undefined;
    const d = dstDirs.get(node);
    const turn = inherited.clone();
    if (s && d) {
      const from = d.clone().applyQuaternion(inherited);
      const weight = THREE.MathUtils.smoothstep(THREE.MathUtils.radToDeg(from.angleTo(s)), 15, 30);
      if (weight > 0) {
        const arc = new THREE.Quaternion().setFromUnitVectors(from, s);
        turn.premultiply(new THREE.Quaternion().slerp(arc, weight));
      }
    }
    out.set(node, turn);
  });
  return out;
}

/** Which way a template faces: quarter turns about Y from +Z (Flager's model looks along +X). */
function facingOf(template: THREE.Object3D, nodes: Map<string, THREE.Object3D>): number {
  const at = (name: string) => {
    const p = new THREE.Vector3();
    for (let o = resolveTrackNode(nodes, name); o && o !== template; o = o.parent) p.applyMatrix4(o.matrix.compose(o.position, o.quaternion, o.scale));
    return p;
  };
  const left = at('L_Thigh').sub(at('R_Thigh'));
  return left.lengthSq() > 1e-8 ? Math.round(Math.atan2(-left.z, left.x) / (Math.PI / 2)) : 0;
}

/** A bone whose translation is real animation data rather than a baked rest-pose offset. */
function isRootBone(node: THREE.Object3D): boolean {
  if (/^(hips?|pelvis_root|boneroot|root)$/i.test(node.name)) return true;
  return node instanceof THREE.Bone && !(node.parent instanceof THREE.Bone);
}

/**
 * Hip-to-ankle length in rest pose (`L_Thigh` -> `L_Calf` -> `L_Foot` local offsets), used to
 * rescale hip translation when a clip moves between rigs of different stature.
 */
export function measureLegLength(template: THREE.Object3D): number | null {
  const byName = nodeIndex(template);
  let calf: THREE.Object3D | null = null;
  let foot: THREE.Object3D | null = null;
  for (const node of byName.values()) {
    if (!calf && /^l_?(calf|shin|lowerleg|leg01)$/i.test(node.name)) calf = node;
    if (!foot && /^l_?(foot|ankle)$/i.test(node.name)) foot = node;
  }
  if (!calf || !foot) return null;
  const len = calf.position.length() + foot.position.length();
  return len > 1e-4 ? len : null;
}

/**
 * Copies an AnimationClip between two rigs that share bone names (all CyberBlok characters are
 * Tripo 2.0 rigs: the same 78 bones), keeping the TARGET model's own proportions.
 *
 * Tripo clips carry rotation + translation + scale tracks for every bone, but measured against the
 * files: the scale tracks are a constant 1, and of 78 translation tracks only `Hip` actually moves —
 * the other 77 are constants equal to the SOURCE rest pose. Copying them wholesale (what this used
 * to do) therefore stamps the source skeleton's proportions onto the target: thighs, neck and
 * clavicles shift by up to 0.077 on a ~1.0-unit-tall rig. Dropping them is motion-lossless.
 * `Hip.position` is carried as a delta from the source rest pose, scaled by the leg-length ratio
 * so a taller rig bobs and crouches proportionally, and re-anchored on the target's rest pose.
 *
 * Rotations are carried the same way, as motion relative to the rest pose: every Tripo export
 * orients its bones differently (`BoneRoot` up to 166° apart, `Hip` 12°, `Pelvis` 46°, feet 18°
 * between Fagatka's two models), so copying local rotations verbatim tilted the pelvis, shifted the
 * leg joints and sank the feet up to 9 cm into the floor. Two models that look different ways are
 * turned the same way first, or a nod would come out as a tilt of the head.
 */
export function retargetClipTracks(
  srcClip: THREE.AnimationClip,
  srcTemplate: THREE.Object3D,
  dstTemplate: THREE.Object3D
): THREE.AnimationClip | null {
  const srcNodes = nodeIndex(srcTemplate);
  const dstNodes = nodeIndex(dstTemplate);
  const srcLeg = measureLegLength(srcTemplate);
  const dstLeg = measureLegLength(dstTemplate);
  const legRatio = srcLeg && dstLeg ? dstLeg / srcLeg : 1;
  const turn = ((facingOf(dstTemplate, dstNodes) - facingOf(srcTemplate, srcNodes)) * Math.PI) / 2;
  const turnOfFacing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn);
  const srcRest = restWorldQuaternions(srcTemplate);
  for (const q of srcRest.values()) q.premultiply(turnOfFacing);
  const dstRest = restWorldQuaternions(dstTemplate);
  const align = restPoseAlignment(srcTemplate, dstTemplate, srcNodes, turnOfFacing);
  const restOf = (rest: Map<THREE.Object3D, THREE.Quaternion>, node: THREE.Object3D | null) =>
    (node && rest.get(node)) ?? new THREE.Quaternion();
  // Target rest rotation turned onto the source's rest pose (A-pose arms on a T-pose rig).
  const alignedDstRest = (node: THREE.Object3D | null) =>
    ((node && align.get(node)) ?? new THREE.Quaternion()).clone().multiply(restOf(dstRest, node));

  const tracks: THREE.KeyframeTrack[] = [];
  const q = new THREE.Quaternion();
  const d = new THREE.Vector3();
  for (const track of srcClip.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx <= 0) continue;
    const property = track.name.slice(dotIdx + 1);
    const rawNode = track.name.slice(0, dotIdx);
    const dstNode = resolveTrackNode(dstNodes, rawNode);
    if (!dstNode) continue;

    if (property === 'scale') continue;
    const srcNode = resolveTrackNode(srcNodes, rawNode);
    // Parent frame of the source expressed in the target's parent frame (rest poses).
    const parentFix = srcNode
      ? alignedDstRest(dstNode.parent).invert().multiply(restOf(srcRest, srcNode.parent))
      : null;

    if (property === 'position') {
      if (!isRootBone(dstNode)) continue;
      const clone = track.clone();
      if (srcNode && parentFix) {
        const vals = clone.values;
        for (let i = 0; i + 2 < vals.length; i += 3) {
          d.set(vals[i], vals[i + 1], vals[i + 2]).sub(srcNode.position).applyQuaternion(parentFix);
          vals[i] = dstNode.position.x + d.x * legRatio;
          vals[i + 1] = dstNode.position.y + d.y * legRatio;
          vals[i + 2] = dstNode.position.z + d.z * legRatio;
        }
      }
      tracks.push(clone);
      continue;
    }

    if (property === 'quaternion' && srcNode && parentFix) {
      // Same pose, whatever each export's bone axes and rest pose are (A = rest alignment):
      // local_dst = (A·Rd)(parent)^-1 Rs(parent) * local_src * Rs(bone)^-1 (A·Rd)(bone).
      const selfFix = restOf(srcRest, srcNode).clone().invert().multiply(alignedDstRest(dstNode));
      const clone = track.clone();
      const vals = clone.values;
      for (let i = 0; i + 3 < vals.length; i += 4) {
        q.fromArray(vals, i).premultiply(parentFix).multiply(selfFix).normalize();
        q.toArray(vals, i);
      }
      tracks.push(clone);
      continue;
    }

    tracks.push(track.clone());
  }

  if (tracks.length === 0) return null;
  return new THREE.AnimationClip(srcClip.name, srcClip.duration, tracks);
}

/**
 * Retargets/grafts a matching AnimationClip (e.g. `run`) from one registered GLB slot
 * onto another slot sharing compatible skeleton bone names (e.g. Tripo 2.0 rigs).
 * Only tracks whose target bone/node exists on the destination skeleton are copied.
 */
export function graftAnimationClipBetweenSlots(
  sourceSlot: GlbTargetSlot,
  targetSlot: GlbTargetSlot,
  clipPattern: RegExp
): boolean {
  const source = slotEntries.get(sourceSlot);
  const target = slotEntries.get(targetSlot);
  if (!source || !target) return false;

  // Skip if target already has a clip matching this pattern
  if (target.animations.some((c) => clipPattern.test(c.name))) {
    return false;
  }

  const srcClip = source.animations.find((c) => clipPattern.test(c.name));
  if (!srcClip) return false;

  const graftedClip = retargetClipTracks(srcClip, source.template, target.template);
  if (!graftedClip || graftedClip.tracks.length < 10) {
    return false;
  }

  target.animations = [...target.animations, graftedClip];
  // A grafted mocap walk replaces the IK-baked one, exactly as if the model had shipped with it.
  if (target.gait) refreshAuthoredWalk(target.gait, target.template, target.animations);
  target.hasAnimations = target.animations.length > 0;
  target.animationCount = target.animations.length;
  target.animationNames = target.animations.map((c, idx) => c.name || `Klip ${idx + 1}`);
  bumpVersion(targetSlot);
  return true;
}

/**
 * Adds seated versions of gestures already on a slot (`look_around` -> `sit_look_around`): the
 * gesture drives the torso and arms while the pelvis and legs stay in `basePose`. Returns the
 * names of the clips that were created (gestures missing on the slot are skipped).
 */
export function addSeatedGestureComposites(
  slot: GlbTargetSlot,
  basePose: string,
  gestures: readonly string[],
  prefix = 'sit_'
): string[] {
  const entry = slotEntries.get(slot);
  if (!entry) return [];
  const base = entry.animations.find((c) => c.name === basePose);
  const rig = base ? resolveHumanoidRig(entry.template) : null;
  if (!base || !rig) return [];
  const created: string[] = [];
  for (const name of gestures) {
    const composedName = `${prefix}${name}`;
    if (entry.animations.some((c) => c.name === composedName)) {
      created.push(composedName);
      continue;
    }
    const gesture = entry.animations.find((c) => c.name === name);
    if (!gesture) continue;
    entry.animations = [...entry.animations, composeUpperBodyClip(gesture, base, rig, composedName)];
    created.push(composedName);
  }
  entry.hasAnimations = entry.animations.length > 0;
  entry.animationCount = entry.animations.length;
  entry.animationNames = entry.animations.map((c, idx) => c.name || `Klip ${idx + 1}`);
  bumpVersion(slot);
  return created;
}

/**
 * Bakes conversation gestures (`radio_listen`, ...) for a slot over its idle `basePose`, see
 * dialogueGestureClips.ts. Returns the names of the clips now on the slot.
 */
export async function addBakedGestureClips(
  slot: GlbTargetSlot,
  basePose: string,
  names: readonly BakedGestureClip[],
  options: {
    /** Clip name prefix (`sit_` for gestures over a seated base). */
    prefix?: string;
    /** Awaited between two clips, so baking a character never blocks a frame for long. */
    pause?: () => Promise<void>;
  } = {}
): Promise<string[]> {
  const prefix = options.prefix ?? '';
  const entry = slotEntries.get(slot);
  if (!entry) return [];
  const base = entry.animations.find((c) => c.name === basePose);
  const rig = base ? resolveHumanoidRig(entry.template) : null;
  if (!base || !rig) return [];
  const baked: THREE.AnimationClip[] = [];
  for (const name of names) {
    if (entry.animations.some((c) => c.name === `${prefix}${name}`)) continue;
    baked.push(...bakeDialogueGestureClips(entry.template, rig, base, [name], prefix));
    if (options.pause) await options.pause();
  }
  // Another model may have taken the slot while this one was being baked.
  if (slotEntries.get(slot) !== entry) return [];
  if (baked.length > 0) {
    entry.animations = [...entry.animations, ...baked];
    entry.hasAnimations = entry.animations.length > 0;
    entry.animationCount = entry.animations.length;
    entry.animationNames = entry.animations.map((c, idx) => c.name || `Klip ${idx + 1}`);
    bumpVersion(slot);
  }
  return names.map((n) => `${prefix}${n}`).filter((n) => entry.animations.some((c) => c.name === n));
}

/** Bakes her putting her hands on her hips (`hands_on_hips`) over the relaxed stand, see handsOnHips.ts. */
export function addHandsOnHipsClip(slot: GlbTargetSlot): boolean {
  return addBakedClip(slot, HANDS_ON_HIPS_CLIP, CALM_STAND_CLIP, bakeHandsOnHipsClip);
}

/** Bakes the relaxed stand (`stand_calm`, `look_calm`) from a slot's mocap `look_around`, see calmStand.ts. Returns true once it is on the slot. */
export function addCalmStandClips(slot: GlbTargetSlot, from: string): boolean {
  return addBakedClip(slot, CALM_STAND_CLIP, from, bakeCalmStandClip) && addBakedClip(slot, CALM_LOOK_CLIP, from, bakeCalmLookClip);
}

/**
 * Bakes the living stand (`idle_live`: breathing, a wandering gaze) over a slot's idle `basePose`,
 * see livingIdle.ts. Returns true once the clip is on the slot.
 */
export function addLivingIdleClip(slot: GlbTargetSlot, basePose: string): boolean {
  return addBakedClip(slot, LIVING_IDLE_CLIP, basePose, bakeLivingIdleClip);
}

function addBakedClip(
  slot: GlbTargetSlot,
  name: string,
  from: string,
  bake: (model: THREE.Object3D, rig: HumanoidRig, base: THREE.AnimationClip) => THREE.AnimationClip
): boolean {
  const entry = slotEntries.get(slot);
  if (!entry) return false;
  if (entry.animations.some((c) => c.name === name)) return true;
  const base = entry.animations.find((c) => c.name === from);
  const rig = base ? resolveHumanoidRig(entry.template) : null;
  if (!base || !rig) return false;
  entry.animations = [...entry.animations, bake(entry.template, rig, base)];
  entry.hasAnimations = true;
  entry.animationCount = entry.animations.length;
  entry.animationNames = entry.animations.map((c, idx) => c.name || `Klip ${idx + 1}`);
  bumpVersion(slot);
  return true;
}

/**
 * Bakes Fagatka's run (`run_live`) from the mocap `run` on a slot, see livingRun.ts, and hands it to
 * the slot's gait in place of the IK-baked jog. A model that ships its own `run_live` uses that one
 * as it is. Returns true once the run is on the slot.
 */
export function addLivingRunClip(slot: GlbTargetSlot): boolean {
  const entry = slotEntries.get(slot);
  if (!entry?.gait) return false;
  if (entry.gait.authoredRun) return true;
  const rig = resolveHumanoidRig(entry.template);
  if (!rig) return false;
  const own = entry.animations.find((c) => c.name === LIVING_RUN_CLIP);
  if (own) {
    entry.gait.authoredRun = measureLocomotionClip(entry.template, rig, own);
  } else {
    const base = entry.animations.find((c) => /\brun\b/i.test(c.name));
    const mocap = base ? measureLocomotionClip(entry.template, rig, base) : null;
    if (!base || !mocap?.fromRootMotion) return false;
    const run = bakeLivingRunClip(entry.template, rig, base, mocap);
    const easy = bakeLivingRunClip(entry.template, rig, base, mocap, { name: EASY_RUN_CLIP, step: EASY_RUN_STEP });
    entry.gait.authoredRun = measureLocomotionClip(entry.template, rig, run, mocap.strideLength);
    entry.gait.authoredEasyRun = measureLocomotionClip(entry.template, rig, easy, mocap.strideLength * EASY_RUN_STEP);
    entry.animations = [...entry.animations, run, easy];
    entry.animationCount = entry.animations.length;
    entry.animationNames = entry.animations.map((c, idx) => c.name || `Klip ${idx + 1}`);
  }
  if (!entry.gait.authoredRun) return false;
  bumpVersion(slot);
  return true;
}

/**
 * Bakes Fagatka's walk (`walk_live` and the short-stepped `walk_easy`, see livingWalk.ts) and the
 * body of her turns (livingTurns.ts) from the mocap `walk` on a slot. A model that ships clips of
 * those names keeps its own. Returns true once the walk is on the slot.
 */
export function addLivingWalkClips(slot: GlbTargetSlot): boolean {
  const entry = slotEntries.get(slot);
  if (!entry?.gait) return false;
  if (entry.gait.livingWalk) return true;
  const rig = resolveHumanoidRig(entry.template);
  const mocap = entry.gait.authoredWalk;
  const base = entry.animations.find((c) => c.name === mocap?.clipName);
  if (!rig || !mocap || !base) return false;
  const { template } = entry;
  const added: THREE.AnimationClip[] = [];
  const add = (clip: THREE.AnimationClip) => {
    const own = entry.animations.find((c) => c.name === clip.name);
    if (!own) added.push(clip);
    return own ?? clip;
  };
  const measured = (name: string, step: number) => {
    const clip = add(bakeLivingWalkClip(template, rig, base, mocap, { name, step }));
    return measureLocomotionClip(template, rig, clip, added.includes(clip) ? mocap.strideLength * step : undefined);
  };
  entry.gait.livingWalk = measured(LIVING_WALK_CLIP, LIVING_WALK_STEP);
  entry.gait.livingEasyWalk = measured(EASY_WALK_CLIP, EASY_WALK_STEP);
  bakeLivingTurnClips(template, rig, base, mocap).forEach(add);
  entry.animations = [...entry.animations, ...added];
  entry.animationCount = entry.animations.length;
  entry.animationNames = entry.animations.map((c, idx) => c.name || `Klip ${idx + 1}`);
  bumpVersion(slot);
  return entry.gait.livingWalk !== null;
}

export function updateCustomGlbOptions(
  slot: GlbTargetSlot,
  patch: Partial<CustomGlbOptions>
): void {
  const entry = slotEntries.get(slot);
  if (!entry) return;
  if (typeof patch.scale === 'number') {
    entry.scale = THREE.MathUtils.clamp(patch.scale, 0.25, 4.0);
  }
  if (typeof patch.rotationYDeg === 'number') {
    entry.rotationYDeg = ((patch.rotationYDeg % 360) + 360) % 360;
  }
  if (typeof patch.applyCelShading === 'boolean') {
    entry.applyCelShading = patch.applyCelShading;
  }
  if (typeof patch.lockRootMotion === 'boolean') {
    entry.lockRootMotion = patch.lockRootMotion;
  }
  if (patch.animationMode) {
    entry.animationMode = patch.animationMode;
  }
  bumpVersion(slot);
}

export function clearCustomGlbSlot(slot: GlbTargetSlot): void {
  const existing = slotEntries.get(slot);
  if (!existing) return;
  disposeObject3DGeometryAndMaterials(existing.template);
  slotEntries.delete(slot);
  bumpVersion(slot);
}

export function clearAllCustomGlbSlots(): void {
  if (slotEntries.size === 0) return;
  slotEntries.forEach((entry) => {
    disposeObject3DGeometryAndMaterials(entry.template);
  });
  slotEntries.clear();
  bumpVersion();
}

export interface InstantiatedGlb {
  root: THREE.Group;
  /** The cloned GLB scene inside `root`: the object its bones (and any extra mixer) bind to. */
  model: THREE.Object3D;
  animator?: CustomGlbAnimator;
  footprintRadius: number;
  height: number;
}

/**
 * Clones a registered custom GLB template using SkeletonUtils.clone (safe for both static and rigged/skinned models),
 * auto-normalizes its scale to match the target slot height, centers it on X/Z, rests its base cleanly on y = 0,
 * optionally applies CyberBlok's neo-noir cel-shading, strips horizontal root motion (In-Place),
 * and sets up smart Idle/Walk animation control.
 */
export interface CustomGlbInstanceOverrides {
  /** Clip looped as the resting animation for this instance only. */
  baseClip?: string;
  /** Idle breakers for this instance; `null` disables the slot's gestures. */
  ambientGestures?: AmbientGestureOptions | null;
}

export function instantiateCustomGlb(
  slot: GlbTargetSlot,
  /** Needed only for cel-shaded slots; scenes without a texture bank (the shooter) pass null. */
  tex: TextureBank | null,
  overrideTargetHeight?: number,
  overrides: CustomGlbInstanceOverrides = {}
): InstantiatedGlb | null {
  slotUsageRecorder?.add(slot);
  const entry = slotEntries.get(slot);
  if (!entry) return null;

  const descriptor = getSlotDescriptor(slot);
  const targetHeight = (overrideTargetHeight ?? descriptor.defaultHeight) * entry.scale;

  const cloned = SkeletonUtils.clone(entry.template) as THREE.Group;

  // Ensure cloned meshes cast/receive shadows cleanly, disable frustum culling on SkinnedMesh,
  // and clone materials so cel-shading toggles never mutate the cached template.
  cloned.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sm = obj as THREE.SkinnedMesh;
      sm.frustumCulled = false;
      sm.skeleton?.pose();
    }
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => m.clone());
      } else if (mesh.material) {
        mesh.material = mesh.material.clone();
      }
      if (!entry.applyCelShading) {
        mesh.userData.keepStandardPBR = true;
        mesh.userData.celStyled = true;
      } else {
        delete mesh.userData.celStyled;
        delete mesh.userData.keepStandardPBR;
      }
    }
  });

  // Compute unscaled bounding box to normalize height and ground base at y = 0
  cloned.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(cloned);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);

  const safeHeight = rawSize.y > 0.0001 ? rawSize.y : Math.max(rawSize.x, rawSize.z, 1);
  const scaleFactor = targetHeight / safeHeight;

  const pivot = new THREE.Group();
  pivot.name = `CustomGLB_Instance_${slot}`;

  const inner = new THREE.Group();
  inner.scale.setScalar(scaleFactor);
  inner.position.set(
    -rawCenter.x * scaleFactor,
    -rawBox.min.y * scaleFactor,
    -rawCenter.z * scaleFactor
  );
  inner.add(cloned);

  const rotWrapper = new THREE.Group();
  rotWrapper.rotation.y = THREE.MathUtils.degToRad(entry.rotationYDeg);
  rotWrapper.add(inner);
  pivot.add(rotWrapper);

  if (entry.applyCelShading && tex) {
    applyToonAndOutlines(rotWrapper, tex.toonGradient, descriptor.celMode);
  }

  // Update world matrices after placement so createInPlaceClip reads exact parent orientations
  pivot.updateMatrixWorld(true);
  const animator = buildAnimator(
    slot,
    cloned,
    entry.animations,
    entry.lockRootMotion,
    entry.animationMode,
    entry.gait,
    scaleFactor,
    {
      baseClip: overrides.baseClip ?? entry.baseClip,
      ambientGestures:
        overrides.ambientGestures === null
          ? undefined
          : overrides.ambientGestures ?? entry.ambientGestures,
    }
  );

  const finalWidth = Math.max(rawSize.x * scaleFactor, rawSize.z * scaleFactor, 0.5);
  const footprintRadius = THREE.MathUtils.clamp(finalWidth * 0.42, 0.34, 1.35);

  return {
    root: pivot,
    model: cloned,
    animator,
    footprintRadius,
    height: targetHeight,
  };
}

/**
 * A slot's clip by exact name, made in place for `model` (an instance's `model`) when the slot
 * locks root motion, for callers that drive their own mixer (the prologue cutscene).
 */
export function getCustomGlbClip(
  slot: GlbTargetSlot,
  name: string,
  model: THREE.Object3D
): THREE.AnimationClip | null {
  const entry = slotEntries.get(slot);
  const clip = entry?.animations.find((c) => c.name === name);
  if (!entry || !clip) return null;
  return entry.lockRootMotion ? createInPlaceClip(clip, model) : clip;
}
