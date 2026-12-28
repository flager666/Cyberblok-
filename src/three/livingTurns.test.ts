import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { addLivingWalkClips } from './customGlbRegistry';
import { PIVOT_CLIPS, TURN_CLIPS } from './livingTurns';
import { framesOf, loadPlayers, PLAYERS } from './playerTestKit';

before(async () => {
  await loadPlayers();
  for (const slot of PLAYERS) assert.ok(addLivingWalkClips(slot));
});

const COUNT = 24;

for (const slot of PLAYERS) {
  for (const names of [TURN_CLIPS, PIVOT_CLIPS]) {
    test(`livingTurns: ${slot} ${names.left} keeps her balance`, () => {
      const { frames, rest, height } = framesOf(slot, names.left, COUNT);
      const standing = Math.min(...rest.sides.map((s) => s.toe.y));
      const sunk = frames.map((f) => (rest.hips.y - f.hips.y) / height);
      // She gives in the knees and comes up again; the about-turn goes deeper.
      const deepest = Math.max(...sunk);
      const [least, most] = names === PIVOT_CLIPS ? [0.05, 0.12] : [0.01, 0.05];
      assert.ok(deepest > least && deepest < most, `sinks by ${deepest.toFixed(3)}`);
      assert.ok(sunk[COUNT - 1] < 0.6 * deepest);
      for (const f of frames) {
        const lean = f.lean - rest.lean;
        assert.ok(lean > 0 && lean < 28, `leans ${lean.toFixed(1)}°`);
        assert.ok(Math.abs(f.headTilt) < 4, `head tips ${f.headTilt.toFixed(1)}°`);
        for (const s of f.sides) {
          assert.ok(s.knee > 100 && s.knee < 178.5, `knee ${s.knee.toFixed(0)}°`);
          assert.ok(s.elbow > 80 && s.elbow < 170, `elbow ${s.elbow.toFixed(0)}°`);
          assert.ok(Math.abs(s.toe.y - standing) < 0.02, `foot off the floor by ${(s.toe.y - standing).toFixed(3)}`);
        }
      }
    });

    test(`livingTurns: ${slot} ${names.left} trails the arms behind the turn, ${names.right} mirrors it`, () => {
      const left = framesOf(slot, names.left, COUNT).frames;
      const { frames: right, height } = framesOf(slot, names.right, COUNT);
      const ahead = (f: (typeof left)[number], i: number) => f.sides[i].hand.z - f.hips.z;
      const middle = Math.round(COUNT * 0.45);
      assert.ok(ahead(left[middle], 0) - ahead(left[middle], 1) > 0.15 * height);
      left.forEach((f, i) => {
        const g = right[i];
        for (const side of [0, 1]) {
          const off = Math.abs(ahead(f, side) - ahead(g, 1 - side)) / height;
          assert.ok(off < 0.05, `hands differ by ${off.toFixed(3)} @${i}`);
          assert.ok(Math.abs(f.sides[side].knee - g.sides[1 - side].knee) < 6, `knees differ @${i}`);
        }
      });
    });

    test(`livingTurns: ${slot} ${names.left} moves softly`, () => {
      const { frames, height } = framesOf(slot, names.left, COUNT);
      for (let i = 1; i < frames.length; i++) {
        const step = Math.max(...frames[i].joints.map((p, j) => p.distanceTo(frames[i - 1].joints[j]))) / height;
        assert.ok(step < 0.09, `${step.toFixed(3)} in one frame @${i}`);
      }
    });
  }
}
