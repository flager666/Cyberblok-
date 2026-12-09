import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getNpcRelationship,
  resolveChoiceLabel,
  resolveDialoguePresentation,
} from './relationships';
import {
  computeCameraRelativeMove,
  computeCameraWallClamp,
  computeTargetSpeed,
  computeTppAutoFollowYaw,
  RUN_ANIM_SPEED_THRESHOLD,
  SPRINT_DEBUFF_MULTIPLIER,
  SPRINT_SPEED_MULTIPLIER,
  stepCharacterVelocity,
  stepYawTowards,
  WALK_PACE_FACTOR,
} from './locomotion';
import {
  ARCHETYPES,
  CYBER_MILK_HUD_TOAST,
  KARTOFEL_BANK_ICON,
  KARTOFEL_EMPTY_ITEM,
  KARTOFEL_HUD_TOAST,
  ORGANIC_POTATO_ITEM,
  STREAM_CALLERS,
  applyDialogueEffect,
  applyStatDelta,
  buyShopItem,
  calculate2d6Chance,
  calculateStreamAuditSummary,
  canBypassCheckWithKartofel,
  canSelectChoice,
  chargeKartofelBank,
  computeConditionModifiers,
  getEffectiveCheckValue,
  getPingPenalty,
  getUnfinishedSideQuests,
  isHepExhausted,
  consumeCyberMilk,
  createInitialState,
  dischargeKartofelBank,
  evaluatePassiveChecks,
  evaluateRouterConnections,
  evaluateStreamChoice,
  getAct1BlikReward,
  getCurrentObjective,
  getHepPercent,
  getLevelForXp,
  getPlayerMoveSpeed,
  getTotalXpForLevel,
  getXpForLevelStep,
  getXpProgress,
  getXpRank,
  grantXp,
  hasNegativeStatus,
  isChoiceVisible,
  isJulkizacjaActive,
  migrateSavedState,
  resolveEnding,
  resolveSkillCheck,
  resolveStreamOptionChoice,
  sellDdr4InShop,
  spendSkillPoint,
  tradeDdr4ForPotato,
} from './rules';
import { DANEK_CACHE_DIALOGUES, getDanekDenDialogue } from './danekQuest';
import { MAPS } from './maps';
import { DIALOGUES } from './script';
import type { DialogueNode, GameState, SkillCheckDef } from './types';

test('initial state spawns cleanly with nuggetsy debuff and Act 1', () => {
  const state = createInitialState(true);
  assert.equal(state.shell, 'playing');
  assert.equal(state.act, 1);
  assert.equal(state.mapId, 'capsule');
  assert.equal(state.flags.nuggetsyDebuff, true);
  assert.equal(state.activeDialogueId, 'act1_intro_1');
});

test('character build applies signature +1 bonus and respects cap 6', () => {
  const arch = ARCHETYPES[0]; // Dłubacz: lutownica 4 + signature +1 = 5
  const state = createInitialState(true, {
    archetypeId: arch.id,
    signatureStat: arch.signatureStat,
    coreStats: arch.coreStats,
  });
  assert.equal(state.archetypeId, 'dlubacz');
  assert.equal(state.signatureStat, 'lutownica');
  assert.equal(state.stats.lutownica, 5);
  assert.equal(state.stats.cwaniactwo, 3);
});

test('2d6 exact probability calculator handles bounds (3% to 97%) and normal sums', () => {
  // Impossible target still has Boxcars (6,6) = 1/36 = 3%
  assert.equal(calculate2d6Chance(1, 0, 25), 3);
  // Trivial target still fails on Snake Eyes (1,1) = 35/36 = 97%
  assert.equal(calculate2d6Chance(6, 5, 2), 97);
  // stat 3 + mod 0 vs difficulty 10 => need dice >= 7 (21/36 = 58%)
  assert.equal(calculate2d6Chance(3, 0, 10), 58);
});

test('resolveSkillCheck enforces Snake Eyes auto-fail, Boxcars auto-success, and flag modifiers', () => {
  const check: SkillCheckDef = {
    id: 'skrypty:vending_hack',
    stat: 'skrypty',
    difficulty: 11,
    kind: 'white',
    modifiers: [
      { flag: 'hasBasementPassword', bonus: 2, label: 'Hasło od sąsiada' },
    ],
    successNodeId: 'win',
    failureNodeId: 'fail',
  };

  const base = createInitialState(true);
  const stats = { ...base.stats, skrypty: 3 };
  const flagsWithBonus = { ...base.flags, hasBasementPassword: true };

  // Dice 3+3=6 + 3 stat + 2 mod = 11 >= 11 => success
  const normalWin = resolveSkillCheck(check, stats, flagsWithBonus, [3, 3]);
  assert.equal(normalWin.success, true);
  assert.equal(normalWin.modifierTotal, 2);
  assert.equal(normalWin.total, 11);

  // Snake Eyes (1,1) auto-fails even with huge stat
  const snakeEyes = resolveSkillCheck(check, { ...stats, skrypty: 6 }, flagsWithBonus, [1, 1]);
  assert.equal(snakeEyes.success, false);
  assert.equal(snakeEyes.isCritFail, true);

  // Boxcars (6,6) auto-succeeds even against impossible difficulty
  const boxcars = resolveSkillCheck({ ...check, difficulty: 30 }, stats, base.flags, [6, 6]);
  assert.equal(boxcars.success, true);
  assert.equal(boxcars.isCritSuccess, true);
});

test('White Check locks after failure and unlocks when raising stat via spendSkillPoint', () => {
  let state = createInitialState(true);
  state = {
    ...state,
    stats: { ...state.stats, lutownica: 2 },
    skillPoints: 1,
    failedWhiteChecks: { 'lutownica:vending_smash': 2 },
  };
  const whiteChoice = {
    id: 'smash',
    label: 'Rozwal automat',
    skillCheck: {
      id: 'lutownica:vending_smash',
      stat: 'lutownica' as const,
      difficulty: 10,
      kind: 'white' as const,
      successNodeId: 'win',
      failureNodeId: 'fail',
    },
  };

  assert.equal(
    canSelectChoice(whiteChoice, state.stats, state.flags, state.failedWhiteChecks, {}).allowed,
    false
  );

  const upgraded = spendSkillPoint(state, 'lutownica');
  assert.equal(upgraded.nextState.stats.lutownica, 3);
  assert.equal(upgraded.unlockedChecks, 1);
  assert.equal(
    canSelectChoice(
      whiteChoice,
      upgraded.nextState.stats,
      upgraded.nextState.flags,
      upgraded.nextState.failedWhiteChecks,
      {}
    ).allowed,
    true
  );
});

test('Red Check permanently locks after a single attempt', () => {
  const state = createInitialState(true);
  const redChoice = {
    id: 'haggle',
    label: 'Negocjuj stawkę',
    skillCheck: {
      id: 'gadane:act1_blik',
      stat: 'gadane' as const,
      difficulty: 10,
      kind: 'red' as const,
      successNodeId: 'win',
      failureNodeId: 'fail',
    },
  };
  assert.equal(canSelectChoice(redChoice, state.stats, state.flags, {}, {}).allowed, true);
  assert.equal(
    canSelectChoice(redChoice, state.stats, state.flags, {}, { 'gadane:act1_blik': true }).allowed,
    false
  );
});

test('evaluatePassiveChecks triggers when stat + 6 >= difficulty', () => {
  const node: DialogueNode = {
    id: 'test_node',
    speaker: 'system',
    text: 'Test',
    passiveChecks: [
      { id: 'p_easy', stat: 'cwaniactwo', difficulty: 9, text: 'Widzisz kratkę.' },
      { id: 'p_hard', stat: 'cwaniactwo', difficulty: 12, text: 'Widzisz ukryty mikrokod.' },
    ],
  };
  const stats = { ...createInitialState().stats, cwaniactwo: 3 }; // 3 + 6 = 9
  const voices = evaluatePassiveChecks(node, stats);
  assert.equal(voices.length, 1);
  assert.equal(voices[0].id, 'p_easy');
});

test('grantXp follows progressive curve (100, 130, 160...) and awards Skill Points', () => {
  assert.equal(getXpForLevelStep(1), 100);
  assert.equal(getXpForLevelStep(2), 130);
  assert.equal(getXpForLevelStep(3), 160);
  assert.equal(getTotalXpForLevel(1), 0);
  assert.equal(getTotalXpForLevel(2), 100);
  assert.equal(getTotalXpForLevel(3), 230);
  assert.equal(getTotalXpForLevel(4), 390);
  assert.equal(getTotalXpForLevel(8), 1330);

  let state = createInitialState(true);
  state = grantXp(state, 60, { label: 'Wstęp' });
  assert.equal(state.level, 1);
  assert.equal(state.skillPoints, 0);
  assert.equal(state.lastXpEvent?.amount, 60);
  assert.equal(state.lastXpEvent?.leveledUp, false);

  state = grantXp(state, 50, { label: 'Test' }); // total 110 -> level 2 (10 / 130)
  assert.equal(state.level, 2);
  assert.equal(state.skillPoints, 1);
  assert.equal(state.lastXpEvent?.leveledUp, true);

  const prog = getXpProgress(state.xp);
  assert.equal(prog.level, 2);
  assert.equal(prog.xpInLevel, 10);
  assert.equal(prog.xpForNextLevel, 130);

  // Multi-level jump in one grant (110 + 300 = 410 -> level 4, +2 skill points)
  state = grantXp(state, 300);
  assert.equal(state.level, 4);
  assert.equal(state.skillPoints, 3);
  assert.equal(getLevelForXp(state.xp), 4);
});

test('migrateSavedState upgrades legacy saves without crashing', () => {
  const legacy = {
    act: 2,
    mapId: 'capsule',
    stats: { lutownica: 3, skrypty: 4, antyJulek: 2, ping: 20, kredyty: 80, autonomia: 1 },
    flags: { routerFixed: true },
  };
  const migrated = migrateSavedState(legacy);
  assert.ok(migrated);
  assert.equal(migrated.stats.gadane, 3);
  assert.equal(migrated.stats.cwaniactwo, 3);
  assert.equal(migrated.flags.vendingState, 'intact');
  assert.equal(migrated.flags.routerFixed, true);
  assert.equal(migrated.level, 1);
});

test('nuggetsy debuff lowers player move speed by 20%', () => {
  const base = createInitialState();
  const slowSpeed = getPlayerMoveSpeed(base.flags, base.stats);
  const normalSpeed = getPlayerMoveSpeed({ ...base.flags, nuggetsyDebuff: false }, base.stats);
  assert.ok(slowSpeed < normalSpeed);
  assert.equal(normalSpeed, 2.2);
  assert.equal(Number((slowSpeed / normalSpeed).toFixed(2)), 0.8);
});

test('Julkizacja activates at 0 ANTY-JULEK and blocks assertive choices unless immune', () => {
  const state = createInitialState();
  const brokenStats = { ...state.stats, antyJulek: 0 };
  assert.equal(isJulkizacjaActive(brokenStats, state.flags), true);

  const check = canSelectChoice(
    { id: 'c1', label: 'Postaw się', assertive: true },
    brokenStats,
    state.flags
  );
  assert.equal(check.allowed, false);

  const immuneFlags = { ...state.flags, pionizedFlager: true };
  assert.equal(isJulkizacjaActive(brokenStats, immuneFlags), false);
  const checkImmune = canSelectChoice(
    { id: 'c1', label: 'Postaw się', assertive: true },
    brokenStats,
    immuneFlags
  );
  assert.equal(checkImmune.allowed, true);
});

test('stat requirement blocks choice when below threshold and allows when met', () => {
  const state = createInitialState();
  const reqChoice = {
    id: 'pionizuj',
    label: 'Pionizuj Flagera',
    req: { stat: 'autonomia' as const, min: 2, label: 'AUTONOMIA' },
  };
  assert.equal(canSelectChoice(reqChoice, state.stats, state.flags).allowed, false);
  assert.equal(
    canSelectChoice(reqChoice, { ...state.stats, autonomia: 2 }, state.flags).allowed,
    true
  );
});

test('Act 1 Blik reward accounts for talking back and GADANE negotiation', () => {
  assert.equal(getAct1BlikReward(false, false), 50);
  assert.equal(getAct1BlikReward(true, false), 40);
  assert.equal(getAct1BlikReward(false, true), 80);
});

test('Router minigame validates 3 fiber pairs and detects red wire short', () => {
  const required = { A: '1', B: '2', C: '3' };
  const partial = evaluateRouterConnections({ A: '1', B: '2' }, required, false);
  assert.equal(partial.complete, false);
  assert.equal(partial.matchedCount, 2);

  const complete = evaluateRouterConnections({ A: '1', B: '2', C: '3' }, required, false);
  assert.equal(complete.complete, true);
  assert.equal(complete.shorted, false);

  const shorted = evaluateRouterConnections({ A: '1', B: '2', C: '3' }, required, true);
  assert.equal(shorted.complete, false);
  assert.equal(shorted.shorted, true);
});

test('Neo-Vinted selling DDR4 and buying Gastro-Fix cures debuff and applies GADANE/overclock perks', () => {
  let state = createInitialState(true);
  state = applyDialogueEffect(state, {
    flags: { collectedDdr4: true },
    addItem: {
      id: 'ddr4_box',
      name: 'Skrzynka starych pamięci DDR4',
      description: 'Stare kości RAM.',
      category: 'quest',
    },
  });
  const sold = sellDdr4InShop(state);
  assert.equal(sold.nextState.flags.soldDdr4, true);
  assert.equal(sold.nextState.stats.kredyty, 50); // 15 + 35 (gadane 3)

  const bought = buyShopItem(sold.nextState, 'tabletka');
  assert.equal(bought.nextState.flags.nuggetsyDebuff, false);
  assert.equal(bought.nextState.stats.kredyty, 25); // 50 - 25
});

test('Stream duel clamps Julkizacja and engagement cleanly', () => {
  const t1 = evaluateStreamChoice(100, 50, -35, 20, 'Mocno!');
  assert.equal(t1.julkizacja, 65);
  assert.equal(t1.engagement, 70);
  assert.equal(t1.success, true);

  const t2 = evaluateStreamChoice(20, 95, -45, 35, 'Przełamanie!');
  assert.equal(t2.julkizacja, 0);
  assert.equal(t2.engagement, 100);
});

test('4 distinct STREAM_CALLERS have unique handles, topics, skill checks, and zero outcome spoilers in option text', () => {
  assert.equal(STREAM_CALLERS.length, 4);
  const handles = new Set(STREAM_CALLERS.map((c) => c.handle));
  const topics = new Set(STREAM_CALLERS.map((c) => c.topic));
  assert.equal(handles.size, 4);
  assert.equal(topics.size, 4);

  for (const caller of STREAM_CALLERS) {
    assert.ok(caller.turns.length >= 2);
    for (const turn of caller.turns) {
      assert.equal(turn.options.length, 3);
      const hasSkillCheck = turn.options.some((o) => Boolean(o.skillCheck));
      assert.equal(hasSkillCheck, true, `Turn in ${caller.handle} should have a 2d6 skill check`);
      for (const opt of turn.options) {
        // Ensure option text never spoils Julkizacja delta, engagement delta, or win/lose label
        assert.equal(/Julkizacj|Zaangażowani|Przegrywasz|Wygrywasz/i.test(opt.text), false);
      }
    }
  }
});

test('resolveStreamOptionChoice handles 2d6 skill check win/fail and trap options', () => {
  const state = createInitialState(true);
  const caller = STREAM_CALLERS[0];
  const checkOpt = caller.turns[0].options.find((o) => Boolean(o.skillCheck))!;

  // High roll [5, 5] => success, reduces Julkizacja
  const winRes = resolveStreamOptionChoice(checkOpt, 80, 65, state.stats, state.flags, [5, 5]);
  assert.ok(winRes.roll?.success);
  assert.ok(winRes.julkizacja < 80);

  // Snake eyes [1, 1] => fail, increases Julkizacja
  const failRes = resolveStreamOptionChoice(checkOpt, 80, 65, state.stats, state.flags, [1, 1]);
  assert.equal(failRes.roll?.success, false);
  assert.ok(failRes.julkizacja > 80);

  // Trap option triggers instantFail
  const trapOpt = caller.turns[1].options.find((o) => o.instantFail)!;
  const trapRes = resolveStreamOptionChoice(trapOpt, 40, 70, state.stats, state.flags);
  assert.equal(trapRes.instantFail, true);
});

test('calculateStreamAuditSummary scales payout down on failed callers and rewards full 4/4 pionizacja', () => {
  const state = createInitialState(true);

  const allFailed = STREAM_CALLERS.map((c) => ({
    callerId: c.id,
    callerHandle: c.handle,
    callerSector: c.sector,
    topic: c.topic,
    pionized: false,
    finalJulkizacja: 95,
    payout: 0,
    summaryNote: 'Porażka (0 K)',
  }));
  const failSummary = calculateStreamAuditSummary(allFailed, 25, state.flags);
  assert.equal(failSummary.pionizedCount, 0);
  assert.equal(failSummary.totalPayout, 1500);
  assert.equal(failSummary.antyJulekDelta, -1);

  const allPionized = STREAM_CALLERS.map((c) => ({
    callerId: c.id,
    callerHandle: c.handle,
    callerSector: c.sector,
    topic: c.topic,
    pionized: true,
    finalJulkizacja: 0,
    payout: c.baseReward,
    summaryNote: 'Spionizowany',
  }));
  const winSummary = calculateStreamAuditSummary(allPionized, 95, {
    ...state.flags,
    negotiated7030: true,
  });
  assert.equal(winSummary.pionizedCount, 4);
  assert.ok(winSummary.totalPayout >= 15000);
  assert.equal(winSummary.autonomiaDelta, 2);
  assert.equal(winSummary.antyJulekDelta, 1);
});

test('applyStatDelta keeps ping within 8..250 and stats non-negative', () => {
  const next = applyStatDelta(createInitialState().stats, {
    ping: -100,
    antyJulek: -10,
    kredyty: 167000,
  });
  assert.equal(next.ping, 8);
  assert.equal(next.antyJulek, 0);
  assert.equal(next.kredyty, 167015);
});

test('resolveEnding and getCurrentObjective produce non-empty Polish guidance including canonical Cisza Radiowa', () => {
  const state = createInitialState(true);
  assert.ok(getCurrentObjective(1, 'capsule', state.flags).includes('kurtkę'));
  assert.ok(getCurrentObjective(5, 'server_room', state.flags).includes('Cisza Radiowa'));
  const ending = resolveEnding(
    { ...state.flags, pionizedFlager: true, neighborState: 'awakened' },
    state.stats,
    'architekt'
  );
  assert.ok(ending.title.includes('Architekt'));
  assert.ok(ending.summary.includes('167 000 K'));
  assert.ok(ending.summary.includes('Sąsiad z 4B'));

  const canonEnding = resolveEnding(state.flags, state.stats, 'cisza_radiowa');
  assert.ok(canonEnding.title.includes('Cisza Radiowa'));
  assert.ok(canonEnding.summary.includes('Flager_Fagatka_DualSign'));
});

test('Act V transition exits cyberspace back to physical 3D server_room and validates all dialogue skill check links', () => {
  let state = createInitialState(true);
  state = { ...state, act: 4, mode: 'cyberspace', mapId: 'server_room' };

  const freeze3 = DIALOGUES.act5_freeze_3;
  assert.ok(freeze3);
  state = applyDialogueEffect(state, freeze3.effects);
  assert.equal(state.act, 5);
  assert.equal(state.mode, 'physical');
  assert.equal(state.mapId, 'server_room');
  assert.equal(state.flags.flagerVisorOff, true);
  assert.equal(state.flags.bossDefeated, true);

  // Verify every nextNodeId and skillCheck target node in DIALOGUES exists
  for (const [nodeId, node] of Object.entries(DIALOGUES)) {
    if (node.nextNodeId) {
      assert.ok(
        DIALOGUES[node.nextNodeId],
        `Missing nextNodeId ${node.nextNodeId} referenced from ${nodeId}`
      );
    }
    for (const choice of node.choices ?? []) {
      if (choice.nextNodeId) {
        assert.ok(
          DIALOGUES[choice.nextNodeId],
          `Missing choice.nextNodeId ${choice.nextNodeId} in ${nodeId}`
        );
      }
      if (choice.skillCheck) {
        assert.ok(
          DIALOGUES[choice.skillCheck.successNodeId],
          `Missing skillCheck.successNodeId ${choice.skillCheck.successNodeId} in ${nodeId}`
        );
        assert.ok(
          DIALOGUES[choice.skillCheck.failureNodeId],
          `Missing skillCheck.failureNodeId ${choice.skillCheck.failureNodeId} in ${nodeId}`
        );
      }
    }
  }
});

test('Sygnał pod latarnią: getHepPercent, migration defaults, Red 2d6 warning penalty, Reset Biologiczny & Liść', () => {
  const base = createInitialState(true);
  // Base has nuggetsyDebuff = true => 80%
  assert.equal(getHepPercent(1, base.flags), 80);
  // Clean flags => 100%
  assert.equal(getHepPercent(1, { ...base.flags, nuggetsyDebuff: false }), 100);
  // Reset Biologiczny => 115%
  assert.equal(
    getHepPercent(1, { ...base.flags, nuggetsyDebuff: false, biologicalReset: true }),
    115
  );
  // Liść pod latarnią => 85%
  assert.equal(
    getHepPercent(1, { ...base.flags, nuggetsyDebuff: false, melciSlapped: true }),
    85
  );

  // Legacy migration populates Melci defaults cleanly
  const migrated = migrateSavedState({
    act: 1,
    mapId: 'corridor',
    stats: { lutownica: 3, skrypty: 3, antyJulek: 3, ping: 20, kredyty: 50, autonomia: 1 },
    flags: { tookJacket: true },
  });
  assert.ok(migrated);
  assert.equal(migrated.flags.melciState, 'unmet');
  assert.equal(migrated.flags.melciWarned, false);
  assert.equal(migrated.flags.biologicalReset, false);
  assert.equal(migrated.flags.melciSlapped, false);

  // Step 2 warned Red 2d6 check applies -2 penalty for complaining in Step 1
  const warnChoice = DIALOGUES.street_melci_2_warn.choices?.[0];
  assert.ok(warnChoice?.skillCheck);
  const warnedRoll = resolveSkillCheck(
    warnChoice.skillCheck,
    { ...base.stats, gadane: 3 },
    { ...base.flags, melciWarned: true, tookJacket: false, routerFixed: false },
    [4, 4]
  );
  assert.equal(warnedRoll.modifierTotal, -2);
  assert.equal(warnedRoll.total, 9); // 8 + 3 - 2 = 9 < 10
  assert.equal(warnedRoll.success, false);

  // Reset Biologiczny outcome applies permanent perk, clears nuggetsy debuff & boosts stats
  const afterSuccess = applyDialogueEffect(base, DIALOGUES.street_melci_success_2.effects);
  assert.equal(afterSuccess.flags.biologicalReset, true);
  assert.equal(afterSuccess.flags.melciState, 'success');
  assert.equal(afterSuccess.flags.nuggetsyDebuff, false);
  assert.equal(afterSuccess.stats.antyJulek, base.stats.antyJulek + 1);
  assert.equal(afterSuccess.stats.gadane, base.stats.gadane + 1);
  assert.equal(afterSuccess.stats.autonomia, base.stats.autonomia + 1);
  assert.equal(getHepPercent(1, afterSuccess.flags), 115);

  // Liść outcome applies trauma flag, -1 ANTY-JULEK, +15 ms PING
  const cleanState = { ...base, flags: { ...base.flags, nuggetsyDebuff: false } };
  const afterSlap = applyDialogueEffect(cleanState, DIALOGUES.street_melci_slap_1.effects);
  assert.equal(afterSlap.flags.melciState, 'slapped');
  assert.equal(afterSlap.flags.melciSlapped, true);
  assert.equal(afterSlap.stats.antyJulek, cleanState.stats.antyJulek - 1);
  assert.equal(afterSlap.stats.ping, cleanState.stats.ping + 15);
  assert.equal(getHepPercent(1, afterSlap.flags), 85);

  // Street objective copy works cleanly
  assert.ok(getCurrentObjective(1, 'street', base.flags).includes('Myszki Melci'));
});

test('grantXp anti-farming deduplicates claimedXpSources while allowing distinct win/fail keys', () => {
  let state = createInitialState(true);
  state = grantXp(state, 15, { sourceId: 'check_fail:lutownica:vent_pry', label: 'Próba' });
  assert.equal(state.xp, 15);
  assert.equal(state.claimedXpSources['check_fail:lutownica:vent_pry'], true);

  // Repeating the same failed White Check MUST NOT award more XP
  const afterRetryFail = grantXp(state, 15, {
    sourceId: 'check_fail:lutownica:vent_pry',
    label: 'Próba',
  });
  assert.equal(afterRetryFail.xp, 15);

  // Passing the same check later grants the success reward once
  const afterWin = grantXp(afterRetryFail, 50, {
    sourceId: 'check_win:lutownica:vent_pry',
    label: 'Sukces',
  });
  assert.equal(afterWin.xp, 65);
  const afterRepeatWin = grantXp(afterWin, 50, {
    sourceId: 'check_win:lutownica:vent_pry',
    label: 'Sukces',
  });
  assert.equal(afterRepeatWin.xp, 65);
});

test('Neo-Vinted milestones grant one-time XP for DDR4 sale and Gastro-Fix cure', () => {
  let state = createInitialState(true);
  state = {
    ...state,
    stats: { ...state.stats, kredyty: 100 },
    flags: { ...state.flags, collectedDdr4: true, nuggetsyDebuff: true },
    inventory: [
      ...state.inventory,
      { id: 'ddr4_box', name: 'DDR4', description: 'RAM', category: 'quest', quantity: 1 },
    ],
  };

  const sold = sellDdr4InShop(state);
  assert.equal(sold.nextState.xp, 20);
  assert.equal(sold.nextState.claimedXpSources['milestone:vinted_ddr4'], true);

  const cured = buyShopItem(sold.nextState, 'tabletka');
  assert.equal(cured.nextState.flags.nuggetsyDebuff, false);
  assert.equal(cured.nextState.xp, 45);
  assert.equal(cured.nextState.claimedXpSources['milestone:vinted_gastrofix'], true);

  // Buying a second tabletka after curing MUST NOT re-grant XP
  const secondTablet = buyShopItem(cured.nextState, 'tabletka');
  assert.equal(secondTablet.nextState.xp, 45);
});

test('XP ranks, legacy save migration under progressive curve, and victory snapshot XP work cleanly', () => {
  assert.equal(getXpRank(0).title, 'Świeżak z Kapsuły');
  assert.equal(getXpRank(230).title, 'Technik Korytarzowy');
  assert.equal(getXpRank(580).title, 'Operator CyberBloku');
  assert.equal(getXpRank(1050).title, 'Architekt Pionizacji');
  assert.equal(getXpRank(1330).title, 'Legenda Rdzenia');

  // Legacy save with 450 XP (was Lv 5 under flat 100 XP) migrates to Lv 4 under progressive curve
  const migrated = migrateSavedState({
    act: 3,
    mapId: 'capsule',
    xp: 450,
    level: 5,
    skillPoints: 2,
    stats: { lutownica: 3, skrypty: 3, antyJulek: 3, ping: 20, kredyty: 200, autonomia: 2 },
    flags: { routerFixed: true, soldDdr4: true, nuggetsyDebuff: false },
  });
  assert.ok(migrated);
  assert.equal(migrated.level, 4);
  assert.equal(migrated.skillPoints, 2);
  assert.equal(migrated.claimedXpSources['milestone:vinted_ddr4'], true);
  assert.equal(migrated.claimedXpSources['milestone:vinted_gastrofix'], true);
  assert.equal(migrated.claimedXpSources['milestone:router_flawless'], true);

  // Victory snapshot populates level, xp, and xpRankTitle after final effect XP is applied
  const nearWin = { ...createInitialState(true), xp: 1290, level: 7 };
  const afterVictory = applyDialogueEffect(nearWin, {
    xp: 60,
    triggerVictory: 'cisza_radiowa',
  });
  assert.equal(afterVictory.shell, 'gameover');
  assert.equal(afterVictory.snapshot?.xp, 1350);
  assert.equal(afterVictory.snapshot?.level, 8);
  assert.equal(afterVictory.snapshot?.xpRankTitle, 'Legenda Rdzenia');
});

test('Biały Szum: HEP damage, agitated goat -2 modifier, Cyber-Mleko full debuff purge, and legacy migration', () => {
  const base = createInitialState(true);
  // Initial state has nuggetsyDebuff = true (80% HEP)
  assert.equal(hasNegativeStatus(base), true);
  assert.equal(getHepPercent(1, base.flags), 80);

  // Electrostatic kick (-10 HEP) reduces HEP down to 70%
  const shocked = applyDialogueEffect(base, { hepDelta: -10 });
  assert.equal(shocked.flags.hepDamage, 10);
  assert.equal(getHepPercent(1, shocked.flags), 70);

  // Forced shed door sets goatAgitated => -2 penalty on Cyber-Koza skill checks
  const goatHackChoice = DIALOGUES.shed_goat_intro.choices?.find((c) => c.id === 'goat_path_hack');
  assert.ok(goatHackChoice?.skillCheck);
  const calmRoll = resolveSkillCheck(
    goatHackChoice.skillCheck,
    { ...base.stats, skrypty: 3 },
    { ...base.flags, goatAgitated: false },
    [4, 3]
  );
  const agitatedRoll = resolveSkillCheck(
    goatHackChoice.skillCheck,
    { ...base.stats, skrypty: 3 },
    { ...base.flags, goatAgitated: true },
    [4, 3]
  );
  assert.equal(calmRoll.total, 10);
  assert.equal(calmRoll.success, true);
  assert.equal(agitatedRoll.modifierTotal, -2);
  assert.equal(agitatedRoll.total, 8);
  assert.equal(agitatedRoll.success, false);

  // Drinking Cyber-Mleko removes item, purges ALL debuffs (nuggets, slap, HEP damage, Julkizacja, ping) & emits exact HUD toast
  const debuffedWithMilk = {
    ...shocked,
    stats: { ...shocked.stats, antyJulek: 0, ping: 48 },
    flags: {
      ...shocked.flags,
      nuggetsyDebuff: true,
      melciSlapped: true,
      hepDamage: 15,
      cyberMilkObtained: true,
    },
    inventory: [
      ...shocked.inventory,
      {
        id: 'cyber_milk',
        name: 'Cyber-Mleko',
        description:
          'Gęsty, lekko fosforyzujący na niebiesko płyn w brudnym słoiku. Śmierdzi miedzią i miętą, ale stawia na nogi szybciej niż twardy restart systemu.',
        category: 'consumable' as const,
        quantity: 1,
      },
    ],
  };
  assert.equal(hasNegativeStatus(debuffedWithMilk), true);
  const consumeRes = consumeCyberMilk(debuffedWithMilk);
  assert.equal(consumeRes.consumed, true);
  const cleansed = consumeRes.nextState;
  assert.equal(cleansed.flags.nuggetsyDebuff, false);
  assert.equal(cleansed.flags.melciSlapped, false);
  assert.equal(cleansed.flags.hepDamage, 0);
  assert.equal(cleansed.flags.cyberMilkDrunk, true);
  assert.equal(cleansed.stats.antyJulek, 1);
  assert.equal(cleansed.stats.ping, 38);
  assert.equal(hasNegativeStatus(cleansed), false);
  assert.equal(getHepPercent(1, cleansed.flags), 100);
  assert.equal(cleansed.inventory.some((i) => i.id === 'cyber_milk'), false);
  assert.equal(cleansed.toast?.text, CYBER_MILK_HUD_TOAST);

  // Legacy migration populates shed defaults cleanly
  const migrated = migrateSavedState({
    act: 1,
    mapId: 'street',
    stats: { lutownica: 3, skrypty: 3, antyJulek: 3, ping: 20, kredyty: 50, autonomia: 1 },
    flags: { tookJacket: true },
  });
  assert.ok(migrated);
  assert.equal(migrated.flags.shedDoorOpen, false);
  assert.equal(migrated.flags.goatState, 'locked');
  assert.equal(migrated.flags.hepDamage, 0);
  assert.equal(migrated.flags.cyberMilkObtained, false);
  assert.ok(getCurrentObjective(1, 'shed', migrated.flags).includes('Cyber-Mleka'));
});

test('Ziemniak bez adresu MAC: DDR4 barter, repeatable potato shop, analog charge/recharge, silent bypass, Julka easter egg & migration', () => {
  let state = createInitialState(true);
  state = {
    ...state,
    stats: { ...state.stats, kredyty: 120 },
    flags: { ...state.flags, collectedDdr4: true, nuggetsyDebuff: false },
    inventory: [
      ...state.inventory,
      { id: 'ddr4_box', name: 'DDR4', description: 'RAM', category: 'quest', quantity: 1 },
      { ...KARTOFEL_EMPTY_ITEM, quantity: 1 },
    ],
  };

  // 1. DDR4 barter path grants Organic Potato + one-time +25 XP
  const traded = tradeDdr4ForPotato(state);
  assert.equal(traded.nextState.flags.soldDdr4, true);
  assert.equal(traded.nextState.flags.potatoTradedForDdr4, true);
  assert.equal(traded.nextState.xp, 25);
  assert.equal(
    traded.nextState.inventory.find((i) => i.id === 'organic_potato')?.quantity,
    1
  );
  assert.equal(traded.nextState.inventory.some((i) => i.id === 'ddr4_box'), false);

  // 2. Shop purchase of organic_potato stacks quantity and does not double-grant XP
  const bought = buyShopItem(traded.nextState, 'organic_potato');
  assert.equal(bought.nextState.stats.kredyty, 80);
  assert.equal(
    bought.nextState.inventory.find((i) => i.id === 'organic_potato')?.quantity,
    2
  );
  assert.equal(bought.nextState.xp, 25);

  // 3. First charge awards +30 K, +45 XP, journal entry, icon, exact HUD toast & decrements potato count
  const charged1 = chargeKartofelBank(bought.nextState);
  assert.equal(charged1.charged, true);
  assert.equal(charged1.firstTime, true);
  assert.equal(charged1.nextState.flags.kartofelCharged, true);
  assert.equal(charged1.nextState.flags.kartofelQuestCompleted, true);
  assert.equal(charged1.nextState.stats.kredyty, 110);
  assert.equal(charged1.nextState.xp, 70);
  assert.equal(charged1.nextState.toast?.text, KARTOFEL_HUD_TOAST);
  const chargedItem = charged1.nextState.inventory.find(
    (i) => i.id === 'kartofel_bank_charged'
  );
  assert.ok(chargedItem);
  assert.equal(chargedItem.icon, KARTOFEL_BANK_ICON);
  assert.equal(
    charged1.nextState.inventory.find((i) => i.id === 'organic_potato')?.quantity,
    1
  );

  // 4. Silent hacking bypass allowed on SKRYPTY & LUTOWNICA checks, rejected on GADANE & CWANIACTWO
  const skryptyCheck: SkillCheckDef = {
    id: 'skrypty:test',
    stat: 'skrypty',
    difficulty: 11,
    kind: 'white',
    successNodeId: 'a',
    failureNodeId: 'b',
  };
  const lutownicaCheck: SkillCheckDef = { ...skryptyCheck, id: 'lutownica:test', stat: 'lutownica' };
  const gadaneCheck: SkillCheckDef = { ...skryptyCheck, id: 'gadane:test', stat: 'gadane' };
  const cwaniactwoCheck: SkillCheckDef = { ...skryptyCheck, id: 'cwaniactwo:test', stat: 'cwaniactwo' };
  assert.equal(canBypassCheckWithKartofel(skryptyCheck, charged1.nextState.flags), true);
  assert.equal(canBypassCheckWithKartofel(lutownicaCheck, charged1.nextState.flags), true);
  assert.equal(canBypassCheckWithKartofel(gadaneCheck, charged1.nextState.flags), false);
  assert.equal(canBypassCheckWithKartofel(cwaniactwoCheck, charged1.nextState.flags), false);

  // 5. Discharging returns reusable empty 0% Kartofel-Bank and disables bypass until recharged
  const dischargeRes = dischargeKartofelBank(charged1.nextState, KARTOFEL_HUD_TOAST);
  assert.equal(dischargeRes.discharged, true);
  const discharged = dischargeRes.nextState;
  assert.equal(discharged.flags.kartofelCharged, false);
  assert.equal(discharged.inventory.some((i) => i.id === 'kartofel_bank_empty'), true);
  assert.equal(discharged.inventory.some((i) => i.id === 'kartofel_bank_charged'), false);
  assert.equal(canBypassCheckWithKartofel(skryptyCheck, discharged.flags), false);

  // 6. Recharging with the second potato succeeds WITHOUT duplicate +30 K or +45 XP
  const recharged = chargeKartofelBank(discharged);
  assert.equal(recharged.charged, true);
  assert.equal(recharged.firstTime, false);
  assert.equal(recharged.nextState.flags.kartofelCharged, true);
  assert.equal(recharged.nextState.stats.kredyty, 110);
  assert.equal(recharged.nextState.xp, 70);
  assert.equal(recharged.nextState.inventory.some((i) => i.id === 'organic_potato'), false);

  // 7. Julka nugget Easter Egg applies -5 HEP damage & sets kartofelNuggetTried
  const nuggetChoice = DIALOGUES.act1_vending.choices?.find(
    (c) => c.nextNodeId === 'kartofel_nugget_fail'
  );
  assert.ok(nuggetChoice);
  assert.equal(nuggetChoice.showIfFlag, 'kartofelFound');
  const afterNugget = applyDialogueEffect(
    { ...createInitialState(true), flags: { ...createInitialState(true).flags, nuggetsyDebuff: false } },
    nuggetChoice.effects
  );
  assert.equal(afterNugget.flags.kartofelNuggetTried, true);
  assert.equal(getHepPercent(1, afterNugget.flags), 95);

  // 8. Legacy migration populates all 7 Kartofel-Bank flags cleanly & street objective highlights Paulina crate
  const migrated = migrateSavedState({
    act: 1,
    mapId: 'street',
    stats: { lutownica: 3, skrypty: 3, antyJulek: 3, ping: 20, kredyty: 50, autonomia: 1 },
    flags: { tookJacket: true, kartofelFound: true },
    inventory: [{ ...ORGANIC_POTATO_ITEM, quantity: 1 }],
  });
  assert.ok(migrated);
  assert.equal(migrated.flags.kartofelFound, true);
  assert.equal(migrated.flags.kartofelCharged, false);
  assert.equal(migrated.flags.paulinaCrateOpened, false);
  assert.equal(migrated.flags.potatoTradedForDdr4, false);
  assert.ok(
    getCurrentObjective(1, 'street', {
      ...migrated.flags,
      kartofelQuestStarted: true,
      paulinaCrateOpened: false,
    }).includes('skrzynka Pauliny')
  );
});

test('Echa z 2020: Skrytka Fifiego — migration, 4 locker paths, HEP damage, Klucz Anomalii rewards, Act II/V modifiers & objectives', () => {
  const base = createInitialState(true);

  // 1. Legacy save migration defaults all 5 Fifi quest flags to false
  const migrated = migrateSavedState({
    act: 2,
    mapId: 'capsule',
    stats: { lutownica: 3, skrypty: 3, antyJulek: 3, ping: 20, kredyty: 50, autonomia: 2 },
    flags: { routerFixed: true, logsInspected: true },
  });
  assert.ok(migrated);
  assert.equal(migrated.flags.fifiQuestStarted, false);
  assert.equal(migrated.flags.fifiLockerDamaged, false);
  assert.equal(migrated.flags.fifiLockerOpened, false);
  assert.equal(migrated.flags.fifiDriveFound, false);
  assert.equal(migrated.flags.fifiQuestCompleted, false);

  // 2. Stage 2 Locker 404 paths: tech fail deals -5 HEP, force fail deals -10 HEP & marks locker damaged
  const cleanState = {
    ...base,
    flags: { ...base.flags, nuggetsyDebuff: false, fifiQuestStarted: true },
  };
  const techChoice = DIALOGUES.street_inpost_inspect.choices?.find((c) => c.id === 'fifi_tech_usb');
  const forceChoice = DIALOGUES.street_inpost_inspect.choices?.find((c) => c.id === 'fifi_force_pry');
  assert.ok(techChoice?.skillCheck?.failureEffects);
  assert.ok(forceChoice?.skillCheck?.failureEffects);

  const afterTechFail = applyDialogueEffect(cleanState, techChoice.skillCheck.failureEffects);
  assert.equal(afterTechFail.flags.hepDamage, 5);
  assert.equal(getHepPercent(2, afterTechFail.flags), 95);

  const afterForceFail = applyDialogueEffect(cleanState, forceChoice.skillCheck.failureEffects);
  assert.equal(afterForceFail.flags.hepDamage, 10);
  assert.equal(afterForceFail.flags.fifiLockerDamaged, true);
  assert.equal(getHepPercent(2, afterForceFail.flags), 90);

  // 3. Deduction code 202004 opens locker cleanly, grants +10 XP & fifi_ssd item
  const codeChoice = DIALOGUES.street_inpost_keypad.choices?.find((c) => c.id === 'fifi_code_202004');
  assert.ok(codeChoice?.effects);
  const afterCode = applyDialogueEffect(cleanState, codeChoice.effects);
  assert.equal(afterCode.flags.fifiLockerOpened, true);
  assert.equal(afterCode.flags.fifiDriveFound, true);
  assert.equal(afterCode.xp, 10);
  assert.equal(afterCode.inventory.some((i) => i.id === 'fifi_ssd'), true);

  // 4. Stage 3 offline decryption swaps fifi_ssd -> klucz_anomalii, grants +15 Autonomii & +120 XP
  const afterDecrypt = applyDialogueEffect(afterCode, DIALOGUES.fifi_decrypt_3.effects);
  assert.equal(afterDecrypt.flags.fifiQuestCompleted, true);
  assert.equal(afterDecrypt.inventory.some((i) => i.id === 'fifi_ssd'), false);
  assert.equal(afterDecrypt.inventory.some((i) => i.id === 'klucz_anomalii'), true);
  assert.equal(afterDecrypt.stats.autonomia, afterCode.stats.autonomia + 2);
  assert.equal(afterDecrypt.xp, 130);

  // 5. Mechanical impact: +1 bonus on Act II Kondzio negotiation & Act V DualSign log analysis
  const kondzioChoice = DIALOGUES.act2_kondzio_choice.choices?.find(
    (c) => c.id === 'a2_enter_7030'
  );
  assert.ok(kondzioChoice?.skillCheck);
  const kondzioNoKey = resolveSkillCheck(
    kondzioChoice.skillCheck,
    { ...base.stats, gadane: 3 },
    { ...base.flags, fifiQuestCompleted: false, paulinaRoute: false, rustTraceFound: false },
    [4, 3]
  );
  const kondzioWithKey = resolveSkillCheck(
    kondzioChoice.skillCheck,
    { ...base.stats, gadane: 3 },
    { ...base.flags, fifiQuestCompleted: true, paulinaRoute: false, rustTraceFound: false },
    [4, 3]
  );
  assert.equal(kondzioNoKey.success, false);
  assert.equal(kondzioWithKey.modifierTotal, kondzioNoKey.modifierTotal + 1);
  assert.equal(kondzioWithKey.success, true);

  const act5LogChoice = DIALOGUES.act5_cisza_4.choices?.find(
    (c) => c.id === 'a5_check_dualsign'
  );
  assert.ok(act5LogChoice?.skillCheck);
  const act5WithKey = resolveSkillCheck(
    act5LogChoice.skillCheck,
    { ...base.stats, skrypty: 3 },
    { ...base.flags, fifiQuestCompleted: true, rustTraceFound: false },
    [4, 3]
  );
  assert.equal(act5WithKey.modifierTotal, 1);

  // 6. Unique Act V Flager dialogue gated by fifiQuestCompleted
  const act5FifiChoice = DIALOGUES.act5_cisza_8.choices?.find(
    (c) => c.id === 'a5_fifi_drive_reveal'
  );
  assert.ok(act5FifiChoice);
  assert.equal(act5FifiChoice.showIfFlag, 'fifiQuestCompleted');
  assert.equal(act5FifiChoice.nextNodeId, 'act5_fifi_drive_1');

  // 7. Objectives point player to InPost Locker 404 on Street and local terminal in Capsule
  assert.ok(
    getCurrentObjective(2, 'street', {
      ...base.flags,
      fifiQuestStarted: true,
      fifiLockerOpened: false,
    }).includes('Skrytka 404')
  );
  assert.ok(
    getCurrentObjective(2, 'capsule', {
      ...base.flags,
      fifiQuestStarted: true,
      fifiDriveFound: true,
      fifiQuestCompleted: false,
    }).includes('offline')
  );
});

test('Relikt 1080 Ti: migration, thermal paste shop, negotiations, Flager monologue, 3 outcomes, Stream Duel +1 & Cyberspace perks', async () => {
  const { createCyberWorld, stepCyberWorld } = await import('./cyberspaceEngine');
  const base = createInitialState(true);

  // 1. Legacy save migration defaults all 12 GPU quest flags cleanly
  const migrated = migrateSavedState({
    act: 2,
    mapId: 'capsule',
    stats: { lutownica: 3, skrypty: 3, antyJulek: 3, ping: 20, kredyty: 120, autonomia: 2 },
    flags: { routerFixed: true, logsInspected: true },
  });
  assert.ok(migrated);
  assert.equal(migrated.flags.gpuQuestStarted, false);
  assert.equal(migrated.flags.gpuDefectFound, false);
  assert.equal(migrated.flags.gpuNegotiatedPrice, 150);
  assert.equal(migrated.flags.gpuBluffFailed, false);
  assert.equal(migrated.flags.gpuAcquired, false);
  assert.equal(migrated.flags.gpuBoughtBlind, false);
  assert.equal(migrated.flags.gpuServiced, false);
  assert.equal(migrated.flags.gpuOverheatingFault, false);
  assert.equal(migrated.flags.gpuOutcome, 'none');
  assert.equal(migrated.flags.gpuQuestCompleted, false);
  assert.equal(migrated.flags.rysiekClosed, false);
  assert.equal(migrated.flags.boughtThermalPaste, false);

  // 2. Neo-Vinted thermal_paste (25 K) sets boughtThermalPaste flag
  const pasteRes = buyShopItem(migrated, 'thermal_paste');
  assert.equal(pasteRes.nextState.flags.boughtThermalPaste, true);
  assert.equal(pasteRes.nextState.stats.kredyty, 95);

  // 3. Miner auto-success drops negotiated price to 50 K and grants +25 XP
  const minerChoice = DIALOGUES.street_rysiek_intro.choices?.find(
    (c) => c.id === 'gpu_inspect_miner_auto'
  );
  assert.ok(minerChoice?.effects);
  assert.equal(minerChoice.showIfFlag, 'minerDiscovered');
  const afterMinerInspect = applyDialogueEffect(migrated, minerChoice.effects);
  assert.equal(afterMinerInspect.flags.gpuNegotiatedPrice, 50);
  assert.equal(afterMinerInspect.flags.gpuDefectFound, true);
  assert.equal(afterMinerInspect.xp, 25);

  // 4. Failed CWANIACTWO bluff inflates price to 180 K
  const bluffChoice = DIALOGUES.street_rysiek_intro.choices?.find(
    (c) => c.id === 'gpu_bluff_drone'
  );
  assert.ok(bluffChoice?.skillCheck?.failureEffects);
  const afterBluffFail = applyDialogueEffect(migrated, bluffChoice.skillCheck.failureEffects);
  assert.equal(afterBluffFail.flags.gpuBluffFailed, true);
  assert.equal(afterBluffFail.flags.gpuNegotiatedPrice, 180);

  // 5. Flager monologue technical reaction awards +5 Autonomii
  const techReact = DIALOGUES.gpu_capsule_monologue_3.choices?.find(
    (c) => c.id === 'gpu_react_tech'
  );
  assert.ok(techReact?.effects);
  const afterTechReact = applyDialogueEffect(migrated, techReact.effects);
  assert.equal(afterTechReact.stats.autonomia, migrated.stats.autonomia + 1);

  // 6. All 3 Stage 3 endings apply exact rewards & remove raw gtx_1080_ti item
  const withCard = {
    ...migrated,
    flags: { ...migrated.flags, gpuAcquired: true, gpuServiced: true, gpuOverheatingFault: true },
    inventory: [
      ...migrated.inventory,
      { id: 'gtx_1080_ti', name: 'GTX 1080 Ti', description: 'GPU', category: 'hardware' as const, quantity: 1 },
    ],
  };

  const mountChoice = DIALOGUES.gpu_capsule_decision.choices?.find(
    (c) => c.id === 'gpu_decide_mount'
  );
  const sellChoice = DIALOGUES.gpu_capsule_decision.choices?.find(
    (c) => c.id === 'gpu_decide_sell'
  );
  const flagerChoice = DIALOGUES.gpu_capsule_decision.choices?.find(
    (c) => c.id === 'gpu_decide_flager'
  );
  assert.ok(mountChoice?.effects && sellChoice?.effects && flagerChoice?.effects);

  const mounted = applyDialogueEffect(withCard, mountChoice.effects);
  assert.equal(mounted.flags.gpuOutcome, 'mounted');
  assert.equal(mounted.flags.gpuQuestCompleted, true);
  assert.equal(mounted.stats.autonomia, withCard.stats.autonomia + 2);
  assert.equal(mounted.xp, 100);
  assert.equal(mounted.inventory.some((i) => i.id === 'gtx_1080_ti'), false);
  assert.equal(mounted.inventory.some((i) => i.id === 'perk_zlota_era_krzemu'), true);

  const sold = applyDialogueEffect(withCard, sellChoice.effects);
  assert.equal(sold.flags.gpuOutcome, 'sold');
  assert.equal(sold.flags.gpuOverheatingFault, false);
  assert.equal(sold.flags.gpuQuestCompleted, true);
  assert.equal(sold.stats.kredyty, withCard.stats.kredyty + 300);
  assert.equal(sold.xp, 80);

  const gifted = applyDialogueEffect(withCard, flagerChoice.effects);
  assert.equal(gifted.flags.gpuOutcome, 'gifted_flager');
  assert.equal(gifted.flags.gpuOverheatingFault, false);
  assert.equal(gifted.flags.gpuQuestCompleted, true);
  assert.equal(gifted.stats.autonomia, withCard.stats.autonomia + 1);
  assert.equal(gifted.xp, 90);
  assert.equal(gifted.inventory.some((i) => i.id === 'perk_flager_1080ti_uplink'), true);

  // 7. Act III Stream Duel +1 modifier from Złota Era Krzemu (mounted)
  const callerOptWithCheck = STREAM_CALLERS.flatMap((c) => c.turns)
    .flatMap((t) => t.options)
    .find((o) => Boolean(o.skillCheck));
  assert.ok(callerOptWithCheck?.skillCheck);
  const resNoGpu = resolveStreamOptionChoice(
    callerOptWithCheck,
    50,
    50,
    { ...base.stats, [callerOptWithCheck.skillCheck.stat]: 3 },
    { ...base.flags, gpuOutcome: 'none' },
    [3, 3]
  );
  const resWithGpu = resolveStreamOptionChoice(
    callerOptWithCheck,
    50,
    50,
    { ...base.stats, [callerOptWithCheck.skillCheck.stat]: 3 },
    { ...base.flags, gpuOutcome: 'mounted' },
    [3, 3]
  );
  assert.ok(resNoGpu.roll && resWithGpu.roll);
  assert.equal(resWithGpu.roll.modifierTotal, resNoGpu.roll.modifierTotal + 1);
  assert.equal(resWithGpu.roll.total, resNoGpu.roll.total + 1);

  // 8. Act IV Cyberspace perks: -15% cooldown (goldenSilicon) & 1st-hit shield (flagerGpuAegis)
  const wNormal = createCyberWorld(3, false, false, false, {
    goldenSilicon: false,
    flagerGpuAegis: false,
  });
  const wGolden = createCyberWorld(3, false, false, false, {
    goldenSilicon: true,
    flagerGpuAegis: false,
  });
  stepCyberWorld(wNormal, 0.016, { left: false, right: false, up: false, down: false, fireHeld: true, bombPressed: false });
  stepCyberWorld(wGolden, 0.016, { left: false, right: false, up: false, down: false, fireHeld: true, bombPressed: false });
  assert.ok(wGolden.player.fireCooldown < wNormal.player.fireCooldown);
  assert.ok(Math.abs(wGolden.player.fireCooldown / wNormal.player.fireCooldown - 0.85) < 0.03);

  const wFlager = createCyberWorld(3, false, false, false, {
    goldenSilicon: false,
    flagerGpuAegis: true,
  });
  assert.equal(wFlager.player.flagerAegisCharges, 1);
  wFlager.player.invulnTimer = 0;
  const startShield = wFlager.player.shield;
  const startLives = wFlager.player.lives;
  // Spawn an enemy bullet directly on the player to trigger damagePlayer()
  wFlager.bullets.push({
    id: 999,
    x: wFlager.player.x,
    y: wFlager.player.y,
    vx: 0,
    vy: 0,
    radius: 10,
    damage: 1,
    fromPlayer: false,
    kind: 'enemy_orb',
    life: 2,
  });
  stepCyberWorld(wFlager, 0.016, { left: false, right: false, up: false, down: false, fireHeld: false, bombPressed: false });
  assert.equal(wFlager.player.flagerAegisCharges, 0);
  assert.equal(wFlager.player.shield, startShield);
  assert.equal(wFlager.player.lives, startLives);

  // 9. Act II Objectives reflect Relikt 1080 Ti on Street and Capsule
  assert.ok(
    getCurrentObjective(2, 'street', {
      ...base.flags,
      gpuQuestStarted: true,
      gpuAcquired: false,
    }).includes('Ryśka')
  );
  assert.ok(
    getCurrentObjective(2, 'capsule', {
      ...base.flags,
      gpuQuestStarted: true,
      gpuAcquired: true,
      gpuQuestCompleted: false,
    }).includes('1080 Ti')
  );
});

test('Zaułek za CyberBlokiem 4: separate alley map holds Rysiek, InPost 404, Paulina crate and connects cleanly to Street', () => {
  const streetIds = new Set(MAPS.street.interactables.map((o) => o.id));
  const alleyIds = new Set(MAPS.alley.interactables.map((o) => o.id));

  // Street road is cleared of alley props and exposes the eastern passage
  assert.equal(streetIds.has('street_to_alley'), true);
  assert.equal(streetIds.has('street_rysiek_stall'), false);
  assert.equal(streetIds.has('street_inpost_locker'), false);
  assert.equal(streetIds.has('street_paulina_crate'), false);
  assert.equal(streetIds.has('street_shed_door'), true);
  assert.equal(streetIds.has('street_transformer'), true);

  // Alley contains the return passage + all 3 moved alley props
  assert.equal(alleyIds.has('alley_to_street'), true);
  assert.equal(alleyIds.has('street_rysiek_stall'), true);
  assert.equal(alleyIds.has('street_inpost_locker'), true);
  assert.equal(alleyIds.has('street_paulina_crate'), true);

  // Spawn tiles for both transitions are open walkable floor
  assert.equal(MAPS.alley.grid[3][2], 0);
  assert.equal(MAPS.street.grid[6][12], 0);

  // Objectives guide player cleanly on both Street and Alley
  const base = createInitialState(true);
  assert.ok(
    getCurrentObjective(2, 'street', {
      ...base.flags,
      gpuQuestStarted: true,
    }).includes('Zaułka')
  );
  assert.ok(
    getCurrentObjective(2, 'alley', {
      ...base.flags,
      gpuQuestStarted: true,
    }).includes('Ryśka')
  );
  assert.ok(
    getCurrentObjective(2, 'alley', {
      ...base.flags,
      fifiQuestStarted: true,
    }).includes('InPost-2026')
  );
  assert.ok(
    getCurrentObjective(1, 'alley', {
      ...base.flags,
      kartofelQuestStarted: true,
    }).includes('Hydroponika')
  );

  // Save migration preserves mapId === 'alley'
  const migrated = migrateSavedState({
    ...base,
    act: 2,
    mapId: 'alley',
    playerX: 4.5,
    playerY: 3.5,
  });
  assert.ok(migrated);
  assert.equal(migrated.mapId, 'alley');
});

test('Czerwony Piksel Sąsiada 4B: flags, dialogue graph, item pickups, outcomes, and objectives', () => {
  const base = createInitialState(true);
  assert.equal(base.flags.redPixelQuestStarted, false);
  assert.equal(base.flags.redPixelResistorFound, false);
  assert.equal(base.flags.redPixelHostsDumped, false);
  assert.equal(base.flags.redPixelOutcome, 'none');
  assert.equal(base.flags.redPixelCompleted, false);

  // Validate all Red Pixel dialogue nodes exist and link cleanly
  const redPixelIds = [
    'redpixel_intro',
    'redpixel_hub',
    'redpixel_dns_win',
    'redpixel_dns_fail',
    'redpixel_solder_win',
    'redpixel_solder_fail',
    'redpixel_hijack_win',
    'redpixel_hijack_fail',
    'redpixel_tape_win',
    'redpixel_tape_fail',
    'redpixel_after_done',
    'redpixel_router_hosts',
  ];
  for (const id of redPixelIds) {
    const node = DIALOGUES[id];
    assert.ok(node, `Missing dialogue node: ${id}`);
    if (node.nextNodeId) {
      assert.ok(DIALOGUES[node.nextNodeId], `Broken nextNodeId ${node.nextNodeId} in ${id}`);
    }
    for (const c of node.choices ?? []) {
      if (c.nextNodeId) {
        assert.ok(DIALOGUES[c.nextNodeId], `Broken choice nextNodeId ${c.nextNodeId} in ${id}`);
      }
      if (c.skillCheck) {
        assert.ok(DIALOGUES[c.skillCheck.successNodeId], `Broken successNodeId in ${id}`);
        assert.ok(DIALOGUES[c.skillCheck.failureNodeId], `Broken failureNodeId in ${id}`);
      }
    }
  }

  // 1. Start quest from act1_neighbor_after_awake
  const startChoice = DIALOGUES.act1_neighbor_after_awake.choices?.find(
    (c) => c.id === 'redpixel_start_awake'
  );
  assert.ok(startChoice?.effects);
  let state = applyDialogueEffect(base, startChoice.effects);
  assert.equal(state.flags.redPixelQuestStarted, true);
  assert.ok(
    getCurrentObjective(1, 'street', state.flags).includes('Czerwony Piksel')
  );
  assert.ok(
    getCurrentObjective(1, 'corridor', state.flags).includes('Czerwony Piksel')
  );

  // 2. Loot resistor from street_ewaste_inspect and finish via soldered_clean
  const resistorChoice = DIALOGUES.street_ewaste_inspect.choices?.find(
    (c) => c.id === 'street_ewaste_resistor'
  );
  assert.ok(resistorChoice?.effects);
  state = applyDialogueEffect(state, resistorChoice.effects);
  assert.equal(state.flags.redPixelResistorFound, true);
  assert.ok(state.inventory.some((i) => i.id === 'resistor_470'));
  assert.ok(
    getCurrentObjective(1, 'corridor', state.flags).includes('Wróć do Sąsiada 4B')
  );

  const solderChoice = DIALOGUES.redpixel_hub.choices?.find(
    (c) => c.id === 'redpixel_try_solder'
  );
  assert.ok(solderChoice?.skillCheck?.successEffects);
  const solderedState = applyDialogueEffect(state, solderChoice.skillCheck.successEffects);
  assert.equal(solderedState.flags.redPixelCompleted, true);
  assert.equal(solderedState.flags.redPixelOutcome, 'soldered_clean');
  assert.ok(solderedState.inventory.some((i) => i.id === 'alfa_beacon_chip'));

  // 3. Verify patched_dns path rewards & epilogue note
  const hostsChoice = DIALOGUES.redpixel_router_hosts.choices?.find(
    (c) => c.id === 'redpixel_router_dump'
  );
  assert.ok(hostsChoice?.effects);
  const withHosts = applyDialogueEffect(state, hostsChoice.effects);
  assert.equal(withHosts.flags.redPixelHostsDumped, true);
  assert.ok(withHosts.inventory.some((i) => i.id === 'hosts_alfablok'));

  const dnsChoice = DIALOGUES.redpixel_hub.choices?.find(
    (c) => c.id === 'redpixel_try_dns'
  );
  assert.ok(dnsChoice?.skillCheck?.successEffects);
  const patchedState = applyDialogueEffect(withHosts, dnsChoice.skillCheck.successEffects);
  assert.equal(patchedState.flags.redPixelCompleted, true);
  assert.equal(patchedState.flags.redPixelOutcome, 'patched_dns');
  assert.equal(patchedState.stats.kredyty, withHosts.stats.kredyty + 45);
  assert.ok(patchedState.inventory.some((i) => i.id === 'mocne_2031'));
  const ending = resolveEnding(patchedState.flags, patchedState.stats, 'cisza_radiowa');
  assert.ok(ending.summary.includes('zielonym światłem'));
});

test('NPC relationship tiers and dialogue toneVariants adapt dynamically to flags & stats', () => {
  const base = createInitialState();

  // Flager: tense when talkedBackAct1, trusted when gifted 1080 Ti + sharedLastCig
  const flagerNeutral = getNpcRelationship('flager', base.flags, base.stats);
  assert.equal(flagerNeutral.tier, 'neutral');
  assert.equal(flagerNeutral.label, 'SZORSTKO');

  const flagerTense = getNpcRelationship(
    'flager',
    { ...base.flags, talkedBackAct1: true },
    base.stats
  );
  assert.equal(flagerTense.tier, 'tense');
  const tenseBlik = resolveDialoguePresentation(
    DIALOGUES.act1_flager_blik,
    { ...base.flags, talkedBackAct1: true },
    base.stats
  );
  assert.ok(tenseBlik.text.includes('porannym pyskowaniu'));
  assert.equal(tenseBlik.relationship?.label, 'NAPIĘCIE');

  const flagerTrustedFlags = {
    ...base.flags,
    gpuOutcome: 'gifted_flager' as const,
    sharedLastCig: true,
  };
  const flagerTrusted = getNpcRelationship('flager', flagerTrustedFlags, base.stats);
  assert.equal(flagerTrusted.tier, 'trusted');
  const trustedFinale = resolveDialoguePresentation(
    DIALOGUES.act5_cisza_8,
    flagerTrustedFlags,
    base.stats
  );
  assert.ok(trustedFinale.text.includes('dobrze było robić z tobą'));

  // Kondzio: hostile after kondzioExposed changes text AND renegotiation choice label
  const kondzioHostileFlags = { ...base.flags, kondzioExposed: true };
  const kondzioPres = resolveDialoguePresentation(
    DIALOGUES.act2_kondzio_choice,
    kondzioHostileFlags,
    base.stats
  );
  assert.equal(kondzioPres.relationship?.tier, 'hostile');
  assert.ok(kondzioPres.text.includes('Nie musimy się lubić'));
  const ch7030 = DIALOGUES.act2_kondzio_choice.choices?.find((c) => c.id === 'a2_enter_7030');
  assert.ok(ch7030);
  assert.ok(resolveChoiceLabel(ch7030, kondzioPres.relationship).includes('wyrolować'));

  // Sąsiad 4B: distinct aftermath tone per redPixelOutcome
  const sasiadHijacked = resolveDialoguePresentation(
    DIALOGUES.redpixel_after_done,
    { ...base.flags, redPixelOutcome: 'hijacked_ads' },
    base.stats
  );
  assert.ok(sasiadHijacked.text.includes('twój baner lata mi po lewym oku'));

  const sasiadTrusted = resolveDialoguePresentation(
    DIALOGUES.redpixel_after_done,
    {
      ...base.flags,
      neighborState: 'awakened',
      vendingState: 'hacked_free',
      redPixelOutcome: 'soldered_clean',
    },
    base.stats
  );
  assert.equal(sasiadTrusted.relationship?.tier, 'trusted');
  assert.ok(sasiadTrusted.text.includes('drzwi 4B masz zawsze otwarte'));

  // Melci & Rysiek & Witek tone variants
  const melciJulek = resolveDialoguePresentation(
    DIALOGUES.street_melci_1,
    base.flags,
    { ...base.stats, antyJulek: 0 }
  );
  assert.ok(melciJulek.text.includes('skwaszony Julek'));

  const rysiekBluffFail = resolveDialoguePresentation(
    DIALOGUES.street_rysiek_intro,
    { ...base.flags, gpuBluffFailed: true },
    base.stats
  );
  assert.equal(rysiekBluffFail.relationship?.tier, 'hostile');
  assert.ok(rysiekBluffFail.text.includes('180 Kredytów'));

  const witekRespected = resolveDialoguePresentation(
    DIALOGUES.act5_freeze_1,
    { ...base.flags, witek2025Defied: true, droneInspected: true, logsInspected: true },
    base.stats
  );
  assert.equal(witekRespected.relationship?.tier, 'warm');
  assert.ok(witekRespected.text.includes('Zajrzałeś w logi z 2025'));
});

test('DIALOGUES graph integrity: all transitions and toneVariants are valid and non-empty', () => {
  const ids = new Set(Object.keys(DIALOGUES));
  for (const [id, node] of Object.entries(DIALOGUES)) {
    assert.equal(node.id, id);
    assert.ok(node.text.trim().length > 0, `Empty text in node ${id}`);
    if (node.nextNodeId) {
      assert.ok(ids.has(node.nextNodeId), `Missing nextNodeId ${node.nextNodeId} in ${id}`);
    }
    if (node.toneVariants) {
      for (const tv of node.toneVariants) {
        assert.ok(tv.text.trim().length > 0, `Empty toneVariant text in ${id}`);
      }
    }
    if (node.choices) {
      for (const ch of node.choices) {
        assert.ok(ch.label.trim().length > 0, `Empty choice label in ${id}/${ch.id}`);
        if (ch.nextNodeId) {
          assert.ok(ids.has(ch.nextNodeId), `Missing choice nextNodeId ${ch.nextNodeId} in ${id}`);
        }
        if (ch.skillCheck) {
          assert.ok(
            ids.has(ch.skillCheck.successNodeId),
            `Missing successNodeId ${ch.skillCheck.successNodeId} in ${id}`
          );
          assert.ok(
            ids.has(ch.skillCheck.failureNodeId),
            `Missing failureNodeId ${ch.skillCheck.failureNodeId} in ${id}`
          );
        }
      }
    }
  }
});

test('TPP locomotion: computeCameraRelativeMove rotates screen input by camera yaw', () => {
  // At camYaw = 0: forward (inputY = -1) goes to (0, -1), right (inputX = 1) goes to (1, 0)
  const fwd0 = computeCameraRelativeMove(0, -1, 0);
  assert.ok(Math.abs(fwd0.dx) < 1e-6);
  assert.ok(Math.abs(fwd0.dz - -1) < 1e-6);
  assert.equal(fwd0.magnitude, 1);

  const right0 = computeCameraRelativeMove(1, 0, 0);
  assert.ok(Math.abs(right0.dx - 1) < 1e-6);
  assert.ok(Math.abs(right0.dz) < 1e-6);

  // At camYaw = +PI/2 (camera on +X looking toward -X): forward = (-1, 0), right = (0, -1)
  const fwd90 = computeCameraRelativeMove(0, -1, Math.PI / 2);
  assert.ok(Math.abs(fwd90.dx - -1) < 1e-6);
  assert.ok(Math.abs(fwd90.dz) < 1e-6);

  const right90 = computeCameraRelativeMove(1, 0, Math.PI / 2);
  assert.ok(Math.abs(right90.dx) < 1e-6);
  assert.ok(Math.abs(right90.dz - -1) < 1e-6);
});

test('TPP locomotion: computeTargetSpeed provides slow walk, natural walk, and jog tiers', () => {
  const base = 2.2;
  const walk = base * WALK_PACE_FACTOR;
  const slowWalk = computeTargetSpeed(base, 0.3, false, false);
  const fullWalk = computeTargetSpeed(base, 1.0, false, false);
  const fullSprint = computeTargetSpeed(base, 1.0, true, false);
  const debuffSprint = computeTargetSpeed(base, 1.0, true, true);

  assert.ok(slowWalk > 0.6 && slowWalk < fullWalk);
  assert.ok(Math.abs(fullWalk - walk) < 1e-6);
  // Natural walking pace for a 1.54-tile-tall character (UE5 walk cadence), below the jog threshold
  assert.ok(fullWalk > 1.2 && fullWalk < 1.6);
  assert.ok(fullWalk < RUN_ANIM_SPEED_THRESHOLD);
  assert.ok(Math.abs(fullSprint - walk * SPRINT_SPEED_MULTIPLIER) < 1e-6);
  assert.ok(fullSprint > RUN_ANIM_SPEED_THRESHOLD);
  assert.ok(Math.abs(debuffSprint - walk * SPRINT_DEBUFF_MULTIPLIER) < 1e-6);
  assert.ok(debuffSprint < fullSprint);
});

test('TPP locomotion: stepCharacterVelocity accelerates, caps and brakes like UE5 CharacterMovement', () => {
  const dt = 1 / 60;
  let v = { vx: 0, vz: 0 };
  let t = 0;
  while (Math.hypot(v.vx, v.vz) < 1.4 - 1e-6 && t < 2) {
    v = stepCharacterVelocity(v.vx, v.vz, 0, -1, 1.4, dt);
    t += dt;
  }
  // Reaches walking speed quickly (~0.2 s) and never exceeds it
  assert.ok(t > 0.1 && t < 0.35, `accel time ${t}`);
  for (let i = 0; i < 30; i++) v = stepCharacterVelocity(v.vx, v.vz, 0, -1, 1.4, dt);
  assert.ok(Math.abs(Math.hypot(v.vx, v.vz) - 1.4) < 1e-6);
  assert.ok(v.vz < 0 && Math.abs(v.vx) < 1e-9);

  // Turning 90 degrees: friction swings velocity toward the new input without overshooting speed
  let turn = { ...v };
  for (let i = 0; i < 20; i++) turn = stepCharacterVelocity(turn.vx, turn.vz, 1, 0, 1.4, dt);
  assert.ok(turn.vx > 1.2 && Math.abs(turn.vz) < 0.15);
  assert.ok(Math.hypot(turn.vx, turn.vz) <= 1.4 + 1e-9);

  // Releasing input brakes to a full stop in a short, deterministic time
  let stop = { ...v };
  let stopT = 0;
  while (Math.hypot(stop.vx, stop.vz) > 0 && stopT < 2) {
    stop = stepCharacterVelocity(stop.vx, stop.vz, 0, 0, 0, dt);
    stopT += dt;
  }
  assert.ok(stopT > 0.05 && stopT < 0.25, `stop time ${stopT}`);

  // Releasing sprint brakes down to the walk cap instead of snapping
  const slowed = stepCharacterVelocity(0, -2.9, 0, -1, 1.4, dt);
  const slowedSpeed = Math.hypot(slowed.vx, slowed.vz);
  assert.ok(slowedSpeed < 2.9 && slowedSpeed > 1.4);
});

test('TPP locomotion: stepYawTowards turns at a constant rate along the shortest arc', () => {
  const rate = 9;
  const dt = 0.05;
  const step = stepYawTowards(0, Math.PI / 2, rate, dt);
  assert.ok(Math.abs(step - rate * dt) < 1e-9);
  // Wraps across +/-PI instead of spinning the long way round
  const wrapped = stepYawTowards(Math.PI - 0.1, -Math.PI + 0.1, rate, dt);
  assert.ok(wrapped > Math.PI - 0.1 || wrapped < -Math.PI + 0.2);
  // Snaps exactly onto the target when within one step
  assert.equal(stepYawTowards(0.2, 0.25, rate, dt), 0.25);
});

test('TPP chase camera: auto-follow avoids 180-spin when walking back and spring-arm clamps against walls', () => {
  // Walking straight backward should NOT spin the camera around
  const yawBack = computeTppAutoFollowYaw(0, 0, 0, 1, 2.2, 0.1);
  assert.equal(yawBack, 0);

  // Steering laterally rotates camera smoothly behind player
  const yawSteer = computeTppAutoFollowYaw(0, Math.PI / 2, 1, 0, 2.2, 0.25);
  assert.notEqual(yawSteer, 0);

  // Spring-arm pulls camera inward when a wall blocks tile z >= 5
  const clamped = computeCameraWallClamp(
    3.5,
    3.5,
    3.5,
    7.0,
    9,
    7,
    (_tx, tz) => tz >= 5,
    1.05
  );
  assert.ok(clamped.z < 5.0, `Expected camera z < 5.0, got ${clamped.z}`);
  assert.ok(clamped.hitFraction < 1);
});



test('High PING penalizes active checks: -1 at 120 ms, -2 at 180 ms', () => {
  assert.equal(getPingPenalty(60), 0);
  assert.equal(getPingPenalty(119), 0);
  assert.equal(getPingPenalty(120), -1);
  assert.equal(getPingPenalty(179), -1);
  assert.equal(getPingPenalty(180), -2);
  assert.equal(getPingPenalty(250), -2);

  const base = createInitialState(true);
  const check: SkillCheckDef = {
    id: 'gadane:test_ping',
    stat: 'gadane',
    difficulty: 10,
    kind: 'white',
    successNodeId: 'win',
    failureNodeId: 'fail',
  };
  const stats = { ...base.stats, gadane: 3, ping: 190 };
  // 2+2 dice + 3 stat - 2 lag = 5
  const laggy = resolveSkillCheck(check, stats, { ...base.flags, nuggetsyDebuff: false }, [2, 2], 2);
  assert.equal(laggy.modifierTotal, -2);
  assert.equal(laggy.total, 5);
  assert.ok(laggy.modifierLabels.some((l) => l.includes('PING 190')));
});

test('HEP below 60% gives -1 LUTOWNICA and slower movement', () => {
  const base = createInitialState(true);
  const healthy = { ...base.flags, nuggetsyDebuff: false };
  const exhausted = { ...healthy, hepDamage: 45 }; // 100 - 45 = 55%
  assert.equal(isHepExhausted(2, healthy), false);
  assert.equal(isHepExhausted(2, exhausted), true);
  // Act V base HEP is 64% -> a slap (-15) pushes it under the threshold
  assert.equal(isHepExhausted(5, healthy), false);
  assert.equal(isHepExhausted(5, { ...healthy, melciSlapped: true }), true);

  const stats = { ...base.stats, ping: 40 };
  assert.equal(computeConditionModifiers('lutownica', stats, exhausted, 2).bonus, -1);
  assert.equal(computeConditionModifiers('skrypty', stats, exhausted, 2).bonus, 0);

  const fast = getPlayerMoveSpeed(healthy, stats, 2);
  const slow = getPlayerMoveSpeed(exhausted, stats, 2);
  assert.ok(slow < fast);
  assert.equal(Number((slow / fast).toFixed(2)), 0.88);
});

test('White Check can be retried after gaining a new modifier (not only a stat point)', () => {
  const base = createInitialState(true);
  const flags = { ...base.flags, nuggetsyDebuff: false };
  const stats = { ...base.stats, skrypty: 3, ping: 40 };
  const choice = {
    id: 'hack',
    label: 'Zhakuj',
    skillCheck: {
      id: 'skrypty:test_retry',
      stat: 'skrypty' as const,
      difficulty: 12,
      kind: 'white' as const,
      modifiers: [{ flag: 'hasBasementPassword' as const, bonus: 2, label: 'Hasło' }],
      successNodeId: 'win',
      failureNodeId: 'fail',
    },
  };
  const failedAt = getEffectiveCheckValue(choice.skillCheck, stats, flags, 1);
  assert.equal(failedAt, 3);
  const failed = { [choice.skillCheck.id]: failedAt };

  assert.equal(canSelectChoice(choice, stats, flags, failed, {}, 1).allowed, false);
  // New story modifier unlocks the retry
  assert.equal(
    canSelectChoice(choice, stats, { ...flags, hasBasementPassword: true }, failed, {}, 1).allowed,
    true
  );
  // Worse conditions (lag) keep it locked even with the same stat
  assert.equal(canSelectChoice(choice, { ...stats, ping: 200 }, flags, failed, {}, 1).allowed, false);
});

test('Passive checks: SKRYPTY and ANTY-JULEK have terminal/log and Flager passives', () => {
  const passives = Object.values(DIALOGUES as Record<string, DialogueNode>).flatMap(
    (n) => n.passiveChecks ?? []
  );
  const ids = passives.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, 'passive ids must be unique');
  assert.ok(passives.filter((p) => p.stat === 'skrypty').length >= 4);
  assert.ok(passives.filter((p) => p.stat === 'antyJulek').length >= 3);
});

test('Endings: Architekt needs AUTONOMIA 6 + red ANTY-JULEK check, Symbioza a red SKRYPTY check', () => {
  const node = (DIALOGUES as Record<string, DialogueNode>).act5_cisza_9;
  const architekt = node.choices!.find((c) => c.id === 'end_architekt')!;
  const symbioza = node.choices!.find((c) => c.id === 'end_symbioza')!;
  const canon = node.choices!.find((c) => c.id === 'end_cisza_radiowa')!;

  assert.equal(architekt.req?.stat, 'autonomia');
  assert.equal(architekt.req?.min, 6);
  assert.equal(architekt.skillCheck?.stat, 'antyJulek');
  assert.equal(architekt.skillCheck?.kind, 'red');
  assert.equal(symbioza.flagReq, 'rustTraceFound');
  assert.equal(symbioza.skillCheck?.stat, 'skrypty');
  assert.equal(symbioza.skillCheck?.kind, 'red');
  assert.equal(canon.skillCheck, undefined);

  for (const sc of [architekt.skillCheck!, symbioza.skillCheck!]) {
    const ok = (DIALOGUES as Record<string, DialogueNode>)[sc.successNodeId];
    const fail = (DIALOGUES as Record<string, DialogueNode>)[sc.failureNodeId];
    assert.ok(ok?.choices?.some((c) => c.effects?.triggerVictory), `${sc.id} success must lead to victory`);
    assert.equal(fail?.nextNodeId, 'act5_cisza_9');
  }

  const base = createInitialState(true);
  const lowAuto = { ...base.stats, autonomia: 5 };
  assert.equal(canSelectChoice(architekt, lowAuto, base.flags, {}, {}, 5).allowed, false);
  assert.equal(canSelectChoice(architekt, { ...lowAuto, autonomia: 6 }, base.flags, {}, {}, 5).allowed, true);
  assert.equal(
    canSelectChoice(architekt, { ...lowAuto, autonomia: 6 }, base.flags, {}, { [architekt.skillCheck!.id]: true }, 5).allowed,
    false
  );
});

test('Stream camera warns about unfinished side quests (point of no return)', () => {
  const base = createInitialState(true);
  assert.deepEqual(getUnfinishedSideQuests(base.flags), []);
  const flags = {
    ...base.flags,
    gpuQuestStarted: true,
    fifiQuestStarted: true,
    fifiQuestCompleted: true,
    redPixelQuestStarted: true,
  };
  assert.deepEqual(getUnfinishedSideQuests(flags), ['Relikt 1080 Ti', 'Czerwony Piksel Sąsiada 4B']);
  assert.deepEqual(getUnfinishedSideQuests({ ...flags, rysiekClosed: true, redPixelCompleted: true }), []);

  const warn = (DIALOGUES as Record<string, DialogueNode>).act3_stream_point_of_no_return;
  assert.ok(warn.choices?.some((c) => c.nextNodeId === 'act3_stream_intro_1'));
  assert.ok(warn.choices?.some((c) => !c.nextNodeId && !c.effects));
});

test('Act II fixes: Fifi check failure has its own beat, Paulina proof boosts the 70/30 bluff', () => {
  const D = DIALOGUES as Record<string, DialogueNode>;
  const clash = D.act2_fagatka_clash.choices!.find((c) => c.skillCheck)!.skillCheck!;
  assert.equal(clash.failureNodeId, 'act2_fifi_truth_fail');
  assert.equal(D.act2_fifi_truth_fail.nextNodeId, 'act2_kondzio_logs');

  const bluff = D.act2_kondzio_choice.choices!.find((c) => c.skillCheck)!.skillCheck!;
  assert.ok(bluff.modifiers?.some((m) => m.flag === 'paulinaGlitchProven'));
  const paulinaCheck = D.act2_after_logs.choices!.find((c) => c.skillCheck)!.skillCheck!;
  assert.equal(paulinaCheck.successEffects?.flags?.paulinaGlitchProven, true);

  // No Act I/II check below the new floor of 8
  for (const [id, n] of Object.entries(D)) {
    if (/^act[345]|^stream/.test(id)) continue;
    for (const c of n.choices ?? []) {
      if (c.skillCheck) assert.ok(c.skillCheck.difficulty >= 8, `${c.skillCheck.id} < 8`);
    }
  }
});

test('Minority Control: Danek quest runs three cycles through dialogue effects', () => {
  const D = DIALOGUES as Record<string, DialogueNode>;

  // Old saves get the quest in its starting state.
  const migrated = migrateSavedState({
    act: 1,
    mapId: 'corridor',
    stats: { lutownica: 3, skrypty: 3, antyJulek: 3, ping: 20, kredyty: 50, autonomia: 1 },
    flags: { tookJacket: true },
  });
  assert.ok(migrated);
  assert.equal(migrated.flags.danekStage, 'unmet');
  assert.equal(migrated.flags.danekMapUnlocked, false);
  assert.equal(getDanekDenDialogue(migrated.flags, 1), 'danek_intro_1');

  let state: GameState = { ...createInitialState(true), act: 1, mapId: 'danek_den' };
  const choose = (nodeId: string, choiceId: string) => {
    const choice = D[nodeId].choices!.find((c) => c.id === choiceId);
    assert.ok(choice, `${nodeId}/${choiceId}`);
    assert.ok(isChoiceVisible(choice, state.flags), `${choiceId} should be visible`);
    if (choice.effects) state = applyDialogueEffect(state, choice.effects);
    return choice;
  };
  const enter = (nodeId: string) => {
    if (D[nodeId].effects) state = applyDialogueEffect(state, D[nodeId].effects!);
  };
  const has = (id: string) => state.inventory.some((i) => i.id === id && i.quantity > 0);

  // Intro: the verbatim conversation, then the recipe; Danek reveals the miner.
  assert.match(D.danek_intro_2.text, /wydział prewencji czasoprzestrzennej/);
  assert.equal(D.danek_intro_3.speaker, 'fagatka');
  choose('danek_intro_4', 'danek_intro_accept');
  assert.equal(state.flags.danekStage, 'c1_gather');
  assert.equal(state.flags.danekMinerTip, true);
  // Danek only points at the cable; the find itself happens at the junction box.
  enter('danek_miner_tip');
  assert.equal(state.flags.minerDiscovered, true);
  assert.ok(getUnfinishedSideQuests(state.flags).includes('Minority Control'));
  assert.equal(getDanekDenDialogue(state.flags, 1), 'danek_c1_waiting');
  assert.match(getCurrentObjective(1, 'danek_den', state.flags), /Brakuje: koncentrat/);

  // Cycle 1 ingredients are injected into the miner, Rysiek and vending conversations.
  choose('act1_miner_after_cut', 'danek_c1_take_coolant');
  choose('street_rysiek_before_act2', 'danek_c1_ask_rysiek');
  assert.equal(D.danek_c1_ing2_rysiek.text, 'Znowu ten wariat coś gotuje? Weź to, tylko nie mów, że ode mnie.');
  choose('act1_vending', 'danek_c1_take_lichen');
  assert.ok(has('danek_coolant') && has('danek_cap_dust') && has('danek_catalyst'));
  // Collected ingredients hide their choice, including the Cyber-Milk shortcut.
  const lichen = D.act1_vending.choices!.find((c) => c.id === 'danek_c1_take_lichen')!;
  assert.equal(isChoiceVisible(lichen, state.flags), false);
  assert.equal(getDanekDenDialogue(state.flags, 1), 'danek_c1_brew_1');

  enter('danek_c1_brew_1');
  assert.equal(state.flags.danekStage, 'c1_vision');
  assert.equal(state.flags.danekIng1, false);
  assert.ok(!has('danek_coolant') && !has('danek_cap_dust') && !has('danek_catalyst'));
  assert.match(getCurrentObjective(1, 'street', state.flags), /bezpiecznik/);

  // Target A: brute force always works but costs HEP.
  choose('shed_transformer_inspect', 'danek_c1_open_fuse_box');
  const dmgBefore = state.flags.hepDamage;
  choose('danek_c1_target_1', 'danek_c1_target_brute');
  assert.equal(state.flags.danekStage, 'c1_target');
  assert.ok(state.flags.hepDamage > dmgBefore);

  const kredyty = state.stats.kredyty;
  enter('danek_c1_reward_1');
  assert.equal(state.flags.danekStage, 'c1_rest');
  assert.equal(state.flags.danekMapUnlocked, true);
  assert.equal(state.stats.kredyty, kredyty + 25);
  assert.equal(getUnfinishedSideQuests(state.flags).includes('Minority Control'), false);

  // The next cycle waits for Act II.
  assert.equal(getDanekDenDialogue(state.flags, 1), 'danek_rest_sleep');
  assert.equal(getDanekDenDialogue(state.flags, 2), 'danek_c2_intro_1');
  state = { ...state, act: 2 };
  choose('danek_c2_intro_1', 'danek_c2_accept');
  assert.equal(state.flags.danekStage, 'c2_gather');
  choose('kartofel_scrap_inspect', 'danek_c2_take_byte_first');
  assert.equal(D.danek_c2_ing1_got_scrap.nextNodeId, 'kartofel_flager_briefing');
  choose('act2_after_logs', 'danek_c2_take_dust');
  choose('shed_goat_done', 'danek_c2_take_condensate');
  enter('danek_c2_brew_1');
  assert.equal(state.flags.danekStage, 'c2_vision');
  choose('street_inpost_done', 'danek_c2_open_panel');
  choose('danek_c2_target_1', 'danek_c2_target_brute');
  enter('danek_c2_reward_1');
  assert.equal(state.flags.danekStage, 'c2_rest');
  assert.equal(state.flags.danekMapAlley, true);

  // Cycle 3 in Act III, target C works even when the neighbour fled.
  assert.equal(getDanekDenDialogue(state.flags, 2), 'danek_rest_sleep');
  state = { ...state, act: 3 };
  choose('danek_c3_intro_1', 'danek_c3_accept');
  choose('street_junction_inspect', 'danek_c3_take_ozone');
  choose('street_vending_inspect', 'danek_c3_take_filter');
  choose('paulina_crate_empty', 'danek_c3_take_condensate');
  enter('danek_c3_brew_1');
  assert.equal(state.flags.danekStage, 'c3_vision');
  choose('act1_neighbor_after_fled', 'danek_c3_fled_clock');
  choose('danek_c3_target_fled', 'danek_c3_fled_brute');
  assert.equal(getDanekDenDialogue(state.flags, 3), 'danek_c3_reward_1');
  enter('danek_c3_reward_1');
  assert.equal(state.flags.danekStage, 'complete');
  assert.equal(state.flags.danekMapFinal, true);
  assert.equal(getDanekDenDialogue(state.flags, 3), 'danek_complete_idle');
  assert.match(resolveEnding(state.flags, state.stats, 'salata').summary, /Danek „Jasnowidz”/);
});

test('Minority Control: quest choices stay hidden outside their stage, caches follow the map', () => {
  const D = DIALOGUES as Record<string, DialogueNode>;
  const flags = createInitialState(true).flags;
  const injected = Object.values(D).flatMap((n) => (n.choices ?? []).filter((c) => c.id.startsWith('danek_c')));
  assert.ok(injected.length > 20);
  for (const c of injected) {
    if (c.showIfFlag === 'danekStage') assert.equal(isChoiceVisible(c, flags), false, c.id);
  }
  // A node that had no choices keeps a way out next to the quest step.
  const fuse = D.shed_transformer_inspect.choices!;
  assert.equal(fuse.length, 2);
  assert.equal(isChoiceVisible(fuse[1], { ...flags, danekStage: 'c1_vision' }), true);
  // ...and a node that continued keeps its continuation.
  const scrap = D.kartofel_scrap_inspect.choices!;
  assert.equal(scrap.at(-1)!.nextNodeId, 'kartofel_flager_briefing');

  // Mapa Anomalii: every cache is shown by its map flag and hidden once looted.
  const caches = Object.values(MAPS).flatMap((m) => m.interactables.filter((o) => o.kind === 'anomaly_cache'));
  assert.equal(caches.length, 5);
  for (const cache of caches) {
    assert.ok(cache.showIfFlag && cache.hideIfFlag, cache.id);
    const node = D[DANEK_CACHE_DIALOGUES[cache.id]];
    assert.ok(node, cache.id);
    assert.equal(node.effects?.flags?.[cache.hideIfFlag!], true, cache.id);
  }
  // The den door is gone from the basement after Act III like the rest of Level -2 errands.
  const door = MAPS.basement.interactables.find((o) => o.id === 'basement_to_den')!;
  assert.equal(door.maxAct, 3);
});
