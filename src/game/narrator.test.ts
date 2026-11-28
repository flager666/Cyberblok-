import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSpeechCacheKey,
  prepareDialogueSpeechText,
  resolveInitialNarratorEnabled,
} from './narrator';

test('prepareDialogueSpeechText cleans formatting while preserving Polish diacritics and punctuation', () => {
  const input = '  *Uwaga!*  Zażółć gęślą jaźń.\n\n  `DRM_LOCK`: brak dostępu...\nKolejna linia.  ';
  const cleaned = prepareDialogueSpeechText(input);
  assert.equal(cleaned, 'Uwaga! Zażółć gęślą jaźń. DRM_LOCK: brak dostępu... Kolejna linia.');
});

test('buildSpeechCacheKey scopes cached audio per speaker and normalized text', () => {
  const k1 = buildSpeechCacheKey('flager', 'Sprawdź  szopę.');
  const k2 = buildSpeechCacheKey('fagatka', 'Sprawdź szopę.');
  const k3 = buildSpeechCacheKey('flager', 'Sprawdź szopę.');
  assert.notEqual(k1, k2);
  assert.equal(k1, k3);
});

test('resolveInitialNarratorEnabled defaults to true outside browser environment', () => {
  assert.equal(resolveInitialNarratorEnabled(), true);
});
