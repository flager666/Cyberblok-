/**
 * Casting: głosy projektowane z opisów w voices.json, bez klonowania prawdziwych osób.
 *
 *   npx tsx scripts/dubbing/cast.ts                        plan i liczba znaków
 *   … --go [--only flager,danek]                           propozycje (płatne) + strona .dubbing/casting.html
 *   … --choose "flager#2,danek#1"                          zapisz wybrane głosy na koncie i w voices.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { SPEAKERS, type SpeakerId } from '../../src/assets/portraits';
import { listVoiceLines } from '../../src/game/voiceLines';
import { callApi } from './api';
import { writePage, type PageGroup } from './page';
import { loadVoices, saveVoices, WORK } from './project';
import { toSpeech } from './speech';

const { values: args } = parseArgs({
  options: {
    go: { type: 'boolean', default: false },
    only: { type: 'string' },
    choose: { type: 'string' },
  },
});

const DIR = path.join(WORK, 'casting');
const INDEX = path.join(DIR, 'previews.json');
type Previews = Partial<Record<SpeakerId, { text: string; ids: string[] }>>;

const voices = loadVoices();
const previews: Previews = fs.existsSync(INDEX) ? JSON.parse(fs.readFileSync(INDEX, 'utf8')) : {};

/** Kwestie, w których postać brzmi najbardziej jak ona sama. */
const SAMPLES: Partial<Record<SpeakerId, string[]>> = {
  fagatka: ['act1_fagatka_witek', 'act1_miner_miss'],
  flager: ['act1_intro_2', 'act1_flager_a'],
  kondzio: ['act2_kondzio_2'],
  witek: ['act5_freeze_1'],
  melci: ['street_melci_dismissed'],
  rysiek: ['street_rysiek_intro'],
  sasiad: ['act1_neighbor', 'act1_neighbor_wake_win'],
  danek: ['danek_intro_1'],
  system: ['act1_intro_1'],
};

function sampleText(speaker: SpeakerId): string {
  const lines = listVoiceLines('pl').filter((l) => l.speaker === speaker);
  const own = (SAMPLES[speaker] ?? []).map((id) => lines.find((l) => l.id === id)?.text ?? '');
  // Usługa wymaga od 100 do 1000 znaków.
  let text = toSpeech(own.join(' '), 'pl', speaker);
  for (const l of lines) {
    if (text.length >= 140) break;
    if (!own.includes(l.text)) text += ` ${toSpeech(l.text, 'pl', speaker)}`;
  }
  return text.length <= 420 ? text : text.slice(0, text.lastIndexOf(' ', 420));
}

if (args.choose) {
  for (const pick of args.choose.split(/[\s,]+/).filter(Boolean)) {
    const [speaker, number] = pick.split('#') as [SpeakerId, string];
    const voice = voices[speaker];
    const id = previews[speaker]?.ids[Number(number) - 1];
    if (!voice || !id) throw new Error(`Nie ma propozycji „${pick}”`);
    const res = await callApi('/v1/text-to-voice', {
      voice_name: voice.name,
      voice_description: voice.description,
      generated_voice_id: id,
    });
    voice.voiceId = ((await res.json()) as { voice_id: string }).voice_id;
    saveVoices(voices);
    console.log(`✓ ${speaker}: propozycja ${number}`);
  }
} else {
  const speakers = (Object.keys(voices) as SpeakerId[]).filter((s) => !args.only || args.only.split(',').includes(s));
  const chars = speakers.reduce((n, s) => n + sampleText(s).length, 0);
  console.log(`Postaci: ${speakers.length}, znaków w próbkach: ${chars} (usługa zwraca kilka propozycji na postać)`);
  if (!args.go) {
    for (const s of speakers) console.log(`  ${s}: ${sampleText(s)}`);
    console.log('Przebieg na sucho. Casting (płatny): dodaj --go');
  } else {
    fs.mkdirSync(DIR, { recursive: true });
    for (const speaker of speakers) {
      const text = sampleText(speaker);
      const res = await callApi('/v1/text-to-voice/design', {
        model_id: 'eleven_ttv_v4',
        voice_description: voices[speaker]!.description,
        text,
      });
      const data = (await res.json()) as { previews: { audio_base_64: string; generated_voice_id: string }[] };
      data.previews.forEach((p, i) =>
        fs.writeFileSync(path.join(DIR, `${speaker}_${i + 1}.mp3`), Buffer.from(p.audio_base_64, 'base64'))
      );
      previews[speaker] = { text, ids: data.previews.map((p) => p.generated_voice_id) };
      fs.writeFileSync(INDEX, JSON.stringify(previews, null, 1));
      console.log(`✓ ${speaker}: ${data.previews.length} propozycje`);
    }
    const groups: PageGroup[] = (Object.keys(voices) as SpeakerId[])
      .filter((s) => previews[s])
      .map((s) => ({
        title: SPEAKERS[s].name,
        note: previews[s]!.text,
        items: previews[s]!.ids.map((_, i) => ({
          id: `${s}#${i + 1}`,
          title: `Propozycja ${i + 1}`,
          text: '',
          audio: path.join(DIR, `${s}_${i + 1}.mp3`),
        })),
      }));
    const file = path.join(WORK, 'casting.html');
    writePage(file, 'Casting głosów', 'Wybierz po jednym głosie na postać i wklej skopiowany wynik na czacie.', 'pick', groups);
    console.log(`Strona do odsłuchu: ${file}`);
  }
}
