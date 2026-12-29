import assert from 'node:assert/strict';
import test from 'node:test';
import { mannerOf } from './manner';
import type { ActNumber, MapId } from './types';

const MAPS: MapId[] = ['capsule', 'corridor', 'basement', 'server_room', 'street', 'alley', 'shed', 'danek_den'];
const ACTS: ActNumber[] = [1, 2, 3, 4, 5];
const dressed = { tookJacket: true, nuggetsyDebuff: false };

test('manner: sleepy only in her capsule before she puts the jacket on', () => {
  const undressed = { ...dressed, tookJacket: false };
  assert.equal(mannerOf(1, 'capsule', undressed), 'sleepy');
  assert.equal(mannerOf(1, 'corridor', undressed), 'free');
  assert.equal(mannerOf(1, 'capsule', dressed), 'free');
  assert.equal(mannerOf(2, 'capsule', undressed), 'free');
});

test('manner: wary where she should not be, until act IV; sure of herself from then on', () => {
  for (const act of ACTS) {
    for (const map of MAPS) {
      const dark = ['basement', 'server_room', 'alley', 'danek_den'].includes(map);
      assert.equal(mannerOf(act, map, dressed), act >= 4 ? 'bold' : dark ? 'wary' : 'free', `act ${act}, ${map}`);
    }
  }
});

test('manner: the nuggets come first', () => {
  for (const act of ACTS) for (const map of MAPS) assert.equal(mannerOf(act, map, { tookJacket: false, nuggetsyDebuff: true }), 'free');
});
