import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CINEMATIC_PREVIEWS,
  CINEMATICS,
  cueDuration,
  fxDueBetween,
  isPlayerAnchor,
  offsetToWorld,
  sampleShotSequence,
  TRANSITIONS,
  type CinematicAnchor,
  type CinematicCue,
} from './cinematics';
import { MAPS } from './maps';
import { DIALOGUES } from './script';
import type { DialogueNode } from './types';

const D = DIALOGUES as Record<string, DialogueNode>;

const anchorsOf = (cue: CinematicCue): CinematicAnchor[] => [
  ...cue.shots.flatMap((s) => [s.anchor, s.look.anchor]),
  ...(cue.fx ?? []).flatMap((f) => (f.anchor ? [f.anchor] : [])),
  ...(cue.face ? [cue.face] : []),
];

test('cinematics: every cue and transition belongs to an existing dialogue node', () => {
  for (const id of Object.keys(CINEMATICS)) assert.ok(D[id], `cue on missing node ${id}`);
  for (const id of Object.keys(TRANSITIONS)) assert.ok(D[id], `transition on missing node ${id}`);
  for (const p of CINEMATIC_PREVIEWS) {
    assert.ok(D[p.nodeId], `preview of missing node ${p.nodeId}`);
    assert.ok(CINEMATICS[p.nodeId] || TRANSITIONS[p.nodeId], `${p.nodeId} previews nothing`);
  }
  assert.equal(CINEMATIC_PREVIEWS.length, 8);
});

test('cinematics: interactable anchors exist on the map the node plays on', () => {
  for (const [id, cue] of Object.entries(CINEMATICS)) {
    const map = MAPS[cue.mapId];
    for (const a of anchorsOf(cue)) {
      if (isPlayerAnchor(a)) continue;
      if ('interactable' in a) {
        assert.ok(
          map.interactables.some((o) => o.id === a.interactable),
          `${id}: ${a.interactable} is not on ${cue.mapId}`
        );
      } else {
        const [x, , z] = a.point;
        assert.ok(x > 0 && x < map.cols && z > 0 && z < map.rows, `${id}: point outside ${cue.mapId}`);
      }
    }
  }
});

test('cinematics: the map of each cue is where the story is at that node', () => {
  // The arrival node is the first one played after the elevator switches the map.
  assert.equal(D.act3_descent_go.effects?.setMap?.mapId, CINEMATICS.act3_descent_arrive.mapId);
  assert.equal(D.act5_freeze_3.effects?.setMap?.mapId, CINEMATICS.act5_cisza_1.mapId);
  for (const p of CINEMATIC_PREVIEWS) {
    const cue = CINEMATICS[p.nodeId];
    if (cue) assert.equal(cue.mapId, p.mapId, `${p.nodeId} preview map`);
  }
});

test('cinematics: shot sampling starts, chains, holds and never produces NaN', () => {
  const cue = CINEMATICS.act1_router_done;
  assert.equal(cue.shots.length, 2);
  const first = sampleShotSequence(cue, 0)!;
  assert.equal(first.index, 0);
  assert.deepEqual(first.frame.offset, cue.shots[0].from);
  const second = sampleShotSequence(cue, cue.shots[0].duration + 0.01)!;
  assert.equal(second.index, 1);
  const end = sampleShotSequence(cue, cueDuration(cue) + 100)!;
  assert.equal(end.index, 1);
  end.frame.offset.forEach((v, i) => assert.ok(Math.abs(v - cue.shots[1].to![i]) < 1e-9));
  assert.equal(end.progress, 1);
  const before = sampleShotSequence(cue, -5)!;
  assert.deepEqual(before.frame.offset, cue.shots[0].from);

  for (const [id, c] of Object.entries(CINEMATICS)) {
    for (const t of [-1, 0, 0.33, 1, 2.5, 7, 50, Number.NaN, Number.POSITIVE_INFINITY]) {
      const s = sampleShotSequence(c, t);
      assert.ok(s, `${id} @${t}`);
      const nums = [...s.frame.offset, ...s.frame.lookOffset, s.frame.fov, s.frame.roll, s.progress];
      assert.ok(nums.every(Number.isFinite), `${id} @${t} NaN`);
      assert.ok(s.previousWeight >= 0 && s.previousWeight <= 1);
    }
  }
});

test('cinematics: a blended shot mixes in the previous one, a cut does not', () => {
  const cue: CinematicCue = {
    mapId: 'capsule',
    shots: [
      { anchor: 'player', from: [0, 0, 1], look: { anchor: 'player' }, duration: 1 },
      { anchor: 'player', from: [0, 0, 2], look: { anchor: 'player' }, duration: 1, blend: 0.5 },
    ],
  };
  const mid = sampleShotSequence(cue, 1.1)!;
  assert.equal(mid.index, 1);
  assert.ok(mid.previous && mid.previousWeight > 0.5);
  assert.equal(sampleShotSequence(cue, 1.6)!.previousWeight, 0);
  assert.equal(sampleShotSequence(CINEMATICS.act3_stream_intro_1, 3.3)!.previousWeight, 0);
});

test('cinematics: fx fire once in their time window', () => {
  const cue = CINEMATICS.act4_crisis_1;
  assert.deepEqual(fxDueBetween(cue, -1, 0).map((f) => f.id), ['monitor_flood']);
  assert.deepEqual(fxDueBetween(cue, 0, 0.5).map((f) => f.id), ['alarm_sweep']);
  assert.deepEqual(fxDueBetween(cue, 0.5, 1.0), []);
  assert.deepEqual(fxDueBetween(cue, 1.0, 2.0).map((f) => f.id), ['sparks']);
});

test('cinematics: player-frame offsets follow where Fagatka faces', () => {
  const close = (a: readonly number[], b: readonly number[]) =>
    a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
  // Facing +z (yaw 0): local = world.
  assert.ok(close(offsetToWorld([1, 2, 3], 'player', 0), [1, 2, 3]));
  // Facing -z (yaw π): forward is -z, her left is -x.
  assert.ok(close(offsetToWorld([0, 0, 1], 'player', Math.PI), [0, 0, -1]));
  assert.ok(close(offsetToWorld([1, 0, 0], 'player', Math.PI), [-1, 0, 0]));
  // Facing +x (yaw π/2).
  assert.ok(close(offsetToWorld([0, 0, 1], 'player', Math.PI / 2), [1, 0, 0]));
  assert.ok(close(offsetToWorld([1, 2, 3], 'world', 1.3), [1, 2, 3]));
});

test('cinematics: transitions sit only on nodes that switch the map or the mode', () => {
  for (const id of Object.keys(TRANSITIONS)) {
    const fx = D[id].effects ?? {};
    assert.ok(
      Boolean(fx.setMap || fx.startCyberspace || fx.exitCyberspace),
      `${id} has a transition but switches nothing`
    );
  }
});

test('cinematics: every cutscene ends — its chain reaches a node without a cue', () => {
  for (const id of Object.keys(CINEMATICS)) {
    const seen = new Set<string>();
    let cur: string | undefined = id;
    while (cur && CINEMATICS[cur] && !seen.has(cur)) {
      seen.add(cur);
      cur = D[cur].nextNodeId;
    }
    assert.ok(!cur || !CINEMATICS[cur] || !seen.has(cur), `${id} loops forever`);
    assert.ok(seen.size <= 8, `${id} chain too long (${seen.size})`);
  }
});

test('cinematics: no node text was changed to fit a cutscene (masculine forms kept)', () => {
  for (const id of Object.keys(CINEMATICS)) {
    assert.ok(!/\p{L}+łaś/u.test(D[id].text), `${id} feminine form`);
  }
});
