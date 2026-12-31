/**
 * Plays the old game's story in Chromium and records every step for godot/tests/story_test.gd: what
 * was done and what it changed. The App, its rules and its windows are the real ones; only the 3D
 * views and the two films are replaced with empty components, and the bot calls their handlers.
 *   npm --prefix scripts/godot run golden-story
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../../', import.meta.url).pathname;
const out = `${root}godot/tests/golden/`;
mkdirSync(out, { recursive: true });

const stub = (name) => `export function ${name}() { return null; }\nexport default ${name};`;
const STUBS = {
  '/src/components/TopDown3DViewport.tsx': stub('TopDown3DViewport'),
  '/src/components/Cyberspace3DViewport.tsx': stub('Cyberspace3DViewport'),
  '/src/components/PrologueCutscene.tsx': stub('PrologueCutscene'),
  '/src/components/EpilogueCutscene.tsx': stub('EpilogueCutscene'),
  '/src/three/bundledGlbLoader.ts': 'export const preloadBundledGlbModels = async () => {};',
};
const server = await createServer({
  root,
  configFile: `${root}vite.config.ts`,
  logLevel: 'error',
  cacheDir: `${root}node_modules/.vite-story`,
  server: { port: 3126, hmr: false, watch: null },
  plugins: [{ name: 'stubs', enforce: 'pre', load: (id) => STUBS[id.split('?')[0].slice(root.length - 1)] }],
});
await server.listen();
const browser = await chromium.launch();

/** Runs in the page: plays one game and returns its steps. */
async function play(seed) {
  const R = await import('/src/game/rules.ts');
  const { DIALOGUES } = await import('/src/game/script.ts');
  const { MAPS, isInteractableVisible } = await import('/src/game/maps.ts');
  const Rel = await import('/src/game/relationships.ts');
  const Save = await import('/src/game/saveSlots.ts');
  const { hashDialogueText } = await import('/src/game/voice.ts');
  const { TRANSITIONS } = await import('/src/game/cinematics.ts');
  const { flightGrade } = await import('/src/game/cyberRecords.ts');
  const { mannerOf } = await import('/src/game/manner.ts');

  let s = seed;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const used = JSON.parse(localStorage.getItem('bot_used') ?? '{}');
  const seen = JSON.parse(localStorage.getItem('bot_nodes') ?? '{}');
  const texts = JSON.parse(localStorage.getItem('bot_texts') ?? '{}');
  /** The option tried least so far, in this game and the ones before it. */
  const least = (list, key) => {
    const best = Math.min(...list.map((o) => used[key(o)] ?? 0));
    const pool = rnd() < 0.12 ? list : list.filter((o) => (used[key(o)] ?? 0) === best);
    const one = pool[Math.floor(rnd() * pool.length)];
    used[key(one)] = (used[key(one)] ?? 0) + 1;
    return one;
  };

  const container = document.getElementById('root');
  const fiberKey = Object.keys(container).find((k) => k.startsWith('__reactContainer$'));
  const find = (test) => {
    const stack = [container[fiberKey].stateNode.current];
    while (stack.length) {
      const f = stack.pop();
      if (test(f)) return f;
      if (f.sibling) stack.push(f.sibling);
      if (f.child) stack.push(f.child);
    }
    return null;
  };
  /** Props of the mounted component that has this handler. */
  const props = (handler) => find((f) => typeof f.type !== 'string' && typeof f.memoizedProps?.[handler] === 'function')?.memoizedProps;
  const getState = () => {
    for (let h = find((f) => f.type?.name === 'App').memoizedState; h; h = h.next) {
      if (h.memoizedState?.claimedXpSources) return h.memoizedState;
    }
    throw new Error('no state');
  };
  const settle = async (ms = 0) => {
    await new Promise((r) => setTimeout(r, ms));
    let last = getState();
    for (let i = 0; i < 3; ) {
      await new Promise((r) => setTimeout(r, 0));
      const now = getState();
      if (now === last) i++;
      else [i, last] = [0, now];
    }
  };
  const waitFor = async (get) => {
    for (let i = 0; i < 400; i++) {
      const v = get();
      if (v) return v;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error(`waited too long: ${get} (step ${steps.length}, dialogue ${getState().activeDialogueId})`);
  };

  const skip = new Set(['playTimeSeconds', 'muted', 'facing', 'toast', 'lastXpEvent', 'snapshot']);
  const plain = new Set(['flags', 'stats', 'claimedXpSources', 'seenPassives', 'attemptedRedChecks', 'failedWhiteChecks']);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const diff = (a, b) => {
    const d = {};
    for (const k of Object.keys(b)) {
      if (skip.has(k) || same(a[k], b[k])) continue;
      if (plain.has(k)) {
        d[k] = Object.fromEntries(Object.entries(b[k]).filter(([f, v]) => !same(a[k][f], v)));
        const gone = Object.keys(a[k]).filter((f) => !(f in b[k]));
        if (gone.length) d[`${k}-`] = gone;
      } else if (k === 'inventory') d[k] = b[k].map((i) => [i.id.replace(/_\d{12,}$/, ''), i.name, i.category, i.quantity]);
      else if (k === 'journal') d[k] = b[k].map((j) => [j.id, j.title, j.body, j.act]);
      else d[k] = b[k];
    }
    if (b.toast && b.toast.id !== a.toast?.id) d.toast = [b.toast.text, b.toast.tone];
    if (b.lastXpEvent && b.lastXpEvent.id !== a.lastXpEvent?.id) {
      const e = b.lastXpEvent;
      d.xpEvent = [e.amount, e.label, e.leveledUp, e.newLevel];
    }
    if (b.snapshot && !a.snapshot) {
      const { endingTitle, endingSummary, xpRankTitle, bossPhaseReached = 0, bossHpPercent = 0 } = b.snapshot;
      d.snapshot = [endingTitle, endingSummary, xpRankTitle, bossPhaseReached, bossHpPercent];
    }
    return d;
  };
  /** Everything the screens show about the state, as one hash. */
  const view = (st) => {
    const parts = [
      R.getCurrentObjective(st.act, st.mapId, st.flags),
      String(R.getHepPercent(st.act, st.flags)),
      String(Math.round(R.getPlayerMoveSpeed(st.flags, st.stats, st.act) * 100)),
      mannerOf(st.act, st.mapId, st.flags),
      MAPS[st.mapId].interactables.filter((o) => isInteractableVisible(o, st.act, st.flags)).map((o) => o.id).join(),
    ];
    texts[parts[0]] = 1;
    if (st.activeDialogueId) {
      const node = DIALOGUES[st.activeDialogueId];
      const p = Rel.resolveDialoguePresentation(node, st.flags, st.stats);
      parts.push(p.text, p.stageNote ?? '', p.relationship ? `${p.relationship.score}${p.relationship.tier}${p.relationship.label}` : '');
      for (const ch of node.choices ?? []) {
        if (!R.isChoiceVisible(ch, st.flags)) continue;
        const lock = R.canSelectChoice(ch, st.stats, st.flags, st.failedWhiteChecks, st.attemptedRedChecks, st.act).reason ?? '';
        parts.push(Rel.resolveChoiceLabel(ch, p.relationship), lock);
        if (lock) texts[lock] = 1;
        if (ch.skillCheck) {
          const m = R.computeSkillModifiers(ch.skillCheck, st.flags, st.stats, st.act);
          parts.push(String(R.calculate2d6Chance(st.stats[ch.skillCheck.stat], m.bonus, ch.skillCheck.difficulty)), m.labels.join());
        }
      }
    }
    return hashDialogueText(parts.join('|'));
  };

  // A new game with a rolled character
  await waitFor(() => props('onStart'));
  props('onStart').onStart();
  await waitFor(() => props('onConfirm'));
  const arch = R.ARCHETYPES[seed % 4];
  const build = arch
    ? { archetypeId: arch.id, signatureStat: arch.signatureStat, coreStats: { ...arch.coreStats } }
    : { archetypeId: 'custom', signatureStat: 'antyJulek', coreStats: { lutownica: 1, skrypty: 1, antyJulek: 5, gadane: 3, cwaniactwo: 2 } };
  props('onConfirm').onConfirm(build);
  await waitFor(() => props('onComplete'));
  props('onComplete').onComplete();
  const steps = [];
  let before = R.createInitialState(true, build);
  await settle();

  const act = async (name, args, run, ms = 0) => {
    run();
    await settle(ms);
    const now = getState();
    steps.push([name, ...args, diff(before, now), view(now)]);
    if (now.toast) texts[now.toast.text] = 1;
    if (now.lastXpEvent) texts[now.lastXpEvent.label] = 1;
    before = now;
  };
  await act('start', [build], () => {});

  let cyberLost = false;
  let actStart = 0;
  while (steps.length < 1900) {
    const st = getState();
    // Time for the side quests before the step that closes an act
    if (steps.length && 'act' in (steps.at(-1).at(-2) ?? {})) actStart = steps.length;
    // Half the games see Danek's quest through: each act waits for its cycle to end.
    const inAct = steps.length - actStart;
    const danekRests = st.act > 3 || st.flags.danekStage === 'complete' || Number(st.flags.danekStage[1]) > st.act || st.flags.danekStage === `c${st.act}_rest`;
    const ripe = seed % 2 ? inAct > 120 && (danekRests || inAct > 620) : inAct > [0, 260, 260, 160, 0, 0][st.act] + (seed % 3) * 60;
    if (st.shell === 'epilogue') break;
    if (st.shell === 'gameover') {
      if (st.mode !== 'cyberspace') break;
      const p = await waitFor(() => props('onRetryBoss'));
      await act('cyber_retry', [], p.onRetryBoss);
      continue;
    }
    if (steps.length % 90 === 0) {
      const res = Save.saveToSlot('manual_1', st, seed % 2 ? 'Mój   zapis' : undefined);
      steps.push(['save', Save.serializeSlotExport(res.record), res.record.label, res.record.meta.objectivePreview]);
    }
    if (st.activeDialogueId) {
      seen[st.activeDialogueId] = 1;
      const node = DIALOGUES[st.activeDialogueId];
      const visible = (node.choices ?? []).filter((c) => R.isChoiceVisible(c, st.flags));
      const box = await waitFor(() => {
        const p = props('onSkillRollComplete');
        return p?.node.id === st.activeDialogueId ? p : null;
      });
      if (visible.length === 0) {
        await act('advance', [], box.onAdvance, TRANSITIONS[st.activeDialogueId] ? 470 : 0);
        continue;
      }
      const open = visible.filter((c) => R.canSelectChoice(c, st.stats, st.flags, st.failedWhiteChecks, st.attemptedRedChecks, st.act).allowed);
      if (!open.length) throw new Error(`no way out of ${st.activeDialogueId}`);
      const willing = open.filter((c) => !(seed % 2 && /decline|later|leave/.test(c.nextNodeId ?? 'leave')));
      const ch = least(willing.length ? willing : open, (c) => `choice:${st.activeDialogueId}:${c.id}`);
      if (!ch.skillCheck) await act('choose', [ch.id], () => box.onChoose(ch));
      else if (R.canBypassCheckWithKartofel(ch.skillCheck, st.flags) && rnd() < 0.5) {
        await act('bypass', [ch.id], () => box.onKartofelBypass(ch));
      } else {
        const luck = least(['any', 'good', 'bad'], (l) => `luck:${ch.skillCheck.id}:${l}`);
        const die = () => (luck === 'any' ? 1 : luck === 'good' ? 5 : 1) + Math.floor(rnd() * (luck === 'any' ? 6 : 2));
        const dice = [die(), die()];
        const result = R.resolveSkillCheck(ch.skillCheck, st.stats, st.flags, dice, st.act);
        await act('roll', [ch.id, dice], () => box.onSkillRollComplete(ch, result));
      }
      continue;
    }
    if (st.mode === 'cyberspace') {
      const p = await waitFor(() => props('onClimaxReached'));
      if (st.flags.kartofelCharged) await act('powerbank', [], p.onUseKartofelPowerbank);
      else if (!cyberLost) {
        cyberLost = true;
        await act('cyber_lost', [2, 41], () => p.onDefeat(2, 41, { stage: 'boss', phase: 2 }));
      } else {
        const result = { score: 1000 * seed, easiest: 'normal', shipsLost: seed % 4, retries: 1, bestCombo: 3 * seed, kills: 10, seconds: 100 };
        const pick = await waitFor(() => props('onPick'));
        pick.onPick('normal');
        await settle();
        props('onClimaxReached').onClimaxReached(result);
        const c = await waitFor(() => props('onContinue'));
        await act('cyber_won', [flightGrade(result)], c.onContinue);
      }
      continue;
    }
    if (st.activeModal === 'router_minigame') {
      const p = await waitFor(() => props('onShock'));
      if (rnd() < 0.4) await act('router_shock', [], p.onShock);
      else {
        const flawless = rnd() < 0.5;
        await act('router', [flawless], () => p.onSuccess({ flawless }));
      }
      continue;
    }
    if (st.activeModal === 'predictive_logs') {
      const p = await waitFor(() => (find((f) => f.type?.name === 'PredictiveLogsModal') ? props('onComplete') : null));
      await act('logs', [], p.onComplete);
      continue;
    }
    if (st.activeModal === 'stream_duel') {
      const answers = [];
      const luck = [0.15, 0.95, 0.5, 0.7][seed % 4];
      const random = Math.random;
      while (!document.getElementById('btn-finish-stream')) {
        const next = document.getElementById('btn-next-caller');
        if (next) next.click();
        else {
          const options = [0, 1, 2, 3].map((i) => document.getElementById(`stream-choice-${i}`)).filter(Boolean);
          if (options.length) {
            const idx = Math.floor(rnd() * options.length);
            const dice = [0, 1].map(() => 1 + Math.floor(Math.min(0.99, rnd() * 0.4 + luck * 0.7) * 6));
            const queue = [...dice];
            Math.random = () => (queue.length ? (queue.shift() - 0.5) / 6 : random());
            options[idx].click();
            Math.random = random;
            answers.push([idx, dice]);
          }
        }
        await new Promise((r) => setTimeout(r, 5));
      }
      await act('stream', [answers], () => document.getElementById('btn-finish-stream').click());
      continue;
    }
    if (st.activeModal === 'neo_vinted') {
      const p = await waitFor(() => props('onSellDdr4'));
      const f = st.flags;
      const options = [['close']];
      if (f.neoVintedUnlocked) {
        for (const item of R.NEO_VINTED_SHOP) {
          const price = Math.floor(item.price * (f.terminalOverclocked ? 0.85 : 1));
          const owned = item.once && item.purchasedFlag && f[item.purchasedFlag];
          const cured = (item.id === 'tabletka' && !f.nuggetsyDebuff) || (item.id === 'elektrolity' && f.hepDamage <= 0);
          if (item.minAct <= st.act && !owned && !cured && st.stats.kredyty >= price) options.push(['buy', item.id]);
        }
      }
      if (f.collectedDdr4 && !f.soldDdr4) options.push(['sell_ddr4'], ['trade_ddr4']);
      if (st.act === 1 && f.routerFixed && ripe) options.push(['pubg']);
      if (st.act >= 2 && f.logsInspected && !f.gpuQuestCompleted && !f.gpuAcquired && !f.rysiekClosed) options.push(['gpu_alert']);
      const [name, id] = least(options, (o) => `shop:${st.act}:${o.join(':')}`);
      const run = {
        close: p.onClose, buy: () => p.onBuy(id), sell_ddr4: p.onSellDdr4, trade_ddr4: p.onTradeDdr4ForPotato,
        pubg: p.onLaunchPubg, gpu_alert: p.onInspectGpuAlert,
      }[name];
      await act(name, id ? [id] : [], run);
      continue;
    }
    if (st.activeModal) throw new Error(`unknown window ${st.activeModal}`);

    // Out in the world: the inventory, or an object on this map
    if (st.skillPoints > 0 || (rnd() < 0.3 && R.chargeKartofelBank(st).charged) || (rnd() < 0.1 && st.inventory.some((i) => i.id === 'cyber_milk'))) {
      props('onToggleInventory').onToggleInventory();
      await settle();
      before = { ...before, activeModal: 'inventory' };
      const p = await waitFor(() => props('onSpendSkillPoint'));
      if (st.skillPoints > 0) {
        const stat = R.CORE_STATS_ORDER[Math.floor(rnd() * 5)];
        await act('spend', [stat], () => p.onSpendSkillPoint(stat));
        await act('close', [], p.onClose);
      } else if (R.chargeKartofelBank(st).charged) await act('charge', [], p.onChargeKartofelBank);
      else await act('milk', [], p.onConsumeCyberMilk);
      continue;
    }
    const closing = { 2: st.flags.logsInspected && 'capsule_kondzio', 3: st.flags.streamDone ? 'capsule_door' : 'capsule_camera' }[st.act];
    const objects = MAPS[st.mapId].interactables.filter(
      (o) => isInteractableVisible(o, st.act, st.flags) && (ripe || o.id !== closing || rnd() < 0.03)
    );
    const main = { 1: /router$|terminal|jacket/, 2: /kondzio/, 3: /camera$|door|after/, 4: /desk/, 5: /desk/ }[st.act];
    const pushing = steps.length > 900 && rnd() < 0.5 ? objects.filter((o) => main.test(o.id)) : [];
    const obj = pushing.length ? pushing[Math.floor(rnd() * pushing.length)] : least(objects, (o) => `use:${st.act}:${o.id}`);
    await act('interact', [obj.id], () => props('onInteract').onInteract(obj));
  }
  localStorage.setItem('bot_used', JSON.stringify(used));
  localStorage.setItem('bot_nodes', JSON.stringify(seen));
  localStorage.setItem('bot_texts', JSON.stringify(texts));
  localStorage.removeItem(Save.SAVE_SLOTS_STORAGE_KEY);
  localStorage.removeItem(Save.LEGACY_SAVE_KEY);
  const end = getState();
  return { steps, ending: end.flags.endingId, seen: Object.keys(seen), all: Object.keys(DIALOGUES), stream: end.flags.streamResult };
}

const games = Number(process.argv[2] ?? 4);
const runs = [];
const seen = new Set();
const english = {};
let all;
/** Four players at once; each learns from its own earlier games what it has not tried yet. */
await Promise.all(
  [1, 2, 3, 4].map(async (player) => {
    const context = await browser.newContext({ locale: 'pl-PL' });
    const page = await context.newPage();
    page.on('pageerror', (e) => console.log('page error:', String(e)));
    for (let g = 0; g < games; g++) {
      const seed = player + g * 4;
      await page.goto('http://localhost:3126/', { waitUntil: 'load' });
      const run = await page.evaluate(play, seed);
      runs.push({ seed, steps: run.steps });
      run.seen.forEach((id) => seen.add(id));
      all = run.all;
      console.log(`game ${seed}: ${run.steps.length} steps, ending ${run.ending}, stream ${run.stream}`);
    }
    Object.assign(english, await page.evaluate(async () => {
      const { createTranslator } = await import('/src/i18n/translate.ts');
      const { EN } = await import('/src/i18n/en/index.ts');
      const tr = createTranslator(EN);
      return Object.fromEntries(Object.keys(JSON.parse(localStorage.getItem('bot_texts'))).map((s) => [s, tr(s)]));
    }));
  })
);
runs.sort((a, b) => a.seed - b.seed);
console.log(`${seen.size} of ${all.length} dialogues; never seen: ${all.filter((id) => !seen.has(id)).join(' ')}`);
writeFileSync(`${out}story.json`, `{"english":${JSON.stringify(english)},\n"games":[\n${runs
  .map((r) => `{"seed":${r.seed},"steps":[\n${r.steps.map((x) => JSON.stringify(x)).join(',\n')}]}`)
  .join(',\n')}]}\n`);
await browser.close();
await server.close();
process.exit(0);
