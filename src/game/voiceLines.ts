/**
 * Lista wszystkich kwestii do dubbingu: dialogi z wariantami tonu i epilog.
 * Korzystają z niej eksport scenariusza i `scripts/dubbing/`. Gra jej nie ładuje.
 */
import type { SpeakerId } from '../assets/portraits';
import { EN } from '../i18n/en';
import type { Lang } from '../i18n';
import { EPILOGUE_BEATS } from './epilogue';
import { DIALOGUES } from './script';
import { hashDialogueText } from './voice';

export interface VoiceLine {
  /** Unikalne id kwestii i nazwa pliku bez rozszerzenia, np. `act1_neighbor_v1`. */
  id: string;
  /** Klucz w manifeście: id węzła dialogu albo kwestii epilogu. */
  key: string;
  /** Opis wariantu tonu, pusty dla wersji podstawowej. */
  variant: string;
  speaker: SpeakerId;
  text: string;
  note: string;
  textHash: string;
}

export function listVoiceLines(lang: Lang = 'pl'): VoiceLine[] {
  const tr = (pl: string): string => (lang === 'pl' ? pl : (EN[pl.trim()] ?? pl));
  const out: VoiceLine[] = [];
  const add = (key: string, index: number, variant: string, speaker: SpeakerId, pl: string, note: string) => {
    const text = tr(pl);
    out.push({
      id: index > 0 ? `${key}_v${index}` : key,
      key,
      variant,
      speaker,
      text,
      note: tr(note),
      textHash: hashDialogueText(text),
    });
  };

  for (const [key, node] of Object.entries(DIALOGUES)) {
    add(key, 0, '', node.speaker, node.text, node.stageNote ?? '');
    (node.toneVariants ?? []).forEach((v, i) => {
      const tiers = v.tiers ? ` (${v.tiers.join('/')})` : '';
      const label = `wariant ${i + 1}${tiers}${v.julkizacja ? ' (julkizacja)' : ''}`;
      add(key, i + 1, label, node.speaker, v.text, v.stageNote ?? node.stageNote ?? '');
    });
  }
  for (const beat of EPILOGUE_BEATS) add(beat.id, 0, '', beat.speaker, beat.text, '');
  return out;
}
