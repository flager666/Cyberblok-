import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Vec3 } from './cinematics';
import {
  ConversationShotDirector,
  LONG_SHOT_MS,
  MIN_SHOT_MS,
  buildConversationShot,
  clearOfWalls,
  pairYaw,
  pickSide,
  planConversationShot,
  shotSubject,
  widenForNarrowScreen,
  type ConversationGeometry,
  type ConversationLine,
  type PartnerKind,
  type ShotId,
} from './conversationShots';
import { MAPS } from './maps';

const line = (speaker: ConversationLine['speaker'], lineIdx = 0, strong = false): ConversationLine => ({
  nodeId: 'n',
  lineIdx,
  speaker,
  strong,
});

const GEO: ConversationGeometry = {
  mapId: 'corridor',
  player: [6.5, 1.5, 3.7],
  playerYaw: 0,
  partner: { kind: 'person', head: [6.5, 1.65, 2.5], radius: 0.25 },
};

/** Runs a conversation, one line every `stepMs`, filming whatever is asked for. */
function run(lines: ConversationLine[], stepMs: number, partner: PartnerKind | null = 'person', remote = false) {
  const d = new ConversationShotDirector();
  const cuts: Array<{ at: number; shot: ShotId; line: number }> = [];
  let now = 0;
  lines.forEach((l, i) => {
    const film = (r: { shots: ShotId[] } | null, at: number) => {
      if (!r) return;
      d.cutTo(r.shots[0], at);
      cuts.push({ at, shot: r.shots[0], line: i });
    };
    film(d.lineStarted(l, partner, remote, now), now);
    for (let t = 16; t < stepMs; t += 16) film(d.tick(now + t), now + t);
    now += stepMs;
  });
  return cuts;
}

test('rozmowa zaczyna się planem na oboje, potem kamera patrzy na mówiącego', () => {
  const cuts = run([line('sasiad'), line('sasiad', 1), line('fagatka'), line('sasiad')], 4200);
  assert.deepEqual(cuts.map((c) => c.shot), ['two_shot', 'over_player', 'over_partner', 'over_player']);
});

test('cięcia nie są częstsze niż co 3,5 s, także przy szybkim przeklikiwaniu', () => {
  const lines = Array.from({ length: 40 }, (_, i) => line(i % 2 ? 'fagatka' : 'kondzio', 0, i % 5 === 0));
  for (const step of [300, 1100, 2600, 5000]) {
    const cuts = run(lines, step);
    for (let i = 1; i < cuts.length; i++) assert.ok(cuts[i].at - cuts[i - 1].at >= MIN_SHOT_MS, `krok ${step} ms`);
  }
});

test('długa wypowiedź dostaje nowe ujęcie dopiero po ośmiu sekundach', () => {
  const cuts = run(Array.from({ length: 9 }, (_, i) => line('danek', i)), 4000).slice(1);
  for (let i = 1; i < cuts.length; i++) {
    assert.ok(cuts[i].at - cuts[i - 1].at >= LONG_SHOT_MS);
    assert.notEqual(cuts[i].shot, cuts[i - 1].shot);
    assert.equal(shotSubject(cuts[i].shot), 'partner');
  }
});

test('mocna kwestia daje zbliżenie; figura bez twarzy go nie dostaje', () => {
  const d = new ConversationShotDirector();
  d.cutTo(d.lineStarted(line('sasiad'), 'person', false, 0)!.shots[0], 0);
  assert.equal(d.lineStarted(line('sasiad', 1, true), 'person', false, 5000)!.shots[0], 'close_partner');
  const r = new ConversationShotDirector();
  r.cutTo(r.lineStarted(line('rysiek'), 'figure', false, 0)!.shots[0], 0);
  assert.ok(!r.lineStarted(line('rysiek', 1, true), 'figure', false, 5000)!.shots.includes('close_partner'));
});

test('przez łącze widać tylko Fagatkę, a ujęcia zmieniają się co kilka zdań', () => {
  const cuts = run([line('flager'), line('flager', 1), line('fagatka'), line('flager'), line('flager', 1), line('fagatka')], 4200, null, true);
  assert.ok(cuts.length >= 2 && cuts.length <= 4);
  assert.ok(cuts.every((c) => shotSubject(c.shot) === 'player'));
});

test('przy odpowiedziach kamera pokazuje Fagatkę i nie tnie, dopóki gracz wybiera', () => {
  const d = new ConversationShotDirector();
  d.cutTo('over_player', 0);
  d.lineStarted(line('sasiad'), 'person', false, 0);
  const calm = d.choicesShown('person', false, 6000);
  assert.equal(calm?.shots[0], 'over_partner');
  d.cutTo('over_partner', 6000);
  assert.equal(d.choicesShown('person', false, 12000), null);
  for (let t = 6000; t < 60000; t += 500) assert.equal(d.tick(t), null);
});

test('po cutscence rozmowa nie wjeżdża od nowa planem na oboje', () => {
  const d = new ConversationShotDirector();
  d.lineStarted(line('kondzio'), 'person', false, 0);
  d.interrupted();
  const next = d.lineStarted(line('kondzio', 1), 'person', false, 1000);
  assert.equal(next?.first, false);
  assert.equal(next?.shots[0], 'over_player');
});

/** Which side of the player → partner line a point is on (+1 = her left). */
function sideOf(g: ConversationGeometry, p: Vec3): number {
  const yaw = pairYaw(g);
  const dx = p[0] - g.player[0];
  const dz = p[2] - g.player[2];
  return Math.sign(dx * Math.cos(yaw) - dz * Math.sin(yaw));
}

test('każde ujęcie zostaje po swojej stronie osi, rusza się o 5–30 cm i nie wchodzi w głowę', () => {
  const ids: ShotId[] = ['two_shot', 'over_player', 'beside_player', 'over_partner', 'close_partner', 'close_player', 'solo_front', 'solo_side', 'solo_wide', 'object_close'];
  for (const side of [1, -1] as const) {
    for (const id of ids) {
      const s = buildConversationShot(id, side, GEO).cue.shots[0];
      for (const p of [s.from, s.to!]) {
        assert.equal(sideOf(GEO, p), side, `${id}: przeskok przez oś`);
        for (const head of [GEO.player, GEO.partner!.head]) {
          assert.ok(Math.hypot(p[0] - head[0], p[1] - head[1], p[2] - head[2]) > 0.45, `${id}: kamera w głowie`);
        }
      }
      const glide = Math.hypot(s.from[0] - s.to![0], s.from[1] - s.to![1], s.from[2] - s.to![2]);
      assert.ok(glide > 0.05 && glide < 0.3, `${id}: ruch ${glide.toFixed(2)} m`);
      assert.equal(s.roll ?? 0, 0);
      const still = buildConversationShot(id, side, GEO, { still: true }).cue.shots[0];
      assert.deepEqual(still.from, still.to);
    }
  }
});

test('ściana: ujęcie zmienia stronę, a gdy nic się nie mieści, zostaje zwykła kamera', () => {
  const blockLeft = (camera: Vec3) => sideOf(GEO, camera) < 0;
  assert.equal(pickSide(GEO, blockLeft), -1);
  assert.equal(planConversationShot(['over_player'], 1, GEO, blockLeft)?.side, -1);
  assert.equal(planConversationShot(['over_player'], 1, GEO, () => false), null);
});

test('na wszystkich mapach każda postać ma ujęcie na siebie i na Fagatkę, poza ścianami', () => {
  const people = new Set(['npc', 'npc_melci', 'hologram', 'jasnowidz', 'rysiek_stall', 'flager_desk']);
  let checked = 0;
  for (const map of Object.values(MAPS)) {
    for (const o of map.interactables) {
      if (!people.has(o.kind)) continue;
      const cx = o.tileX + (o.width ?? 1) / 2;
      const cz = o.tileY + (o.height ?? 1) / 2;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const px = cx + Math.sin(a) * 1.15;
        const pz = cz + Math.cos(a) * 1.15;
        if (map.grid[Math.floor(pz)]?.[Math.floor(px)] !== 0) continue;
        const g: ConversationGeometry = {
          mapId: map.id,
          player: [px, 1.5, pz],
          playerYaw: 0,
          partner: { kind: 'person', head: [cx, 1.6, cz], radius: 0.25 },
        };
        const clear = (c: Vec3, t: Vec3) => clearOfWalls(map, c, t);
        const side = pickSide(g, clear);
        for (const shots of [
          ['over_player', 'close_partner', 'two_shot'],
          ['over_partner', 'close_player', 'solo_side'],
        ] as ShotId[][]) {
          const planned = planConversationShot(shots, side, g, clear);
          assert.ok(planned, `${map.id}/${o.id} z kierunku ${k * 45}°: brak ujęcia ${shots[0]}`);
          checked++;
        }
      }
    }
  }
  assert.ok(checked > 40, `sprawdzono ${checked}`);
});

test('telefon w pionie dostaje szerszy kadr, ekran poziomy bez zmian', () => {
  assert.equal(widenForNarrowScreen(34, 16 / 9), 34);
  assert.ok(widenForNarrowScreen(34, 0.46) > 55);
  assert.ok(widenForNarrowScreen(40, 0.3) <= 66);
});

test('oglądanie przedmiotu: najpierw przedmiot, potem twarz Fagatki', () => {
  const cuts = run([line('fagatka'), line('fagatka', 1), line('system')], 4200, 'object');
  assert.deepEqual(cuts.map((c) => shotSubject(c.shot)), ['partner', 'player', 'partner']);
});
