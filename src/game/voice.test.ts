import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findRecordedVoice, hashDialogueText, type VoiceManifest } from './voice';

test('hashDialogueText jest stabilny i ignoruje różnice w odstępach', () => {
  const a = hashDialogueText('Dobra robota, młody.  Masz tu bliczka.');
  const b = hashDialogueText('Dobra robota, młody.\nMasz tu bliczka.');
  assert.match(a, /^[0-9a-f]{8}$/);
  assert.equal(a, hashDialogueText('Dobra robota, młody.  Masz tu bliczka.'));
  assert.equal(a, b);
  assert.notEqual(a, hashDialogueText('Dobra robota, stary. Masz tu bliczka.'));
});

test('findRecordedVoice zwraca nagranie tylko dla aktualnego tekstu', () => {
  const text = 'Wstawaj, brudasie, hajs się sam nie zrobi.';
  const manifest: VoiceManifest = {
    intro: { file: 'intro.ogg', textHash: hashDialogueText(text), cues: [{ start: 0, end: 2 }] },
    stary: { file: 'stary.ogg', textHash: 'deadbeef' },
  };
  assert.deepEqual(findRecordedVoice(manifest, 'intro', text), {
    url: './voice/intro.ogg',
    cues: [{ start: 0, end: 2 }],
  });
  // Tekst zmieniony po nagraniu — wracamy do lektora AI.
  assert.equal(findRecordedVoice(manifest, 'stary', text), null);
  assert.equal(findRecordedVoice(manifest, 'brak', text), null);
  assert.equal(findRecordedVoice(null, 'intro', text), null);
});

test('findRecordedVoice wybiera wariant tonu po skrócie tekstu', () => {
  const warm = 'Dobrze cię widzieć, Fagatka.';
  const cold = 'Czego znowu chcesz?';
  const manifest: VoiceManifest = {
    sasiad: [
      { file: 'sasiad_cieply.ogg', textHash: hashDialogueText(warm) },
      { file: 'sasiad_zimny.ogg', textHash: hashDialogueText(cold) },
    ],
  };
  assert.equal(findRecordedVoice(manifest, 'sasiad', cold)?.url, './voice/sasiad_zimny.ogg');
  assert.equal(findRecordedVoice(manifest, 'sasiad', warm)?.url, './voice/sasiad_cieply.ogg');
});
