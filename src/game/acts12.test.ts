import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ABSOLUTE_STAT_CAP,
  ELEKTROLITY_HEAL,
  ROUTER_SHOCK_HEP,
  applyDialogueEffect,
  applyRouterShock,
  applyStatDelta,
  buyShopItem,
  createInitialState,
  getCurrentObjective,
  getStatCap,
  getUnfinishedSideQuests,
  isChoiceVisible,
} from './rules';
import { DIALOGUES } from './script';
import type { DialogueChoice, DialogueNode, GameState } from './types';

const D = DIALOGUES as Record<string, DialogueNode>;
const allChoices = (): [string, DialogueChoice][] =>
  Object.entries(D).flatMap(([id, n]) => (n.choices ?? []).map((c) => [id, c] as [string, DialogueChoice]));
const findChoice = (nodeId: string, choiceId: string) => {
  const c = D[nodeId].choices?.find((x) => x.id === choiceId);
  assert.ok(c, `${nodeId}/${choiceId}`);
  return c;
};

test('Acts I–II: difficulty shown in a sublabel matches the skill check', () => {
  for (const [nodeId, c] of allChoices()) {
    if (!c.skillCheck || !c.sublabel) continue;
    const shown = [...c.sublabel.matchAll(/\bST (\d+)|\((\d+)\+\)|\bDT (\d+)/g)].map((m) => Number(m[1] ?? m[2] ?? m[3]));
    for (const value of shown) {
      assert.equal(value, c.skillCheck.difficulty, `${nodeId}/${c.id}: „${c.sublabel}”`);
    }
    assert.doesNotMatch(c.sublabel, /\bDT \d+/, `${nodeId}/${c.id} uses „ST”, not „DT”`);
  }
});

test('Acts I–II: the trait is spelled CWANIACTWO everywhere', () => {
  for (const [id, n] of Object.entries(D)) {
    const texts = [n.text, n.stageNote, ...(n.choices ?? []).flatMap((c) => [c.label, c.sublabel])];
    for (const t of texts) if (t) assert.doesNotMatch(t, /CWANIASTW/i, id);
  }
});

test('Acts I–II: the player character is addressed in masculine forms', () => {
  // Second-person feminine past tense („zrobiłaś”, „odłączyłaś”) never addresses Fagatka.
  for (const [id, n] of Object.entries(D)) {
    const texts = [n.text, ...(n.toneVariants ?? []).map((v) => v.text), ...(n.choices ?? []).map((c) => c.label)];
    for (const t of texts) if (t) assert.doesNotMatch(t, /(?<!\p{L})\p{L}+łaś(?!\p{L})/u, id);
  }
});

test('Stats: repeatable e-cigarettes stop at the allocation cap, every source stops at the hard cap', () => {
  let state = createInitialState(true);
  state = { ...state, stats: { ...state.stats, kredyty: 10_000, antyJulek: 1 } };
  const cap = getStatCap('antyJulek', state.signatureStat);
  for (let i = 0; i < 20; i++) state = buyShopItem(state, 'efajki').nextState;
  assert.equal(state.stats.antyJulek, cap);
  assert.match(buyShopItem(state, 'efajki').message, /bez efektu/);

  const stats = applyStatDelta({ ...state.stats, skrypty: ABSOLUTE_STAT_CAP - 1 }, { skrypty: 5 });
  assert.equal(stats.skrypty, ABSOLUTE_STAT_CAP);
  // Losses still apply above the cap.
  assert.equal(applyStatDelta({ ...state.stats, lutownica: 12 }, { lutownica: -1 }).lutownica, 11);
});

test('HEP: electrolytes heal repeatedly, the router 230 V lead hurts, one-time shocks stay one-time', () => {
  let state = createInitialState(true);
  state = { ...state, stats: { ...state.stats, kredyty: 500 }, flags: { ...state.flags, hepDamage: 25 } };
  state = buyShopItem(state, 'elektrolity').nextState;
  assert.equal(state.flags.hepDamage, 25 - ELEKTROLITY_HEAL);
  state = buyShopItem(state, 'elektrolity').nextState;
  state = buyShopItem(state, 'elektrolity').nextState;
  assert.equal(state.flags.hepDamage, 0);
  assert.equal(state.inventory.some((i) => i.id.startsWith('elektrolity')), false);

  assert.equal(applyRouterShock(state).flags.hepDamage, ROUTER_SHOCK_HEP);

  const valve = findChoice('shed_goat_intro', 'goat_naive_valve');
  assert.equal(isChoiceVisible(valve, state.flags), true);
  const shocked = applyDialogueEffect(state, valve.effects!);
  assert.equal(isChoiceVisible(valve, shocked.flags), false);

  const nuggets = allChoices().filter(([, c]) => c.id.endsWith('_kartofel_nugget'));
  assert.equal(nuggets.length, 4);
  const tried = { ...state.flags, kartofelFound: true, kartofelNuggetTried: true };
  for (const [, c] of nuggets) assert.equal(isChoiceVisible(c, tried), false, c.id);
});

test('Relikt 1080 Ti: a failed bluff locks the discounts, the Kartofel spoof keeps the quest open', () => {
  const flags = { ...createInitialState(true).flags, act: 2, minerDiscovered: true, gpuBluffFailed: true };
  assert.equal(isChoiceVisible(findChoice('street_rysiek_intro', 'gpu_inspect_miner_auto'), flags), false);
  assert.equal(
    isChoiceVisible(findChoice('street_rysiek_intro', 'gpu_inspect_tech'), { ...flags, minerDiscovered: false }),
    false
  );
  assert.equal(isChoiceVisible(findChoice('street_rysiek_intro', 'gpu_buy_inflated_180'), flags), true);

  const spoofed = { ...createInitialState(true).flags, gpuQuestStarted: true, gpuAcquired: true, rysiekClosed: true };
  assert.ok(getUnfinishedSideQuests(spoofed).includes('Relikt 1080 Ti'));
});

test('Objectives: Act II points to the Zaułek, Act I keeps the router in sight', () => {
  const base = createInitialState(true).flags;
  const gpu = getCurrentObjective(2, 'street', { ...base, logsInspected: true, gpuQuestStarted: true });
  assert.match(gpu, /Zaułk/);
  const fifi = getCurrentObjective(2, 'street', { ...base, logsInspected: true, fifiQuestStarted: true });
  assert.match(fifi, /Zaułk/);
  assert.doesNotMatch(fifi, /za szopą|obok szopy/);

  const act1 = getCurrentObjective(1, 'shed', { ...base, tookJacket: true, routerFixed: false });
  assert.match(act1, /router/);

  const open = getCurrentObjective(2, 'capsule', { ...base, logsInspected: true, redPixelQuestStarted: true });
  assert.match(open, /Czerwony Piksel/);
  assert.match(open, /Hologramie Kondzia/);
});

test('Pacing: PUBG asks first, Kondzio waits, a failed 70/30 gets a reaction', () => {
  const confirm = D.act1_pubg_confirm;
  assert.equal(confirm.effects?.setAct, undefined);
  assert.equal(findChoice('act1_pubg_confirm', 'a1_pubg_launch').nextNodeId, 'act2_pubg_freeze');
  assert.equal(findChoice('act1_pubg_confirm', 'a1_pubg_wait').nextNodeId, undefined);
  assert.equal(D.act2_pubg_freeze.effects?.setAct, 2);

  const flags = { ...createInitialState(true).flags, fifiQuestStarted: true };
  const pause = findChoice('act2_kondzio_choice', 'a2_pause_generic');
  assert.equal(isChoiceVisible(pause, flags), true);
  assert.equal(pause.nextNodeId, undefined);

  const renegotiate = findChoice('act2_kondzio_choice', 'a2_enter_7030').skillCheck!;
  assert.equal(renegotiate.failureNodeId, 'act2_kondzio_7030_refused');
  assert.equal(D.act2_kondzio_7030_refused.nextNodeId, 'act2_complete');
  assert.ok(renegotiate.modifiers?.some((m) => m.flag === 'kondzioSniffed'));
});

test('Balance: side quests grant AUTONOMIA on the main path scale', () => {
  // The Architekt ending needs AUTONOMIA 6, so no single side reward may hand out more than 2.
  for (const [nodeId, c] of allChoices()) {
    const gains = [c.effects?.stats?.autonomia, c.skillCheck?.successEffects?.stats?.autonomia];
    for (const g of gains) if (g) assert.ok(g <= 2, `${nodeId}/${c.id}: +${g} AUTONOMIA`);
  }
  for (const [id, n] of Object.entries(D)) {
    const g = n.effects?.stats?.autonomia;
    if (g) assert.ok(g <= 2, `${id}: +${g} AUTONOMIA`);
  }
});

test('Minority Control: cycle 2 can still be finished in Act III through the CRT dust', async () => {
  const { getDanekObjective } = await import('./danekQuest');
  const flags = {
    ...createInitialState(true).flags,
    danekStage: 'c2_gather' as const,
    danekIng1: true,
    danekIng2: false,
    danekIng3: true,
  };
  const hint = getDanekObjective('capsule', flags, 3) ?? getDanekObjective('danek_den', flags, 3) ?? '';
  assert.match(hint, /CRT|dziupl/i);
  const take = findChoice('danek_c2_ing2_crt', 'danek_c2_take_crt_dust');
  let state: GameState = { ...createInitialState(true), act: 3, flags };
  state = applyDialogueEffect(state, take.effects!);
  assert.equal(state.flags.danekIng2, true);
});
