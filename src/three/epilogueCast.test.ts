import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadCast } from '../../scripts/godot/cast';
import { EPILOGUE_BEATS } from '../game/epilogue';
import { getCustomGlbClip, instantiateCustomGlb } from './customGlbRegistry';
import { bakeEpilogueClips, EPILOGUE_SLOTS, EpilogueHero, eveningGoal, stageDay, stageEvening, type HeroId } from './epilogueCast';

// Flager takes movements over from the other two, so he comes last
await loadCast(['player', 'hologram', 'flager']);
const WHO = Object.keys(EPILOGUE_SLOTS) as HeroId[];

function posed(who: HeroId) {
  const { root, model } = instantiateCustomGlb(EPILOGUE_SLOTS[who], null)!;
  const baked = new Map(bakeEpilogueClips(who, root, model).map((c) => [c.name, c]));
  const mixer = new THREE.AnimationMixer(model);
  const at = (bone: string) => model.getObjectByName(bone)!.getWorldPosition(new THREE.Vector3());
  const show = (name: string, share: number) => {
    const clip = baked.get(name) ?? getCustomGlbClip(EPILOGUE_SLOTS[who], name, model);
    assert.ok(clip, `${who} has no ${name}`);
    mixer.stopAllAction();
    mixer.clipAction(clip).play();
    mixer.setTime(clip.duration * share);
    root.updateMatrixWorld(true);
  };
  return { baked, at, show };
}

test('every line of the epilogue asks the heroes only for movements they have', () => {
  for (const who of WHO) {
    const { show } = posed(who);
    const asked = new Set<string>();
    for (const b of EPILOGUE_BEATS) {
      for (let t = 0; t < 14; t += 0.25) {
        if (b.act === 'day_farm') asked.add(stageDay(b.stageCue, b.speaker, t, t < 1)[who].clip);
        if (b.act === 'evening_cabin') asked.add(stageEvening(b.stageCue, b.speaker, t, eveningGoal(b.stageCue))[who].clip);
      }
    }
    for (const clip of asked) show(clip, 0.5);
  }
});

test('hands lie on the table, seats on the crates, feet on the ground', () => {
  for (const who of WHO) {
    const { at, show } = posed(who);
    for (const share of [0, 0.3, 0.7]) {
      show('epi_table', share);
      for (const side of ['L', 'R']) {
        const hand = at(`${side}_Hand`);
        assert.ok(hand.y > 0.83 && hand.y < 0.93, `${who} ${side} hand at ${hand.y}`);
        assert.ok(at(`${side}_Foot`).y < 0.16, `${who} ${side} foot off the floor`);
      }
      assert.ok(at('Head').y > 1.15, `${who} lies on the table`);
    }
  }
  for (const [who, clip] of [['fagatka', 'epi_sit_smoke'], ['flager', 'epi_sit_rest']] as const) {
    const { at, show } = posed(who);
    for (const share of [0, 0.5]) {
      show(clip, share);
      assert.ok(Math.abs(at('Hip').y - 0.55) < 0.05, `${who} sits at ${at('Hip').y}`);
      assert.ok(at('L_Calf').z > at('L_Thigh').z + 0.2, `${who} has no bent knees`);
      assert.ok(at('L_Foot').y < 0.16 && at('R_Foot').y < 0.16);
    }
  }
});

test('Fagatka brings the cigarette to her mouth, Kondzio keeps both hands on the handlebar', () => {
  const her = posed('fagatka');
  const far = (share: number) => (her.show('epi_sit_smoke', share), her.at('L_Index2').distanceTo(her.at('Head')));
  assert.ok(far(4.1 / 8) < 0.2, `cigarette ${far(4.1 / 8)} from the head`);
  assert.ok(far(0) > 0.35);
  const him = posed('kondzio');
  him.show('epi_ride', 0.4);
  for (const side of ['L', 'R']) assert.ok(Math.abs(him.at(`${side}_Mid1`).y - 0.86) < 0.06);
});

test('Flager, whose model looks another way, walks and stands upright', () => {
  const { at, show } = posed('flager');
  for (const clip of ['walk', 'idle']) {
    for (const share of [0, 0.25, 0.5, 0.75]) {
      show(clip, share);
      const [hip, head] = [at('Hip'), at('Head')];
      assert.ok(Math.hypot(head.x - hip.x, head.z - hip.z) < 0.12, `${clip} leans ${head.sub(hip).toArray()}`);
    }
  }
});

test('they carry their things only where the story has them', () => {
  const made = (evening: boolean) => WHO.map((w) => EpilogueHero.create(w, evening)!);
  const [her, flager, kondzio] = made(false);
  assert.ok(her.ember && flager.pack && !kondzio.pencil);
  const [her2, flager2, kondzio2] = made(true);
  assert.ok(!her2.ember && !flager2.pack && kondzio2.pencil);
});
