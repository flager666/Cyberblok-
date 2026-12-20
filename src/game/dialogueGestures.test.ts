import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DANEK_DIALOGUES } from './danekQuest';
import {
  CONTENT_GESTURE_GAP_MS,
  GestureDirector,
  RADIO_GESTURE_GAP_MS,
  cueLineIndex,
  gestureFromLine,
  gestureFromStageNote,
  type LineStart,
} from './dialogueGestures';
import { DIALOGUES } from './script';
import { splitSubtitles } from './subtitles';
import type { DialogueNode } from './types';

function start(
  director: GestureDirector,
  node: Partial<DialogueNode> & Pick<DialogueNode, 'id' | 'speaker' | 'text'>,
  lineIdx: number,
  nowMs: number
) {
  const args: LineStart = {
    node,
    stageNote: node.stageNote,
    lines: splitSubtitles(node.text),
    lineIdx,
    nowMs,
  };
  return director.lineStarted(args);
}

test('rozmowa przez łącze: Fagatka dotyka słuchawki przy każdym zdaniu Flagera i swoim', () => {
  const d = new GestureDirector();
  const flager = { id: 'f1', speaker: 'flager' as const, text: 'Wstawaj, Misio. Robota jest, hajs się sam nie zrobi.' };
  assert.deepEqual(start(d, flager, 0, 0), [{ actor: 'fagatka', gesture: 'radio_listen' }]);
  assert.deepEqual(start(d, flager, 1, 3000), [{ actor: 'fagatka', gesture: 'radio_listen' }]);
  assert.ok(d.inRadioConversation);

  const own = { id: 'g1', speaker: 'fagatka' as const, text: 'Znowu?! Przysięgam, te drony mają algorytm Witka.' };
  assert.deepEqual(start(d, own, 0, 6000), [{ actor: 'fagatka', gesture: 'radio_talk' }]);
  assert.deepEqual(d.choiceMade(9000), [{ actor: 'fagatka', gesture: 'radio_talk' }]);
});

test('szybkie przeklikiwanie nie powtarza dotknięcia częściej niż co 1.2 s', () => {
  const d = new GestureDirector();
  const flager = { id: 'f1', speaker: 'flager' as const, text: 'Pierwsze zdanie jest tutaj. Drugie zdanie leci zaraz potem.' };
  assert.equal(start(d, flager, 0, 0).length, 1);
  assert.equal(start(d, flager, 1, RADIO_GESTURE_GAP_MS - 1).length, 0);
  assert.equal(d.choiceMade(RADIO_GESTURE_GAP_MS - 1).length, 0);
  assert.equal(d.choiceMade(RADIO_GESTURE_GAP_MS).length, 1);
});

test('rozmowa radiowa kończy się, gdy odezwie się postać obecna w pokoju', () => {
  const d = new GestureDirector();
  start(d, { id: 'f1', speaker: 'flager', text: 'Słuchaj uważnie, młody.' }, 0, 0);
  start(d, { id: 'k1', speaker: 'kondzio', text: 'Spokojnie, Flager przesadza z tymi nerwami.' }, 0, 5000);
  assert.equal(d.inRadioConversation, false);
  const own = start(d, { id: 'g1', speaker: 'fagatka', text: 'No to co teraz robimy z tym wszystkim?' }, 0, 10000);
  assert.deepEqual(own, []);
  assert.deepEqual(d.choiceMade(20000), []);
  // Flager comes back on the link while Kondzio is in the room: the touch is back.
  assert.deepEqual(start(d, { id: 'f2', speaker: 'flager', text: 'Nie słuchaj go.' }, 0, 30000), [
    { actor: 'fagatka', gesture: 'radio_listen' },
  ]);
});

test('opis sceny daje gest mówiącemu na pierwszym zdaniu', () => {
  const d = new GestureDirector();
  const node = {
    id: 'k1',
    speaker: 'kondzio' as const,
    stageNote: 'Z uznaniem kiwa głową i zatwierdza zwiększony przelew na ekranie',
    text: 'Dobrze to rozegrałeś, przyznaję bez bicia. Przelew już idzie na twój portfel.',
  };
  assert.deepEqual(start(d, node, 0, 0), [{ actor: 'kondzio', gesture: 'agree' }]);
  assert.deepEqual(start(d, node, 1, 5000), []);
  assert.equal(gestureFromStageNote('Patrzy podejrzliwie znad oprawki wizjera'), 'look_around');
  assert.equal(gestureFromStageNote('Zrywa się z krzykiem i zamyka drzwi'), 'angry');
  assert.equal(gestureFromStageNote('Chwila ciszy i ciężkie westchnienie w mikrofon'), 'frustrated');
  assert.equal(gestureFromStageNote('Stoi pod drzwiami w skórzanej kurtce'), null);
  assert.equal(gestureFromStageNote('Oparta o przekrzywiony słup latarni'), null);
  assert.equal(gestureFromStageNote('Budzi się z westchnieniem ulgi.'), null);
  assert.equal(gestureFromStageNote('Kwaśno się krzywi'), 'frustrated');
});

test('Flager nie ma ciała: jego opis sceny nie daje gestu', () => {
  const d = new GestureDirector();
  const node = { id: 'f1', speaker: 'flager' as const, stageNote: 'Ciężkie westchnienie', text: 'No dobra, niech ci będzie.' };
  assert.deepEqual(start(d, node, 0, 0), [{ actor: 'fagatka', gesture: 'radio_listen' }]);
});

test('powiadomienie implantu: Fagatka dotyka skroni', () => {
  const d = new GestureDirector();
  const node = {
    id: 's1',
    speaker: 'system' as const,
    stageNote: '06:30 · Przymusowa aktualizacja siatkówki',
    text: 'Zimny impuls przebiega przez nerw wzrokowy. Nad głową mruga dioda.',
  };
  assert.deepEqual(start(d, node, 0, 0), [{ actor: 'fagatka', gesture: 'implant_touch' }]);
  assert.deepEqual(start(d, { id: 's2', speaker: 'system', text: 'Skrzynka wygląda jak spaghetti.' }, 0, 9000), []);
});

test('treść zdania: powitanie, zgoda, przekleństwo z wykrzyknikiem', () => {
  assert.equal(gestureFromLine('Cześć, młoda. Dawno cię nie było.'), 'greet');
  assert.equal(gestureFromLine('„Siema! Co tam?”'), 'greet');
  assert.equal(gestureFromLine('Dobra, niech będzie.'), 'agree');
  assert.equal(gestureFromLine('Takie rzeczy się nie zdarzają.'), null);
  assert.equal(gestureFromLine('Hejter jeden.'), null);
  assert.equal(gestureFromLine('Kurwa, znowu to samo!'), 'angry');
  assert.equal(gestureFromLine('Kurwa, znowu to samo.'), null);
});

test('gesty z treści mają odstęp ok. 4 s na postać', () => {
  const d = new GestureDirector();
  const node = {
    id: 'm1',
    speaker: 'melci' as const,
    text: 'Dobra, słuchaj mnie teraz bardzo uważnie, bo nie powtórzę. Dobra, jeszcze raz od samego początku tej historii. Dobra, ostatni raz i więcej nie będę tego tłumaczyć.',
  };
  assert.equal(splitSubtitles(node.text).length, 3);
  assert.equal(start(d, node, 0, 0).length, 1);
  assert.equal(start(d, node, 1, CONTENT_GESTURE_GAP_MS - 1).length, 0);
  assert.equal(start(d, node, 2, CONTENT_GESTURE_GAP_MS).length, 1);
});

test('znaczniki ręczne mają pierwszeństwo, autoGestures: false wyłącza resztę', () => {
  const d = new GestureDirector();
  const node = {
    id: 'f1',
    speaker: 'flager' as const,
    text: 'Pamiętam. I pamiętam, jak wtedy płakałeś.',
    gestures: [{ gesture: 'look_around' as const, actor: 'fagatka' as const, onText: 'płakałeś' }],
  };
  const lines = splitSubtitles(node.text);
  const idx = cueLineIndex(node.gestures[0], lines);
  assert.ok(idx >= 0);
  assert.deepEqual(start(d, node, idx, 0), [{ actor: 'fagatka', gesture: 'look_around' }]);

  const quiet = new GestureDirector();
  const silent = { ...node, id: 'f2', autoGestures: false as const, gestures: [] };
  assert.deepEqual(start(quiet, silent, 0, 0), []);
});

test('każda kotwica onText w scenariuszu pasuje do napisu swojego węzła', () => {
  const all = new Map<string, DialogueNode>();
  for (const n of [...Object.values(DIALOGUES), ...Object.values(DANEK_DIALOGUES)]) all.set(n.id, n);
  for (const node of all.values()) {
    const lines = splitSubtitles(node.text);
    for (const cue of node.gestures ?? []) {
      assert.ok(cueLineIndex(cue, lines) >= 0, `${node.id}: „${cue.onText}” nie pasuje do żadnego napisu`);
    }
  }
});
