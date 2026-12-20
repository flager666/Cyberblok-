import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT3_AFTERMATH_DIALOGUES } from './act3Aftermath';
import { isInteractableVisible, MAPS } from './maps';
import {
  applyDialogueEffect,
  createInitialState,
  getCurrentObjective,
  isChoiceVisible,
  resolveAct3AftermathInteraction,
  streamResultFor,
} from './rules';
import { DIALOGUES } from './script';
import type { DialogueNode, GameState, StoryFlags } from './types';

const D = DIALOGUES as Record<string, DialogueNode>;

const afterStream = (flags: Partial<StoryFlags> = {}): GameState => {
  const s = createInitialState(true);
  return {
    ...s,
    act: 3,
    mapId: 'capsule',
    flags: { ...s.flags, act2Complete: true, streamDone: true, streamResult: 'triumph', ...flags },
  };
};

test('Act III aftermath: every link of the new scene points to an existing node', () => {
  for (const node of Object.values(ACT3_AFTERMATH_DIALOGUES)) {
    assert.equal(D[node.id], node, `${node.id} merged into DIALOGUES`);
    const targets = [
      node.nextNodeId,
      ...(node.choices ?? []).flatMap((c) => [c.nextNodeId, c.skillCheck?.successNodeId, c.skillCheck?.failureNodeId]),
    ].filter((x): x is string => Boolean(x));
    for (const t of targets) assert.ok(D[t], `${node.id} → ${t}`);
  }
});

test('Act III aftermath: the stream result maps from the pionized callers', () => {
  assert.equal(streamResultFor(4), 'triumph');
  assert.equal(streamResultFor(3), 'triumph');
  assert.equal(streamResultFor(2), 'mixed');
  assert.equal(streamResultFor(1), 'flop');
  assert.equal(streamResultFor(0), 'flop');
});

test('Act III aftermath: the stream outro keeps Fagatka in the capsule (no teleport to Act IV)', () => {
  const outro = D.act3_stream_outro_3;
  assert.equal(outro.effects?.setAct, undefined);
  assert.equal(outro.effects?.setMap, undefined);
  assert.equal(outro.nextNodeId, 'act3_after_kondzio_1');
  const s = createInitialState(true);
  const next = applyDialogueEffect({ ...s, act: 3, mapId: 'capsule' }, outro.effects);
  assert.equal(next.act, 3);
  assert.equal(next.mapId, 'capsule');
  assert.equal(next.flags.streamDone, true);
});

test('Act III aftermath: exactly one „how did it go” answer is shown for each stream result', () => {
  const choices = D.act3_after_kondzio_1.choices ?? [];
  for (const result of ['none', 'triumph', 'mixed', 'flop'] as const) {
    const flags = afterStream({ streamResult: result }).flags;
    assert.equal(choices.filter((c) => isChoiceVisible(c, flags)).length, 1, result);
  }
});

test('Act III aftermath: the door waits for Kondzio, then the descent leads to the server room in Act IV', () => {
  assert.equal(resolveAct3AftermathInteraction(afterStream(), 'capsule_door'), 'act3_after_door_wait');
  const debriefed = afterStream({ kondzioDebriefed: true });
  assert.equal(resolveAct3AftermathInteraction(debriefed, 'capsule_door'), 'act3_descent_1');

  const go = D.act3_descent_go;
  const next = applyDialogueEffect(debriefed, go.effects);
  assert.equal(next.act, 4);
  assert.equal(next.mapId, 'server_room');
  assert.match(getCurrentObjective(next.act, next.mapId, next.flags), /Głównej Konsoli/);
  // „Schodzę” is offered from the first Flager line and from every return to him
  for (const id of ['act3_descent_1', 'act3_descent_hub']) {
    assert.ok(D[id].choices?.some((c) => c.nextNodeId === 'act3_descent_go'), id);
  }
});

test('Act III aftermath: camera, hologram and terminal route to the new scene only after the stream', () => {
  const before = { ...afterStream(), flags: { ...afterStream().flags, streamDone: false } };
  for (const id of ['capsule_door', 'capsule_terminal', 'capsule_camera_vod', 'capsule_kondzio_after']) {
    assert.equal(resolveAct3AftermathInteraction(before, id), null, id);
    assert.equal(resolveAct3AftermathInteraction({ ...afterStream(), act: 4 }, id), null, `${id} in Act IV`);
  }
  const s = afterStream();
  assert.equal(resolveAct3AftermathInteraction(s, 'capsule_kondzio_after'), 'act3_after_kondzio_deal');
  assert.equal(resolveAct3AftermathInteraction(s, 'capsule_camera_vod'), 'act3_vod_1');
  assert.equal(resolveAct3AftermathInteraction(s, 'capsule_terminal'), 'act3_feed_hub');
  const later = afterStream({ kondzioDebriefed: true, witekPinged: true });
  assert.equal(resolveAct3AftermathInteraction(later, 'capsule_kondzio_after'), 'act3_after_kondzio_repeat');
  assert.equal(resolveAct3AftermathInteraction(later, 'capsule_camera_vod'), 'act3_vod_again');
  // a side-quest item waiting for the terminal keeps priority
  assert.equal(resolveAct3AftermathInteraction(afterStream({ fifiDriveFound: true }), 'capsule_terminal'), null);

  const capsule = MAPS.capsule.interactables;
  const visible = (flags: StoryFlags) =>
    capsule.filter((o) => isInteractableVisible(o, 3, flags as unknown as Record<string, unknown>)).map((o) => o.id);
  assert.ok(visible(before.flags).includes('capsule_camera'));
  assert.ok(!visible(before.flags).includes('capsule_camera_vod'));
  assert.ok(!visible(before.flags).includes('capsule_kondzio_after'));
  assert.ok(!visible(s.flags).includes('capsule_camera'));
  assert.ok(visible(s.flags).includes('capsule_camera_vod'));
  assert.ok(visible(s.flags).includes('capsule_kondzio_after'));
});

test('Act III aftermath: objectives lead from Kondzio to the optional scenes and the door', () => {
  assert.match(getCurrentObjective(3, 'capsule', afterStream().flags), /Kondzia/);
  const debriefed = getCurrentObjective(3, 'capsule', afterStream({ kondzioDebriefed: true }).flags);
  assert.match(debriefed, /powtórkę/);
  assert.match(debriefed, /Drzwiami kapsuły/);
  // side-quest hints (forfeited by the stream) no longer hide the scene
  assert.match(getCurrentObjective(3, 'capsule', afterStream({ gpuAcquired: true, gpuQuestStarted: true }).flags), /Kondzia/);
});

test('Act III aftermath: the block messages react to earlier choices and always return to the inbox', () => {
  const hub = D.act3_feed_hub.choices ?? [];
  const shown = (flags: Partial<StoryFlags>) =>
    hub.filter((c) => isChoiceVisible(c, afterStream(flags).flags)).map((c) => c.id);
  assert.deepEqual(shown({}), ['a3_feed_julek', 'a3_feed_shop', 'a3_feed_close']);
  assert.ok(shown({ melciState: 'slapped' }).includes('a3_feed_melci_slap'));
  assert.ok(!shown({ melciState: 'slapped' }).includes('a3_feed_melci_ok'));
  assert.ok(shown({ talkedNeighbor: true }).includes('a3_feed_sasiad'));
  assert.deepEqual(
    shown({ talkedNeighbor: true, redPixelCompleted: true }).filter((id) => id.startsWith('a3_feed_sasiad')),
    ['a3_feed_sasiad_fixed']
  );
  for (const c of hub) {
    if (!c.nextNodeId) continue;
    let id: string | undefined = c.nextNodeId;
    for (let i = 0; i < 4 && id && id !== 'act3_feed_hub'; i++) id = D[id].nextNodeId;
    assert.equal(id, 'act3_feed_hub', c.id);
    // no credits or traits in the inbox: revisiting a message must not farm anything
    assert.equal(D[c.nextNodeId].effects?.stats, undefined, c.id);
  }
});

test('Act IV: the traced rusty frame helps decode Witek’s routing', () => {
  const trace = D.act4_jack_in_1.choices?.find((c) => c.id === 'a4_kevlar_trace_check')?.skillCheck;
  assert.ok(trace?.modifiers?.some((m) => m.flag === 'witekSignalTraced' && m.bonus > 0));
  const vod = D.act3_vod_2.choices?.find((c) => c.skillCheck)?.skillCheck;
  assert.equal(vod?.successEffects?.flags?.witekSignalTraced, true);
});
