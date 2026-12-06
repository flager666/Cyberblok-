import {
  graftAnimationClipBetweenSlots,
  hasCustomGlbSlot,
  registerCustomGlbFromBuffer,
  type CustomGlbOptions,
  type GlbTargetSlot,
} from './customGlbRegistry';

export interface BundledGlbAsset {
  slot: GlbTargetSlot;
  url: string;
  fileName: string;
  options: CustomGlbOptions;
}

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
    },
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
    slot: 'vent_stash',
    url: './models/vent_stash.glb',
    fileName: 'vent_stash.glb',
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
    // Jasnowidz (Dysk Google / 3d): rigged humanoid with a single idle clip, shown on the room's
    // preview pedestal next to Fagatka (the 'showcase' slot can be re-pointed from the Drive modal).
    slot: 'showcase',
    url: './models/jasnowidz.glb',
    fileName: 'jasnowidz.glb',
    options: {
      scale: 1,
      rotationYDeg: 0,
      applyCelShading: true,
      lockRootMotion: true,
      animationMode: 'loop',
    },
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
];

let preloadPromise: Promise<void> | null = null;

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
    for (const asset of BUNDLED_GLB_ASSETS) {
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
        if (asset.slot === 'hologram' || asset.slot === 'player') {
          // Share compatible Tripo 2.0 `run` clip from kondzio.glb onto fagatka.glb (79/80 matching bones)
          graftAnimationClipBetweenSlots('hologram', 'player', /\brun\b/i);
        }
      } catch (err) {
        console.warn(`[bundledGlbLoader] Failed to load ${asset.url}:`, err);
      }
      await yieldToMain(32);
    }
  })();

  return preloadPromise;
}
