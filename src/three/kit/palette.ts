import * as THREE from 'three';
import type { ActNumber, MapId, StoryFlags } from '../../game/types';

/**
 * One neon palette for every location (neon-noir: cold navy/teal base, one signature accent
 * per location, warm light only from visible bulbs). Kit LEDs (kit/props.ts), legacy dressing
 * emissives (environmentDressing.ts) and the world lighting rig all draw from here, so the same
 * "cyan" or "violet" is the same colour in every room.
 */
export const NEON = {
  cyan: 0x22d3ee,
  cyanSoft: 0x38bdf8,
  teal: 0x5eead4,
  magenta: 0xe24bff,
  violet: 0xa78bfa,
  violetDeep: 0xc084fc,
  amber: 0xffa524,
  amberSoft: 0xffb86c,
  red: 0xff2d2d,
  green: 0x4ade80,
  coldWhite: 0xd8f3ff,
} as const;

/** The only warm light in the world: a bare or caged incandescent bulb. */
export const WARM_BULB = 0xffcf8a;

export const BASE = {
  fog: 0x0a0f18,
  ambient: 0x1a2740,
  hemiSky: 0x2c4b6e,
  hemiGround: 0x080c14,
  /** cool, weak key light for underground interiors (no warm "sun" below ground) */
  interiorKey: 0xb4d4ec,
} as const;

/** UnrealBloomPass threshold used by the game viewport (emissive signs must exceed it to glow). */
export const BLOOM = { strength: 0.36, radius: 0.35, threshold: 1.08 } as const;

/** Emissive strength of hand-lettered neon signs: above the bloom threshold, so they glow. */
export const NEON_SIGN_EMISSIVE = 1.6;

export interface LocationLook {
  fogHex: number;
  fogDensity: number;
  envIntensity: number;
  ambient: { color: number; intensity: number };
  hemi: { sky: number; ground: number; intensity: number };
  key: { color: number; intensity: number };
  /** ceiling tube colours, one per fixture (wraps around) */
  tubes: number[];
  /** the location's signature neon accent */
  accent: number;
  /** glowing cable trench / fibre tray colour */
  trench: number;
  /** emissive strength of neon-reflecting puddles */
  puddleEmissive: number;
}

const mix = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

/** Interior defaults: cool fill, contrast from tubes and accents rather than from fill light. */
function interior(accent: number, tubes: number[], trench: number, fogHex: number = BASE.fog): LocationLook {
  return {
    fogHex,
    fogDensity: 0.03,
    envIntensity: 0.78,
    ambient: { color: BASE.ambient, intensity: 0.8 },
    hemi: { sky: mix(BASE.hemiSky, accent, 0.22), ground: BASE.hemiGround, intensity: 0.85 },
    key: { color: BASE.interiorKey, intensity: 1.0 },
    tubes,
    accent,
    trench,
    puddleEmissive: 0.18,
  };
}

export function getLocationLook(
  mapId: MapId,
  act: ActNumber,
  flags: Partial<StoryFlags>
): LocationLook {
  switch (mapId) {
    case 'capsule':
      return interior(
        NEON.cyan,
        [NEON.teal],
        NEON.cyanSoft,
        act === 2 && flags.kondzioArrived ? 0x0b0816 : BASE.fog
      );
    case 'corridor':
      // one green-tinted tube (failing starter), the rest cold-white fluorescent
      return interior(NEON.green, [NEON.green, NEON.coldWhite, NEON.coldWhite], NEON.cyanSoft, 0x09100f);
    case 'basement':
      return interior(NEON.amber, [NEON.amberSoft], NEON.amber, 0x0b0d12);
    case 'danek_den':
      return interior(NEON.violet, [NEON.violetDeep], NEON.violet, 0x0c0812);
    case 'shed':
      return {
        ...interior(NEON.red, [NEON.coldWhite], NEON.cyanSoft, 0x080c14),
        fogDensity: 0.034,
      };
    case 'street':
      return {
        fogHex: BASE.fog,
        fogDensity: 0.024,
        envIntensity: 0.5,
        ambient: { color: BASE.ambient, intensity: 0.65 },
        hemi: { sky: 0x2c2b59, ground: BASE.hemiGround, intensity: 0.8 },
        key: { color: 0x8ec5fc, intensity: 1.05 },
        tubes: [NEON.cyanSoft],
        accent: NEON.cyan,
        trench: NEON.cyanSoft,
        puddleEmissive: 0.32,
      };
    case 'alley':
      return {
        fogHex: 0x080914,
        fogDensity: 0.032,
        envIntensity: 0.55,
        ambient: { color: BASE.ambient, intensity: 0.6 },
        hemi: { sky: 0x2e1554, ground: 0x05030b, intensity: 0.7 },
        key: { color: NEON.violet, intensity: 0.8 },
        tubes: [NEON.violet],
        accent: NEON.violet,
        trench: NEON.violet,
        puddleEmissive: 0.44,
      };
    case 'server_room': {
      // Acts IV–V keep their authored alarm / cryo / radio-silence looks
      const act5 = act === 5;
      const tubes = act5
        ? [0xdc2626]
        : flags.serverCooled
          ? [NEON.cyanSoft]
          : [0xef4444];
      return {
        fogHex: act5 ? (flags.sharedLastCig ? 0x080408 : 0x15060a) : flags.thermalCrisisActive ? 0x130808 : BASE.fog,
        fogDensity: 0.03,
        envIntensity: 0.85,
        ambient: { color: BASE.ambient, intensity: 0.8 },
        hemi: {
          sky: act5 ? 0x6b1616 : flags.thermalCrisisActive ? 0x5c2e22 : BASE.hemiSky,
          ground: BASE.hemiGround,
          intensity: 0.85,
        },
        key: { color: act5 ? 0xf87171 : flags.thermalCrisisActive ? 0xffa07a : 0xffe4cc, intensity: 1.15 },
        tubes,
        accent: tubes[0],
        trench: act5 ? 0xdc2626 : flags.thermalCrisisActive ? 0xea580c : NEON.cyanSoft,
        puddleEmissive: 0.26,
      };
    }
    default:
      return interior(NEON.cyan, [NEON.teal], NEON.cyanSoft);
  }
}

/** Locations of Acts I and II (the ones held to the shared look). */
export const ACT12_LOCATIONS: readonly MapId[] = [
  'capsule',
  'corridor',
  'basement',
  'danek_den',
  'shed',
  'street',
  'alley',
];
