import { BAKED_GESTURE_CLIPS, TALK_GESTURE_CLIPS, type BakedGestureClip } from './dialogueGestureClips';
import { CALM_LOOK_CLIP, CALM_STAND_CLIP } from './calmStand';
import { HANDS_ON_HIPS_CLIP } from './handsOnHips';
import { LIVING_IDLE_CLIP } from './livingIdle';
import {
  addBakedGestureClips,
  addCalmStandClips,
  addHandsOnHipsClip,
  addLivingIdleClip,
  addLivingRunClip,
  addLivingWalkClips,
  addSeatedGestureComposites,
  graftAnimationClipBetweenSlots,
  hasCustomGlbSlot,
  isPlayerSlot,
  registerCustomGlbFromBuffer,
  type CustomGlbOptions,
  type GlbTargetSlot,
} from './customGlbRegistry';
import { loadMotionLibrary } from './motionLibrary';
import { CITY_MODEL_SLOTS } from './cityModels';
import { STORY_PROP_SLOTS } from './storyProps';

export interface BundledGlbAsset {
  slot: GlbTargetSlot;
  url: string;
  fileName: string;
  options: CustomGlbOptions;
  /**
   * Clips copied onto this model from slots loaded earlier in the list, by exact clip name.
   * All CyberBlok characters are Tripo 2.0 rigs (the same 78 bones); each export orients its bones
   * its own way, so motion is carried relative to the rest pose (see `retargetClipTracks`).
   */
  graftClips?: ReadonlyArray<{ from: GlbTargetSlot; clips: readonly string[] }>;
  /** Gestures re-composed over a seated base loop after grafting (`look_around` -> `sit_look_around`). */
  seatedGestures?: { basePose: string; clips: readonly string[] };
  /** Conversation gestures baked over an idle clip after grafting (see dialogueGestureClips.ts). */
  bakedGestures?: ReadonlyArray<{ basePose: string; clips: readonly BakedGestureClip[]; prefix?: string }>;
  /** Living stand (`idle_live`: breathing, wandering gaze) baked over this idle (see livingIdle.ts). */
  livingIdleOver?: string;
  /** A relaxed stand (`stand_calm`) and `look_calm` baked from this mocap; the two above and `hands_on_hips` go over the stand. */
  calmStandFrom?: string;
}

/** At ease, not in the thrust-out pose of her mocap `wait` (see calmStand.ts). */
const FAGATKA_STANDS = { calmStandFrom: 'look_around', livingIdleOver: CALM_STAND_CLIP } as const;

/** Fagatka's conversation gestures: touching the implant earpiece and the temple, talking hands. */
const FAGATKA_GESTURES = [{ basePose: CALM_STAND_CLIP, clips: BAKED_GESTURE_CLIPS }] as const;

/** Kondzio's mocap gestures Fagatka's file lacks; copied once his model is in (he loads later). */
const KONDZIO_CLIPS_FOR_FAGATKA = ['agree', 'fold_arms', 'frustrated_02', 'clap'] as const;

/**
 * Bundled 3D .glb assets imported from public/models/ so they load offline
 * both in web builds and inside the Capacitor Android WebView APK.
 * Order puts the player character and Capsule 4A props first for fast first paint.
 */
export const BUNDLED_GLB_ASSETS: readonly BundledGlbAsset[] = [
  {
    slot: 'player',
    url: './models/fagatka.glb',
    fileName: 'fagatka.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'auto',
      // Stands in the baked living idle, not the mocap `wait` (a pose, head locked, no breathing).
      baseClip: LIVING_IDLE_CLIP,
      // Looks around or puts her hands on her hips after standing a while (never in a conversation: the viewport marks it busy).
      ambientGestures: { clips: [CALM_LOOK_CLIP, HANDS_ON_HIPS_CLIP], minDelaySec: 14, maxDelaySec: 24 },
    },
    bakedGestures: FAGATKA_GESTURES,
    ...FAGATKA_STANDS,
  },
  {
    // Fagatka in underwear: the game opens with her (prologue and Capsule 4A until she takes
    // the jacket). Same Tripo 2.0 rig as fagatka.glb, which ships only `clap`, so the
    // locomotion and gesture clips come from the dressed model (and `run` from kondzio.glb).
    slot: 'player_underwear',
    url: './models/fagatka_rano.glb',
    fileName: 'fagatka_rano.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'auto',
      // Stands in the baked living idle, not the mocap `wait` (a pose, head locked, no breathing).
      baseClip: LIVING_IDLE_CLIP,
      // Looks around or puts her hands on her hips after standing a while (never in a conversation: the viewport marks it busy).
      ambientGestures: { clips: [CALM_LOOK_CLIP, HANDS_ON_HIPS_CLIP], minDelaySec: 14, maxDelaySec: 24 },
    },
    graftClips: [
      { from: 'player', clips: ['wait', 'walk', 'look_around', 'greet_03', 'angry_01', 'cry'] },
    ],
    bakedGestures: FAGATKA_GESTURES,
    ...FAGATKA_STANDS,
  },
  {
    slot: 'bed',
    url: './models/bed.glb',
    fileName: 'bed.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'camera',
    url: './models/camera.glb',
    fileName: 'camera.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'floor_vent',
    url: './models/floor_vent.glb',
    fileName: 'floor_vent.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'hologram',
    url: './models/kondzio.glb',
    fileName: 'kondzio.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'loop',
    },
    graftClips: [{ from: 'player', clips: ['greet_03', 'angry_01'] }],
    bakedGestures: [{ basePose: 'idle', clips: TALK_GESTURE_CLIPS }],
  },
  {
    slot: 'door',
    url: './models/door_iron.glb',
    fileName: 'door_iron.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'npc',
    url: './models/sasiad.glb',
    fileName: 'sasiad.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'loop',
    },
    graftClips: [
      { from: 'player', clips: ['greet_03'] },
      { from: 'hologram', clips: ['look_around', 'fold_arms', 'clap'] },
    ],
    bakedGestures: [{ basePose: 'wait', clips: TALK_GESTURE_CLIPS }],
  },
  {
    slot: 'passer_girl',
    url: './models/passer_girl.glb',
    fileName: 'passer_girl.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'loop',
    },
    // her file has no clips; she walks by the recordings, over this stand
    graftClips: [{ from: 'npc', clips: ['wait'] }],
  },
  {
    slot: 'vending',
    url: './models/vending.glb',
    fileName: 'vending.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  // Tripo props of the basement: their fronts face +X
  {
    slot: 'old_router',
    url: './models/old_router.glb',
    fileName: 'old_router.glb',
    options: {
      scale: 1,
      rotationYDeg: -90,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'boiler',
    url: './models/boiler.glb',
    fileName: 'boiler.glb',
    options: {
      scale: 1,
      rotationYDeg: -90,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'hazmat_drums',
    url: './models/hazmat_drums.glb',
    fileName: 'hazmat_drums.glb',
    options: {
      scale: 1,
      rotationYDeg: -90,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'storage_rack',
    url: './models/storage_rack.glb',
    fileName: 'storage_rack.glb',
    options: {
      scale: 1,
      rotationYDeg: -90,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'fuse_box',
    url: './models/fuse_box.glb',
    fileName: 'fuse_box.glb',
    options: {
      scale: 1,
      rotationYDeg: -90,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  // The story's props, also Tripo (see storyProps.ts)
  ...CITY_MODEL_SLOTS.map((slot): BundledGlbAsset => ({
    slot,
    url: `./models/${slot}.glb`,
    fileName: `${slot}.glb`,
    options: { scale: 1, rotationYDeg: 0, applyCelShading: false, lockRootMotion: true, animationMode: 'paused' },
  })),
  ...STORY_PROP_SLOTS.map((slot): BundledGlbAsset => ({
    slot,
    url: `./models/${slot}.glb`,
    fileName: `${slot}.glb`,
    options: {
      scale: 1,
      rotationYDeg: -90,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  })),
  {
    slot: 'crypto_miner',
    url: './models/crypto_miner.glb',
    fileName: 'crypto_miner.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'kartofel_scrap',
    url: './models/usb_potato.glb',
    fileName: 'usb_potato.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'npc_melci',
    url: './models/melci.glb',
    fileName: 'melci.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'loop',
    },
    graftClips: [
      { from: 'hologram', clips: ['idle', 'agree', 'look_around', 'frustrated_02'] },
      { from: 'player', clips: ['greet_03'] },
    ],
    // Her own stand has crossed arms: the talking hands come out of a plain one.
    bakedGestures: [{ basePose: 'idle', clips: TALK_GESTURE_CLIPS }],
  },
  {
    slot: 'streetlamp',
    url: './models/streetlamp.glb',
    fileName: 'streetlamp.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'ewaste_pile',
    url: './models/ewaste_pile.glb',
    fileName: 'ewaste_pile.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'street_junction',
    url: './models/street_junction.glb',
    fileName: 'street_junction.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'shed_door',
    url: './models/industrial_shed.glb',
    fileName: 'industrial_shed.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    // Danek Jasnowidz (Dysk Google / 3d): sits cross-legged on the mattress in his den (Level -2).
    // The file ships a single stiff clip (`wait.001`: head moves 0.1 deg, fingers 0 deg), so the
    // whole performance is grafted from Kondzio and Fagatka. Must stay AFTER both of them: loading
    // is sequential and the graft needs the source slots registered.
    slot: 'jasnowidz',
    url: './models/jasnowidz.glb',
    fileName: 'jasnowidz.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'loop',
      // Baked from the rig: tailor sitting and the slumped trance of the vision stages. Not the
      // model's own `wait.001`, which the idle-name heuristic would otherwise pick.
      proceduralPoses: ['sit_cross', 'sit_trance'],
      baseClip: 'sit_cross',
      ambientGestures: {
        clips: ['sit_look_around', 'sit_fold_arms', 'sit_agree', 'sit_frustrated_02'],
        minDelaySec: 12,
        maxDelaySec: 22,
      },
      // No procedural gait: the grafted mocap `walk`/`run` beat a baked IK cycle, and baking two
      // cycles at startup would be pure cost for a character that stands still.
    },
    graftClips: [
      {
        from: 'hologram',
        clips: ['idle', 'look_around', 'fold_arms', 'agree', 'clap', 'frustrated_02', 'run'],
      },
      { from: 'player', clips: ['greet_03', 'angry_01', 'walk'] },
    ],
    seatedGestures: {
      basePose: 'sit_cross',
      clips: ['look_around', 'fold_arms', 'agree', 'frustrated_02', 'clap', 'greet_03', 'angry_01'],
    },
    bakedGestures: [{ basePose: 'sit_cross', clips: TALK_GESTURE_CLIPS, prefix: 'sit_' }],
  },
  {
    // Flager in the swivel chair at the desk in the server room. The model has no visor: that one, and
    // the cigarette, belong to the story (flagerFace.ts). After Danek, for the same reason as Danek.
    slot: 'flager',
    url: './models/flager.glb',
    fileName: 'flager.glb',
    options: {
      scale: 1,
      rotationYDeg: -90,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'loop',
      proceduralPoses: ['sit_desk', 'sit_rest'],
      baseClip: 'sit_desk',
      ambientGestures: { clips: ['sit_look_around'], minDelaySec: 14, maxDelaySec: 26 },
    },
    graftClips: [
      { from: 'hologram', clips: ['idle', 'look_around', 'fold_arms', 'agree', 'clap', 'frustrated_02'] },
      { from: 'player', clips: ['greet_03', 'angry_01', 'walk'] },
    ],
    seatedGestures: {
      basePose: 'sit_desk',
      clips: ['look_around', 'fold_arms', 'agree', 'frustrated_02', 'clap', 'greet_03', 'angry_01'],
    },
    bakedGestures: [{ basePose: 'sit_desk', clips: TALK_GESTURE_CLIPS, prefix: 'sit_' }],
  },
  {
    slot: 'cyber_goat',
    url: './models/cyber_goat.glb',
    fileName: 'cyber_goat.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'beer_cans',
    url: './models/beer_cans.glb',
    fileName: 'beer_cans.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  // Cyberspace shooter craft (statek_gracza / purple_spaceship / bombowiec, plus the
  // tank, square turret, cruiser and stage guardian made from the drawings). Last in the
  // list: the shooter comes late in the story, and its viewport swaps them in as they arrive.
  // PBR (no cel shading) to match the shooter's neon lighting.
  {
    slot: 'shmup_player',
    url: './models/shmup_player.glb',
    fileName: 'shmup_player.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: false,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'shmup_scout',
    url: './models/shmup_scout.glb',
    fileName: 'shmup_scout.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: false,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'shmup_carrier',
    url: './models/shmup_carrier.glb',
    fileName: 'shmup_carrier.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: false,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'shmup_interceptor',
    url: './models/shmup_interceptor.glb',
    fileName: 'shmup_interceptor.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: false,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'shmup_heavy',
    url: './models/shmup_heavy.glb',
    fileName: 'shmup_heavy.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: false,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'shmup_turret',
    url: './models/shmup_turret.glb',
    fileName: 'shmup_turret.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: false,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'shmup_bunker',
    url: './models/shmup_bunker.glb',
    fileName: 'shmup_bunker.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: false,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'shmup_battery',
    url: './models/shmup_battery.glb',
    fileName: 'shmup_battery.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: false,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'shmup_hunter',
    url: './models/shmup_hunter.glb',
    fileName: 'shmup_hunter.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: false,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'shmup_cruiser',
    url: './models/shmup_cruiser.glb',
    fileName: 'shmup_cruiser.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: false,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'shmup_guardian',
    url: './models/shmup_guardian.glb',
    fileName: 'shmup_guardian.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: false,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  // WITEK-OMEGA, the final boss: its viewport drives the mech's bones and walk clip itself.
  {
    slot: 'witek_ship',
    url: './models/witek_ship.glb',
    fileName: 'witek_ship.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: false,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
  {
    slot: 'witek_mech',
    url: './models/witek_mech.glb',
    fileName: 'witek_mech.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: false,
      lockRootMotion: true,
      animationMode: 'paused',
    },
  },
];

let preloadPromise: Promise<void> | null = null;
/** Slots the scene on screen asked for; the preloader fetches these before the rest. */
let prioritySlots = new Set<string>();

/** Called by a scene after it builds, so models it shows load ahead of ones it does not. */
export function prioritizeBundledGlbSlots(slots: Iterable<string>): void {
  prioritySlots = new Set(slots);
}

/**
 * Next asset to fetch: the first one the current scene wants, else the next in list order. An
 * asset that grafts clips from another slot still waiting in the queue yields to that source,
 * so the graft finds its clips.
 */
export function pickNextBundledAsset<
  T extends { slot: string; graftClips?: ReadonlyArray<{ from: string }> },
>(remaining: readonly T[], wanted: ReadonlySet<string>): T | undefined {
  let pick = remaining.find((a) => wanted.has(a.slot)) ?? remaining[0];
  for (let guard = 0; pick && guard < remaining.length; guard++) {
    const source = (pick.graftClips ?? [])
      .map((g) => remaining.find((a) => a.slot === g.from))
      .find((a): a is T => a !== undefined && a !== pick);
    if (!source) break;
    pick = source;
  }
  return pick;
}

function yieldToMain(ms = 24): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve();
      return;
    }
    window.setTimeout(resolve, ms);
  });
}

async function waitWhileHidden(): Promise<void> {
  if (typeof document === 'undefined' || !document.hidden) return;
  await new Promise<void>((resolve) => {
    const onVisible = () => {
      if (!document.hidden) {
        document.removeEventListener('visibilitychange', onVisible);
        resolve();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
  });
}

/**
 * Loads all bundled .glb models sequentially in the background with main-thread yields
 * so Android WebView avoids peak memory spikes and UI/touch stalls.
 */
export function preloadBundledGlbModels(): Promise<void> {
  if (preloadPromise) return preloadPromise;

  preloadPromise = (async () => {
    // Allow first paint and title interactions to settle before streaming 3D assets
    await yieldToMain(300);
    const remaining = [...BUNDLED_GLB_ASSETS];
    for (;;) {
      const asset = pickNextBundledAsset(remaining, prioritySlots);
      if (!asset) break;
      remaining.splice(remaining.indexOf(asset), 1);
      if (hasCustomGlbSlot(asset.slot)) continue;
      await waitWhileHidden();
      try {
        const res = await fetch(asset.url);
        if (!res.ok) {
          console.warn(`[bundledGlbLoader] HTTP ${res.status} loading ${asset.url}`);
          continue;
        }
        const buffer = await res.arrayBuffer();
        if (hasCustomGlbSlot(asset.slot)) continue;
        await registerCustomGlbFromBuffer(
          asset.slot,
          `bundled:${asset.fileName}`,
          asset.fileName,
          buffer,
          asset.options
        );
        if (asset.slot === 'hologram' || isPlayerSlot(asset.slot)) {
          // Share compatible Tripo 2.0 `run` clip from kondzio.glb onto both Fagatka models (79/80 matching bones)
          graftAnimationClipBetweenSlots('hologram', 'player', /\brun\b/i);
          graftAnimationClipBetweenSlots('hologram', 'player_underwear', /\brun\b/i);
          for (const clip of KONDZIO_CLIPS_FOR_FAGATKA) {
            for (const slot of ['player', 'player_underwear'] as const) {
              graftAnimationClipBetweenSlots('hologram', slot, new RegExp(`^${clip}$`));
            }
          }
          // Her run is baked from that mocap; until kondzio.glb is here the IK jog stands in.
          for (const slot of ['player', 'player_underwear'] as const) {
            if (addLivingRunClip(slot)) await yieldToMain(4);
          }
        }
        for (const graft of asset.graftClips ?? []) {
          for (const clipName of graft.clips) {
            graftAnimationClipBetweenSlots(
              graft.from,
              asset.slot,
              new RegExp(`^${clipName}$`)
            );
          }
        }
        // Her walk and turns are baked from the mocap walk, which one of her models borrows above.
        if (isPlayerSlot(asset.slot)) {
          // Until the recordings are here, and if they never come, the baked clips move her.
          void loadMotionLibrary();
          await yieldToMain(4);
          if (addLivingWalkClips(asset.slot)) await yieldToMain(4);
        }
        if (asset.seatedGestures) {
          addSeatedGestureComposites(asset.slot, asset.seatedGestures.basePose, asset.seatedGestures.clips);
        }
        if (asset.calmStandFrom && addCalmStandClips(asset.slot, asset.calmStandFrom)) addHandsOnHipsClip(asset.slot);
        if (asset.livingIdleOver) addLivingIdleClip(asset.slot, asset.livingIdleOver);
        for (const set of asset.bakedGestures ?? []) {
          await addBakedGestureClips(asset.slot, set.basePose, set.clips, {
            prefix: set.prefix,
            pause: () => yieldToMain(4),
          });
        }
      } catch (err) {
        console.warn(`[bundledGlbLoader] Failed to load ${asset.url}:`, err);
      }
      await yieldToMain(32);
    }
  })();

  return preloadPromise;
}
