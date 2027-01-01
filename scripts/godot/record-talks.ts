// Records what the old game's talk directors decide (gestures, shots, cutscene cameras) and where the passers-by go, for
// godot/tests/talk_test.gd. Run from the repository root: npx tsx scripts/godot/record-talks.ts
import { writeFileSync } from 'node:fs';
import type { SpeakerId } from '../../src/assets/portraits';
import { CINEMATICS, fxDueBetween, offsetToWorld, sampleShotSequence, type CinematicCue } from '../../src/game/cinematics';
import * as S from '../../src/game/conversationShots';
import { GestureDirector, isStrongLine, matchLinesToCues } from '../../src/game/dialogueGestures';
import { StreetWalkers, type StreetNow } from '../../src/game/pedestrians';
import { isTileWalkable, MAPS } from '../../src/game/maps';
import { DIALOGUES } from '../../src/game/script';
import { splitSubtitles } from '../../src/game/subtitles';

let seed = 5;
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)];
const round = (_: string, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v);

/** Whole talks, from every node on: what is said when, who moves and where the camera cuts. */
const talks = Object.keys(DIALOGUES).map((start) => {
  const gestures = new GestureDirector();
  const shots = new S.ConversationShotDirector();
  const kind = pick<S.PartnerKind | null>(['person', 'person', 'figure', 'object', null]);
  const steps: unknown[] = [];
  let now = 1000;
  let id: string | undefined = start;
  const asks = (r: S.ShotRequest | null) => {
    if (r) shots.cutTo(rnd() < 0.1 ? null : pick(r.shots.slice(0, 2)), now);
    return r && [r.shots, r.first, shots.shot];
  };
  for (let n = 0; id && n < 7; n++) {
    const node: (typeof DIALOGUES)[string] = DIALOGUES[id];
    const said = splitSubtitles(node.text);
    const cues = rnd() < 0.7 ? said.length : 1 + Math.floor(rnd() * 4);
    const lines = matchLinesToCues(said, cues);
    const remote = node.speaker === 'flager';
    for (let i = 0; i < lines.length; i++) {
      const line = { node, stageNote: node.stageNote, lines, lineIdx: i, nowMs: now };
      const strong = isStrongLine(line);
      steps.push(['line', now, id, cues, i, strong, gestures.lineStarted(line).map((c) => [c.actor, c.gesture]),
        asks(shots.lineStarted({ nodeId: id, lineIdx: i, speaker: node.speaker as SpeakerId, strong }, kind, remote, now))]);
      now += 200 + Math.floor(rnd() * 6000);
      steps.push(['tick', now, asks(shots.tick(now))]);
    }
    if (node.choices?.length) {
      steps.push(['choices', now, remote, asks(shots.choicesShown(kind, remote, now))]);
      now += 100 + Math.floor(rnd() * 5000);
      steps.push(['chosen', now, gestures.choiceMade(now).map((c) => [c.actor, c.gesture])]);
      id = pick(node.choices).nextNodeId;
    } else id = node.nextNodeId;
  }
  return { kind, steps };
});

/** Two people (or somebody alone) anywhere on the maps: the shots that fit between the walls. */
const all: S.ShotId[] = ['two_shot', 'over_player', 'beside_player', 'over_partner', 'close_partner', 'close_player', 'solo_front', 'solo_side', 'solo_wide', 'object_close'];
const places = Array.from({ length: 300 }, () => {
  const map = pick(Object.values(MAPS));
  const x = 1 + rnd() * (map.cols - 2);
  const z = 1 + rnd() * (map.rows - 2);
  const kind = pick<S.PartnerKind | null>(['person', 'figure', 'object', null]);
  const a = rnd() * 7;
  const d = 0.6 + rnd() * 2;
  const g: S.ConversationGeometry = {
    mapId: map.id, player: [x, 1.45, z], playerYaw: rnd() * 6 - 3,
    partner: kind && { kind, head: [x + Math.sin(a) * d, 0.5 + rnd() * 1.2, z + Math.cos(a) * d], radius: kind === 'object' ? 0.2 + rnd() : 0.25 },
  };
  const clear: S.ShotCheck = (c, t) => S.clearOfWalls(map, c, t);
  const side = S.pickSide(g, clear);
  const wants = [pick(all), pick(all), pick(all)];
  const p = S.planConversationShot(wants, side, g, clear);
  const s = p?.cue.shots[0];
  return { g, side, wants, shot: p && [p.id, p.side, s!.from, s!.to, (s!.look.anchor as { point: unknown }).point, s!.fov] };
});

const cameras = Object.entries(CINEMATICS as Record<string, CinematicCue>).map(([id, cue]) => ({
  id,
  at: [0, 0.4, 1.3, 2.2, 3.3, 5, 9, 20].map((t) => {
    const s = sampleShotSequence(cue, t)!;
    return [t, s.index, s.frame.offset, s.frame.lookOffset, s.frame.fov, s.frame.roll, s.previousWeight, offsetToWorld(s.frame.offset, s.frame.frame, 0.7), fxDueBetween(cue, t - 0.5, t).map((f) => f.id)];
  }),
}));
const wide = [0.4, 0.8, 1, 1.4, 2].map((a) => [a, S.widenForNarrowScreen(34, a)]);

/** The passers-by, with her running about among them, standing in their way and talking. */
const street = [1, 2, 3, 4].map((seed) => {
  const crowd = new StreetWalkers(3, seed);
  const now: StreetNow = { player: { x: 2.5, z: 2.5, vx: 0, vz: 0 }, free: (x, y) => isTileWalkable(MAPS.street, x, y, 1, {}) };
  const frames: unknown[] = [];
  const goals = Array.from({ length: 40 }, () => [1.5 + rnd() * 12, 3 + rnd() * 6, rnd() < 0.5 ? 2.9 : 1.4]);
  crowd.spread(now);
  for (let f = 0; f < 30 * 100; f++) {
    const [gx, gz, pace] = goals[Math.floor(f / 75)];
    const p = now.player;
    const d = Math.hypot(gx - p.x, gz - p.z);
    const go = d > 0.1 && Math.floor(f / 300) % 3 !== 2 ? pace / d : 0;
    p.vx = (gx - p.x) * go;
    p.vz = (gz - p.z) * go;
    p.x += p.vx / 30;
    p.z += p.vz / 30;
    now.eye = seed % 2 ? { x: p.x, z: p.z + 3 } : null;
    now.keepOut = go ? null : { x: p.x + 0.5, z: p.z, r: 2 };
    crowd.step(1 / 30, now);
    for (const w of crowd.walkers) if (w.hit) frames.push([f, 'hit', w.id, w.hit.way, w.hit.hard]);
    if (f % 25 === 0) frames.push([f, ...crowd.walkers.map((w) => (w.out ? [w.x, w.z, w.loco.yaw, w.speed, w.passing] : null))]);
  }
  return { seed, goals, frames };
});

const file = new URL('../../godot/tests/talks.json', import.meta.url).pathname;
writeFileSync(file, JSON.stringify({ talks, places, cameras, wide, street }, round));
console.log(talks.length, 'talks', places.filter((p) => p.shot).length, 'shots');
