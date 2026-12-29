import type { ActNumber, MapId, StoryFlags } from './types';

/**
 * How Fagatka carries herself at this point of the story. Looks only: she is as fast and answers
 * the controls as quickly in every one of them (see motionMatching.ts and playerReactions.ts).
 *
 * - `free`: her usual walk;
 * - `sleepy`: just out of bed, shoulders down, feet that do not want to;
 * - `wary`: places where nobody should see her: hands close, soft feet, glances to both sides;
 * - `bold`: she knows by now what she is worth: chest up, long and easy steps.
 */
export type Manner = 'free' | 'sleepy' | 'wary' | 'bold';

const NOT_HER_PLACES: ReadonlySet<MapId> = new Set<MapId>(['basement', 'server_room', 'alley', 'danek_den']);
/** From this act on nothing down there scares her any more. */
const SURE_FROM: ActNumber = 4;

export function mannerOf(act: ActNumber, map: MapId, flags: Pick<StoryFlags, 'tookJacket' | 'nuggetsyDebuff'>): Manner {
  // Worn out she has a walk of her own, whatever she feels like.
  if (flags.nuggetsyDebuff) return 'free';
  if (act >= SURE_FROM) return 'bold';
  if (NOT_HER_PLACES.has(map)) return 'wary';
  if (act === 1 && map === 'capsule' && !flags.tookJacket) return 'sleepy';
  return 'free';
}
