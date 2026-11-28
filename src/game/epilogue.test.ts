import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EPILOGUE_BEATS,
  estimateBeatReadingMs,
  getEpilogueActLabel,
  isEpilogueUnlocked,
  isGoodEndingId,
} from './epilogue';

test('isGoodEndingId returns true only for Cisza Radiowa and Farma Sałaty endings', () => {
  assert.equal(isGoodEndingId('cisza_radiowa'), true);
  assert.equal(isGoodEndingId('salata'), true);
  assert.equal(isGoodEndingId('architekt'), false);
  assert.equal(isGoodEndingId('symbioza'), false);
  assert.equal(isGoodEndingId(null), false);
  assert.equal(isGoodEndingId(undefined), false);
});

test('EPILOGUE_BEATS spans all 3 acts in chronological order with valid TTS lengths', () => {
  assert.ok(EPILOGUE_BEATS.length >= 18);

  const acts = EPILOGUE_BEATS.map((b) => b.act);
  assert.ok(acts.includes('day_farm'));
  assert.ok(acts.includes('evening_cabin'));
  assert.ok(acts.includes('night_horizon'));

  const firstEvening = acts.indexOf('evening_cabin');
  const firstNight = acts.indexOf('night_horizon');
  assert.ok(firstEvening > 0 && firstNight > firstEvening);

  const ids = new Set<string>();
  for (const beat of EPILOGUE_BEATS) {
    assert.ok(!ids.has(beat.id), `Duplicate beat id: ${beat.id}`);
    ids.add(beat.id);
    assert.ok(beat.text.trim().length > 0);
    assert.ok(beat.text.length < 1100, `Beat ${beat.id} exceeds safe TTS length`);
    const ms = estimateBeatReadingMs(beat);
    assert.ok(ms >= 3800 && ms <= 13500, `Reading time out of range for ${beat.id}: ${ms}`);
  }
});

test('EPILOGUE_BEATS preserves core 2036 Martwa Strefa script motifs and finale title', () => {
  const fullScript = EPILOGUE_BEATS.map((b) => b.text).join('\n');
  assert.ok(fullScript.includes('Rok 2036'));
  assert.ok(fullScript.includes('Martwa Strefa'));
  assert.ok(fullScript.includes('adresu MAC'));
  assert.ok(fullScript.includes('Głębokiego Południa'));
  assert.ok(fullScript.includes('pompa wody'));
  assert.ok(fullScript.includes('lampa naftowa'));
  assert.ok(fullScript.includes('Sektorze Alfa'));
  assert.ok(fullScript.includes('DDR4'));
  assert.ok(fullScript.includes('HyperQuantumCPU'));
  assert.ok(fullScript.includes('bliczka przeprosinowego'));

  const lastBeat = EPILOGUE_BEATS[EPILOGUE_BEATS.length - 1];
  assert.equal(lastBeat.isFinaleTitle, true);
  assert.ok(lastBeat.text.includes('Ciąg dalszy nastąpi'));
});

test('getEpilogueActLabel returns non-empty Polish headers for all 3 acts', () => {
  assert.ok(getEpilogueActLabel('day_farm').includes('2036'));
  assert.ok(getEpilogueActLabel('evening_cabin').includes('CHATA'));
  assert.ok(getEpilogueActLabel('night_horizon').includes('NOWEJ WARSZAWY'));
});

test('isEpilogueUnlocked defaults cleanly to false outside browser environment', () => {
  assert.equal(isEpilogueUnlocked(), false);
});
