import test from 'node:test';
import assert from 'node:assert/strict';
import { preloadBundledGlbModels } from './bundledGlbLoader';
import { getCustomGlbSlotSummary } from './customGlbRegistry';
import { modelBuffer, PLAYERS } from './playerTestKit';

test('bundledGlbLoader: both of her models end up with the baked walk, run and turns', async () => {
  (globalThis as { self?: unknown }).self ??= globalThis;
  const files = ['fagatka.glb', 'fagatka_rano.glb', 'kondzio.glb'];
  const { fetch } = globalThis;
  const { warn } = console;
  console.warn = () => {};
  globalThis.fetch = (async (url: string) => {
    const file = files.find((f) => url.endsWith(`/${f}`));
    return file ? new Response(modelBuffer(file)) : new Response(null, { status: 404 });
  }) as typeof globalThis.fetch;
  try {
    await preloadBundledGlbModels();
  } finally {
    globalThis.fetch = fetch;
    console.warn = warn;
  }
  for (const slot of PLAYERS) {
    const names = getCustomGlbSlotSummary(slot)!.animationNames;
    for (const clip of ['walk_live', 'walk_easy', 'turn_l', 'turn_r', 'pivot_l', 'pivot_r', 'run_live', 'run_easy', 'idle_live']) {
      assert.ok(names.includes(clip), `${slot} has no ${clip}`);
    }
  }
});
