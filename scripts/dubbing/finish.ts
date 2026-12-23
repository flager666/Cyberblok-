/** Surowy plik → plik gry, plus automatyczna kontrola. */
import fs from 'node:fs';
import path from 'node:path';
import { splitSubtitles } from '../../src/game/subtitles';
import type { VoiceLine } from '../../src/game/voiceLines';
import { audioDuration, meanVolume, renderVoice } from './audio';
import { outFile, rawFile, type DubLang, type Take } from './project';
import { reviewTake } from './review';

export function finishTake(lang: DubLang, line: VoiceLine, take: Take): Take {
  const out = outFile(lang, line.id);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  renderVoice(rawFile(lang, line.id), out, take.effect, take.trim);
  take.duration = Math.round(audioDuration(out) * 1000) / 1000;
  take.issues = reviewTake({
    speech: take.speech,
    duration: take.duration,
    meanDb: meanVolume(out),
    cues: take.cues,
    subtitles: splitSubtitles(line.text).length,
  });
  return take;
}
