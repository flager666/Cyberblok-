/** The people of the game with every movement the old game gives them, loaded in Node as `preloadBundledGlbModels` does. */
import { BUNDLED_GLB_ASSETS } from '../../src/three/bundledGlbLoader';
import {
  addBakedGestureClips, addCalmStandClips, addHandsOnHipsClip, addLivingIdleClip, addLivingRunClip, addLivingWalkClips, addSeatedGestureComposites,
  graftAnimationClipBetweenSlots, isPlayerSlot, registerCustomGlbFromBuffer, type GlbTargetSlot,
} from '../../src/three/customGlbRegistry';
import { modelBuffer, PLAYERS } from '../../src/three/playerTestKit';

export const CAST = ['player', 'player_underwear', 'hologram', 'npc', 'passer_girl', 'npc_melci', 'jasnowidz', 'flager', 'cyber_goat'] as const satisfies readonly GlbTargetSlot[];
const FROM_KONDZIO = ['agree', 'fold_arms', 'frustrated_02', 'clap'];

export const fileOf = (slot: GlbTargetSlot) => BUNDLED_GLB_ASSETS.find((a) => a.slot === slot)!.fileName;

export async function loadCast(slots: readonly GlbTargetSlot[] = CAST): Promise<void> {
  (globalThis as { self?: unknown }).self ??= globalThis;
  for (const slot of slots) {
    const a = BUNDLED_GLB_ASSETS.find((x) => x.slot === slot)!;
    await registerCustomGlbFromBuffer(slot, 'export', a.fileName, modelBuffer(a.fileName), { ...a.options, applyCelShading: false });
    if (slot === 'hologram' || isPlayerSlot(slot)) {
      for (const her of PLAYERS) {
        graftAnimationClipBetweenSlots('hologram', her, /\brun\b/i);
        for (const clip of FROM_KONDZIO) graftAnimationClipBetweenSlots('hologram', her, new RegExp(`^${clip}$`));
        addLivingRunClip(her);
      }
    }
    for (const g of a.graftClips ?? []) for (const clip of g.clips) graftAnimationClipBetweenSlots(g.from, slot, new RegExp(`^${clip}$`));
    if (isPlayerSlot(slot)) addLivingWalkClips(slot);
    if (a.seatedGestures) addSeatedGestureComposites(slot, a.seatedGestures.basePose, a.seatedGestures.clips);
    if (a.calmStandFrom && addCalmStandClips(slot, a.calmStandFrom)) addHandsOnHipsClip(slot);
    if (a.livingIdleOver) addLivingIdleClip(slot, a.livingIdleOver);
    for (const set of a.bakedGestures ?? []) await addBakedGestureClips(slot, set.basePose, set.clips, { prefix: set.prefix });
  }
}
