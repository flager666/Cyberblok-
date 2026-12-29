import { canShootDown, type CyberWorld } from './cyberspaceEngine';
import type { RelationshipTier } from './types';

/**
 * Radio during the flight: short captions from Flager at the terminal and WITEK in the network.
 * One line at a time, at least RADIO_GAP apart and never the same one twice in a run. How they
 * speak follows the relationship built up in the dialogues.
 */
export type RadioSpeaker = 'flager' | 'witek';
export type RadioEvent =
  | 'stage1'
  | 'stage2'
  | 'stage3'
  | 'hazard1'
  | 'hazard2'
  | 'hazard3'
  | 'guardian1_in'
  | 'guardian2_in'
  | 'guardian1_down'
  | 'guardian2_down'
  | 'ship_lost'
  | 'combo'
  | 'boss_in'
  | 'transform'
  | 'fury';
type RadioTone = 'cold' | 'warm';

export interface RadioLine {
  id: string;
  event: RadioEvent;
  speaker: RadioSpeaker;
  /** only for a speaker who is this far from or close to Fagatka; omitted = always fits */
  tone?: RadioTone;
  text: string;
}

export const RADIO_GAP = 12;
/** A kill chain this long gets a comment. */
export const RADIO_COMBO = 15;

const line = (id: string, event: RadioEvent, speaker: RadioSpeaker, text: string, tone?: RadioTone): RadioLine => ({
  id,
  event,
  speaker,
  text,
  tone,
});

export const RADIO_LINES: RadioLine[] = [
  line('s1c', 'stage1', 'flager', 'Jesteś w środku. Leć prosto i niczego nie dotykaj bez potrzeby.', 'cold'),
  line('s1w', 'stage1', 'flager', 'Jesteś w środku, młody. Ja trzymam kabel, ty trzymaj kurs.', 'warm'),
  // the second word on stage 1, once the first orange shots are in the air
  line('s1o', 'stage1', 'flager', 'Pomarańczowe zestrzelisz. Fioletowych nie ruszysz, omijaj.'),
  line('s2c', 'stage2', 'witek', 'Drugi sektor. Dalej nikt z waszych jeszcze nie doleciał.', 'cold'),
  line('s2w', 'stage2', 'witek', 'Dobrze latasz, Fagatka. Szkoda, że nie w moją stronę.', 'warm'),
  line('s3c', 'stage3', 'witek', 'Jesteś blisko rdzenia. Tutaj to ja ustalam reguły.', 'cold'),
  line('s3w', 'stage3', 'witek', 'Jeszcze możesz wypiąć kabel. Nie będę cię gonił.', 'warm'),
  line('h1', 'hazard1', 'flager', 'Zapora przed tobą. Każda ma lukę, szukaj zielonych słupków.'),
  line('h2', 'hazard2', 'flager', 'Złom na kursie. Zatrzymuje pociski, więc chowaj się za nim.'),
  line('h3', 'hazard3', 'flager', 'Czerwona linia to jego wiązka. Masz sekundę, żeby z niej zejść!'),
  line('g1in', 'guardian1_in', 'flager', 'Strażnik Zapory! Po wachlarzu idzie ściana, pilnuj przejścia.'),
  line('g2in', 'guardian2_in', 'flager', 'Dwóch Łowców! Zaznaczają tor, zanim polecą. Zejdź im z drogi.'),
  line('g1dc', 'guardian1_down', 'flager', 'Zapora padła. Nie ciesz się, to był dopiero odźwierny.', 'cold'),
  line('g1dw', 'guardian1_down', 'flager', 'Zapora padła! Czysta robota, leć dalej.', 'warm'),
  line('g2dc', 'guardian2_down', 'witek', 'Spaliłeś mi oba psy. Rdzenia tak łatwo nie oddam.', 'cold'),
  line('g2dw', 'guardian2_down', 'witek', 'Łowcy tylko wykonywali polecenia. Tak jak kiedyś ty.', 'warm'),
  line('slc', 'ship_lost', 'flager', 'Statek stracony. Przestań się pchać pod lufy.', 'cold'),
  line('slw', 'ship_lost', 'flager', 'Straciłeś statek, ale łącze trzyma. Zbierz się i leć.', 'warm'),
  line('slv', 'ship_lost', 'witek', 'Jeden mniej. Umiem liczyć dalej.'),
  line('cbc', 'combo', 'flager', 'Nieźle strzelasz. Nie każ mi tego powtarzać.', 'cold'),
  line('cbw', 'combo', 'flager', 'Pięknie ich kosisz! Trzymaj tempo.', 'warm'),
  line('cbv', 'combo', 'witek', 'Każdy z nich był kawałkiem mnie. Dopisuję do rachunku.'),
  line('bic', 'boss_in', 'witek', 'No i jesteś. Pokaż, czego cię Flager nauczył.', 'cold'),
  line('biw', 'boss_in', 'witek', 'Ciebie jednego wolałbym nie kasować, Fagatka.', 'warm'),
  line('tf', 'transform', 'witek', 'Statek był dla gości. Dla ciebie mam coś większego.'),
  line('fuc', 'fury', 'witek', 'Dość! Spalę ten bufor razem z tobą!', 'cold'),
  line('fuw', 'fury', 'witek', 'Nie chciałem tego. Ale drugi raz nie dam się wyłączyć.', 'warm'),
];

export function radioTone(tier: RelationshipTier): RadioTone {
  return tier === 'warm' || tier === 'trusted' ? 'warm' : 'cold';
}

export type RadioTiers = Record<RadioSpeaker, RelationshipTier>;

export interface CyberRadio {
  tones: Record<RadioSpeaker, RadioTone>;
  time: number;
  /** when the last line started */
  lastAt: number;
  used: Set<string>;
  /** the line on air and how long it stays */
  current: RadioLine | null;
  left: number;
  waiting: { event: RadioEvent; until: number } | null;
  /** what the world looked like last step, to notice what changed */
  seen: { stage: number; hazard: number; guardian: string; lives: number; combo: number; boss: string };
}

export function createRadio(tiers: RadioTiers): CyberRadio {
  return {
    tones: { flager: radioTone(tiers.flager), witek: radioTone(tiers.witek) },
    time: 0,
    lastAt: -RADIO_GAP,
    used: new Set(),
    current: null,
    left: 0,
    waiting: null,
    seen: { stage: 0, hazard: 0, guardian: '', lives: Infinity, combo: 0, boss: '' },
  };
}

/** How long a caption stays: long enough to read it between two dodges. */
export function radioDuration(text: string): number {
  return Math.min(6, 2 + text.length * 0.055);
}

/** These wait for the channel instead of being dropped after a moment. */
const PATIENT: ReadonlySet<RadioEvent> = new Set<RadioEvent>([
  'stage2',
  'stage3',
  'guardian1_in',
  'guardian2_in',
  'boss_in',
]);
/** Remarks: they never push a waiting line off the air. */
const REMARKS: ReadonlySet<RadioEvent> = new Set<RadioEvent>(['combo', 'ship_lost']);

function noticed(radio: CyberRadio, world: CyberWorld): RadioEvent | null {
  const s = radio.seen;
  let event: RadioEvent | null = null;
  if (world.player.lives < s.lives) {
    if (s.lives !== Infinity) event = 'ship_lost';
  }
  s.lives = world.player.lives;
  if (world.combo >= RADIO_COMBO && s.combo < RADIO_COMBO) event = 'combo';
  s.combo = world.combo;

  if (!world.boss.active) {
    if (world.stage !== s.stage) {
      s.stage = world.stage;
      event = `stage${world.stage}`;
    }
    if (world.hazards.length > 0 && s.hazard !== world.stage) {
      s.hazard = world.stage;
      event = `hazard${world.stage}`;
    }
    const phase = world.guardian ? `${world.guardian.stage}:${world.guardian.phase}` : '';
    if (phase !== s.guardian) {
      s.guardian = phase;
      if (world.guardian?.phase === 'fight') event = `guardian${world.guardian.stage}_in`;
      if (world.guardian?.phase === 'down') event = `guardian${world.guardian.stage}_down`;
    }
  } else {
    const boss = world.boss.destroyed ? 'gone' : world.boss.form === 'mech' ? `mech${world.boss.phase}` : world.boss.form;
    if (boss !== s.boss) {
      if (boss === 'ship') event = 'boss_in';
      else if (boss === 'transforming') event = 'transform';
      else if (boss === 'mech3') event = 'fury';
      s.boss = boss;
    }
  }
  return event;
}

/** Flager's tip on what can be shot down waits for a quiet moment with orange balls on screen. */
function orangeTip(radio: CyberRadio, world: CyberWorld): RadioEvent | null {
  const due =
    world.stage === 1 &&
    !world.boss.active &&
    !radio.waiting &&
    !radio.used.has('s1o') &&
    (radio.used.has('s1c') || radio.used.has('s1w')) &&
    radio.time - radio.lastAt >= RADIO_GAP &&
    world.bullets.some((b) => !b.fromPlayer && canShootDown(b.kind));
  return due ? 'stage1' : null;
}

/** Advances the radio; returns the line that has just come on air, if any. */
export function stepRadio(radio: CyberRadio, world: CyberWorld, dt: number): RadioLine | null {
  radio.time += dt;
  if (radio.current) {
    radio.left -= dt;
    if (radio.left <= 0) radio.current = null;
  }
  const event = noticed(radio, world) ?? orangeTip(radio, world);
  if (event && !(radio.waiting && REMARKS.has(event))) {
    radio.waiting = { event, until: radio.time + (PATIENT.has(event) ? RADIO_GAP : 4) };
  }
  if (!radio.waiting) return null;
  if (radio.time > radio.waiting.until || world.frozenClimax || world.defeated) {
    radio.waiting = null;
    return null;
  }
  if (radio.time - radio.lastAt < RADIO_GAP) return null;
  const wanted = radio.waiting.event;
  radio.waiting = null;
  const pick = RADIO_LINES.find(
    (l) => l.event === wanted && !radio.used.has(l.id) && (!l.tone || l.tone === radio.tones[l.speaker])
  );
  if (!pick) return null;
  radio.used.add(pick.id);
  radio.lastAt = radio.time;
  radio.current = pick;
  radio.left = radioDuration(pick.text);
  return pick;
}
