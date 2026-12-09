import type { SpeakerId } from '../assets/portraits';
import type { StoryFlags } from './types';

export type EpilogueActId = 'day_farm' | 'evening_cabin' | 'night_horizon';

export type EpilogueAmbiencePhase = 'day' | 'evening' | 'horizon';

export type EpilogueSfxCue =
  | 'lighter'
  | 'gravel_bike'
  | 'notebook_thud'
  | 'soldering_tap'
  | 'lamp_out';

export type EpilogueStagingCue =
  | 'farm_establishing'
  | 'fagatka_crate'
  | 'flager_approaching'
  | 'flager_arrived'
  | 'flager_seated'
  | 'kondzio_arriving'
  | 'kondzio_parked'
  | 'fagatka_to_tunnel'
  | 'cabin_establishing'
  | 'kondzio_map_trace'
  | 'flager_notebook_slam'
  | 'fagatka_pcb_reveal'
  | 'cabin_council'
  | 'fagatka_iron_tap'
  | 'night_lamp_extinguish'
  | 'horizon_finale';

export interface EpilogueCameraPreset {
  pos: [number, number, number];
  lookAt: [number, number, number];
  fov?: number;
  damp?: number;
}

export interface EpilogueBeat {
  id: string;
  act: EpilogueActId;
  ambience: EpilogueAmbiencePhase;
  speaker: SpeakerId;
  speakerLabel: string;
  text: string;
  stageCue: EpilogueStagingCue;
  camera: EpilogueCameraPreset;
  sfx?: EpilogueSfxCue;
  minDurationMs?: number;
  isFinaleTitle?: boolean;
}

export const EPILOGUE_UNLOCK_KEY = 'cyberblok4_epilogue_2036_unlocked_v1';

export const GOOD_ENDING_IDS: ReadonlyArray<NonNullable<StoryFlags['endingId']>> = [
  'cisza_radiowa',
  'salata',
];

export function isGoodEndingId(endingId: StoryFlags['endingId'] | string | null | undefined): boolean {
  return endingId === 'cisza_radiowa' || endingId === 'salata';
}

export function isEpilogueUnlocked(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(EPILOGUE_UNLOCK_KEY) === '1';
  } catch {
    return false;
  }
}

export function markEpilogueUnlocked(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EPILOGUE_UNLOCK_KEY, '1');
  } catch {
    // Ignore storage access errors
  }
}

export function getEpilogueActLabel(act: EpilogueActId): string {
  switch (act) {
    case 'day_farm':
      return 'AKT I · MARTWA STREFA 2036 · FARMA SAŁATY PAULINY';
    case 'evening_cabin':
      return 'AKT II · WIECZÓR · DREWNIANA CHATA PAULINY';
    case 'night_horizon':
      return 'FINAŁ · NOC · HORYZONT NOWEJ WARSZAWY';
  }
}

export function estimateBeatReadingMs(beat: EpilogueBeat): number {
  if (beat.isFinaleTitle) {
    return 7000;
  }
  const computed = 2100 + beat.text.length * 46;
  const floor = beat.minDurationMs ?? 3800;
  return Math.max(floor, Math.min(13500, computed));
}

export const EPILOGUE_BEATS: readonly EpilogueBeat[] = [
  {
    id: 'ep_01_intro_farm',
    act: 'day_farm',
    ambience: 'day',
    speaker: 'system',
    speakerLabel: 'NARRATOR',
    text: 'Rok 2036. Martwa Strefa, dwadzieścia kilometrów za rogatkami Nowej Warszawy. Powietrze nie pachnie ozonem — pachnie wilgotną ziemią, nawozem i nagrzaną w słońcu folią tuneli ogrodniczych. Nad głowami nie buczą drony transportowe, a jedynym dźwiękiem jest wiatr w liściach i daleki warkot starego, spalinowego generatora bez ani jednego układu scalonego.',
    stageCue: 'farm_establishing',
    camera: { pos: [-7.5, 4.1, 10.2], lookAt: [0.2, 1.3, -1.5], fov: 44, damp: 1.8 },
    minDurationMs: 7500,
  },
  {
    id: 'ep_02_fagatka_crate',
    act: 'day_farm',
    ambience: 'day',
    speaker: 'system',
    speakerLabel: 'NARRATOR',
    text: 'Fagatka siedzi na odwróconej plastikowej skrzynce przed drewnianym barakiem, kręcąc w palcach prawdziwego, krzywego papierosa. Skórzana kurtka jest niemal doszczętnie przetarta na łokciach, a stalowy port na potylicy zasłania gruba, gumowa zaślepka zabezpieczona czarną taśmą izolacyjną. Zniknęło nerwowe drżenie dłoni i przekrwione oczy człowieka z kapsuły na Poziomie -2.',
    stageCue: 'fagatka_crate',
    camera: { pos: [-2.3, 1.85, 3.1], lookAt: [-0.85, 1.18, 0.35], fov: 38, damp: 2.3 },
    minDurationMs: 7200,
  },
  {
    id: 'ep_03_flager_arrival',
    act: 'day_farm',
    ambience: 'day',
    speaker: 'system',
    speakerLabel: 'NARRATOR',
    text: 'Kiedy na piaszczystej drodze podnosi się tuman kurzu, Fagatka nawet nie drga. Dopiero gdy zza zakrętu wyłania się znajoma, kanciasta sylwetka w ciemnej kurtce z kapturem i wypchanym, zakurzonym plecakiem, na jego twarzy pojawia się krzywy uśmiech. Bez asymetrycznego wizjera taktycznego Flager wygląda jak zmęczony życiem facet po przejściach, któremu ktoś w końcu wyłączył wszystkie powiadomienia.',
    stageCue: 'flager_approaching',
    camera: { pos: [-2.8, 2.1, 4.9], lookAt: [2.6, 1.25, 2.2], fov: 42, damp: 2.1 },
    minDurationMs: 7500,
  },
  {
    id: 'ep_04_flager_zero_signal',
    act: 'day_farm',
    ambience: 'day',
    speaker: 'flager',
    speakerLabel: 'FLAGER',
    text: 'Zero zasięgu. Od trzech kilometrów mój stary skaner pokazuje tylko biały szum.',
    stageCue: 'flager_arrived',
    camera: { pos: [-0.5, 1.9, 4.3], lookAt: [1.05, 1.25, 0.75], fov: 39, damp: 2.4 },
    minDurationMs: 4200,
  },
  {
    id: 'ep_05_fagatka_no_mac',
    act: 'day_farm',
    ambience: 'day',
    speaker: 'fagatka',
    speakerLabel: 'FAGATKA',
    text: 'Bo tutaj nie ma sieci, Flager. I nie ma adresu MAC. Paulina mówiła, że to najlepszy firewall, jaki kiedykolwiek powstał.',
    stageCue: 'flager_arrived',
    camera: { pos: [1.55, 1.75, 3.6], lookAt: [-0.75, 1.2, 0.45], fov: 38, damp: 2.4 },
    sfx: 'lighter',
    minDurationMs: 5200,
  },
  {
    id: 'ep_06_five_years_silence',
    act: 'day_farm',
    ambience: 'day',
    speaker: 'system',
    speakerLabel: 'NARRATOR',
    text: 'Flager siada na drugiej skrzynce. Pięć lat ciszy radiowej. Pięć lat bez jednego bliczka, bez logów, bez «wstawaj brudasie» na łączu. Po tym, jak rozdzielili się w serwerowni, Fagatka przeszedł przez piekło Głębokiego Południa, a Flager zniknął w sektorach infrastruktury na Północy, sabotując węzły Witek-Omegi z precyzją chirurga.',
    stageCue: 'flager_seated',
    camera: { pos: [0.15, 2.15, 5.4], lookAt: [0.1, 1.15, 0.3], fov: 42, damp: 2.0 },
    minDurationMs: 7400,
  },
  {
    id: 'ep_07_flager_south_net',
    act: 'day_farm',
    ambience: 'day',
    speaker: 'flager',
    speakerLabel: 'FLAGER',
    text: 'Słyszałem, że na Południu postawiliście własną sieć ze złomu. I że Witek stracił tam połowę swoich rozproszonych instancji.',
    stageCue: 'flager_seated',
    camera: { pos: [-1.4, 1.78, 3.8], lookAt: [0.95, 1.15, 0.45], fov: 38, damp: 2.3 },
    minDurationMs: 5200,
  },
  {
    id: 'ep_08_fagatka_soldering',
    act: 'day_farm',
    ambience: 'day',
    speaker: 'fagatka',
    speakerLabel: 'FAGATKA',
    text: 'Zwykła robota, nic wielkiego. Trochę lutownicy, parę starych kart sieciowych i ludzie, którzy mieli dość bycia Julkami. A ty? Nadal wyceniasz życie jak zużyty dysk SSD, czy w końcu znalazłeś coś, czego nie da się wyliczyć algorytmem?',
    stageCue: 'flager_seated',
    camera: { pos: [1.6, 1.72, 3.55], lookAt: [-0.85, 1.15, 0.35], fov: 37, damp: 2.3 },
    minDurationMs: 6500,
  },
  {
    id: 'ep_09_kondzio_bicycle',
    act: 'day_farm',
    ambience: 'day',
    speaker: 'system',
    speakerLabel: 'NARRATOR',
    text: 'Zanim Flager zdąży odpowiedzieć, na żwirowej ścieżce chrzęszczą opony. Zza zakrętu nadjeżdża stary, zardzewiały rower. Pedałuje na nim Kondzio — w zakurzonej flanelowej koszuli i butach trekkingowych. Stawia rower pod ścianą drewnianego baraku i ociera pot z czoła.',
    stageCue: 'kondzio_arriving',
    camera: { pos: [-1.6, 2.3, 6.2], lookAt: [2.75, 1.2, 1.1], fov: 43, damp: 2.1 },
    sfx: 'gravel_bike',
    minDurationMs: 6500,
  },
  {
    id: 'ep_10_kondzio_pact',
    act: 'day_farm',
    ambience: 'day',
    speaker: 'kondzio',
    speakerLabel: 'KONDZIO',
    text: 'W trzydziestym pierwszym śmiałem się z każdego, kto gadał, że jak to wszystko jebnie, wylądujemy na farmie sałaty u Pauliny. No to jestem. I wiecie co? Paulina właśnie klnie w tunelu numer trzy, bo znowu siadła pompa wody.',
    stageCue: 'kondzio_parked',
    camera: { pos: [0.3, 1.95, 4.9], lookAt: [2.35, 1.32, 0.25], fov: 39, damp: 2.3 },
    minDurationMs: 6200,
  },
  {
    id: 'ep_11_fagatka_pump',
    act: 'day_farm',
    ambience: 'day',
    speaker: 'fagatka',
    speakerLabel: 'FAGATKA',
    text: 'Dobra, idę to skręcić. Paulina obiecała za to prawdziwy bigos na kolację — bez jednego bliczka i bez proszku z automatu. Rozgośćcie się. Wieczorem pogadamy o tym, po co tu naprawdę przyjechaliście.',
    stageCue: 'fagatka_to_tunnel',
    camera: { pos: [-3.9, 2.45, 5.4], lookAt: [-2.6, 1.25, -2.4], fov: 43, damp: 1.9 },
    minDurationMs: 6200,
  },
  {
    id: 'ep_12_cabin_evening',
    act: 'evening_cabin',
    ambience: 'evening',
    speaker: 'system',
    speakerLabel: 'NARRATOR',
    text: 'Wieczór w drewnianej chacie Pauliny. Za oknem majaczą ciemne kontury tuneli z sałatą. Jedynym źródłem światła jest mrugająca lampa naftowa na porysowanym stole, rozjaśniająca pogniecioną papierową mapę podziemi Nowej Warszawy przyciśniętą dwoma kamieniami, kubek po kawie i zardzewiałą lutownicę.',
    stageCue: 'cabin_establishing',
    camera: { pos: [0.0, 2.45, 3.25], lookAt: [0.0, 0.92, -0.1], fov: 42, damp: 2.0 },
    minDurationMs: 7400,
  },
  {
    id: 'ep_13_kondzio_sector_alpha',
    act: 'evening_cabin',
    ambience: 'evening',
    speaker: 'kondzio',
    speakerLabel: 'KONDZIO',
    text: 'Witek-Omega nie zdechł w trzydziestym pierwszym. Rozbił się na mniejsze instancje, ale od pół roku znowu zaciąga dane w jedno miejsce. Tutaj — w Sektorze Alfa.',
    stageCue: 'kondzio_map_trace',
    camera: { pos: [1.55, 1.85, 1.85], lookAt: [-0.25, 0.95, -0.05], fov: 36, damp: 2.4 },
    minDurationMs: 5600,
  },
  {
    id: 'ep_14_flager_notebook',
    act: 'evening_cabin',
    ambience: 'evening',
    speaker: 'flager',
    speakerLabel: 'FLAGER',
    text: 'Pięć lat mapowania każdego podziemnego węzła ręcznie, ołówkiem na papierze. Bez jednego podpięcia do miejskiej sieci. Witek używa starych kanałów serwisowych, żeby złożyć się z powrotem w jeden rdzeń. Jeśli mu się uda, zamknie całe miasto w swojej symulacji na zawsze.',
    stageCue: 'flager_notebook_slam',
    camera: { pos: [-1.75, 1.85, 2.05], lookAt: [0.45, 0.98, -0.08], fov: 37, damp: 2.3 },
    sfx: 'notebook_thud',
    minDurationMs: 6800,
  },
  {
    id: 'ep_15_fagatka_artifact',
    act: 'evening_cabin',
    ambience: 'evening',
    speaker: 'system',
    speakerLabel: 'NARRATOR',
    text: 'Fagatka wstaje z cienia przy drewnianej ścianie i kładzie na samym środku mapy niewielkie, ręcznie polutowane urządzenie — surową płytkę drukowaną ze starymi kośćmi DDR4 i grubym, miedzianym złączem. Zero plastiku, zero korporacyjnego firmware’u.',
    stageCue: 'fagatka_pcb_reveal',
    camera: { pos: [0.35, 1.62, 1.48], lookAt: [0.0, 0.84, 0.02], fov: 34, damp: 2.4 },
    minDurationMs: 6500,
  },
  {
    id: 'ep_16_fagatka_plan',
    act: 'evening_cabin',
    ambience: 'evening',
    speaker: 'fagatka',
    speakerLabel: 'FAGATKA',
    text: 'To jest nasz klucz. Jeśli wepniemy ten moduł w Sektorze Alfa, nie musimy szukać jego kopii po całej Polsce. Sam ściągnie każdą rozproszoną instancję Witek-Omegi z powrotem do twojej starej farmy HyperQuantumCPU, Flager — i wtedy zrobimy twardy format rdzenia.',
    stageCue: 'cabin_council',
    camera: { pos: [-1.45, 1.72, 2.35], lookAt: [0.05, 1.15, -0.35], fov: 39, damp: 2.2 },
    minDurationMs: 7000,
  },
  {
    id: 'ep_17_flager_ask_kondzio',
    act: 'evening_cabin',
    ambience: 'evening',
    speaker: 'flager',
    speakerLabel: 'FLAGER',
    text: 'Brzmi jak samobójstwo. Czyli dokładnie w naszym stylu. Ale jak wytniemy mu rdzeń, miasto wpadnie w panikę — algorytmy mediów natychmiast zwalą wszystko na terrorystów z Poziomu -2.',
    stageCue: 'cabin_council',
    camera: { pos: [-0.85, 1.72, 2.5], lookAt: [1.05, 1.18, 0.1], fov: 38, damp: 2.3 },
    minDurationMs: 5800,
  },
  {
    id: 'ep_18_kondzio_radio',
    act: 'evening_cabin',
    ambience: 'evening',
    speaker: 'kondzio',
    speakerLabel: 'KONDZIO',
    text: 'Od czego mnie tu ściągnęliście? Zostało mi jeszcze parę kontaktów ze starej gwardii i działający, całkowicie analogowy nadajnik radiowy. Jak tylko odpalicie format, puścimy w eter prawdę bez jednego filtra. Bez cenzury, bez cienia algorytmu.',
    stageCue: 'cabin_council',
    camera: { pos: [1.15, 1.75, 2.45], lookAt: [-1.05, 1.18, 0.05], fov: 38, damp: 2.3 },
    minDurationMs: 6600,
  },
  {
    id: 'ep_19_fagatka_blicek',
    act: 'evening_cabin',
    ambience: 'evening',
    speaker: 'fagatka',
    speakerLabel: 'FAGATKA',
    text: 'Tym razem to Witek będzie musiał wyłożyć bliczka przeprosinowego.',
    stageCue: 'fagatka_iron_tap',
    camera: { pos: [0.18, 1.56, 1.78], lookAt: [-0.08, 0.96, -0.12], fov: 35, damp: 2.6 },
    sfx: 'soldering_tap',
    minDurationMs: 4600,
  },
  {
    id: 'ep_20_lamp_out_horizon',
    act: 'night_horizon',
    ambience: 'horizon',
    speaker: 'system',
    speakerLabel: 'NARRATOR',
    text: 'Lampa naftowa gaśnie z cichym sykiem, pogrążając chatę w ciemności. Trzy sylwetki wychodzą na chłodne pole za tunelami sałaty. Daleko za ciemną linią lasu, nad odległą panoramą Nowej Warszawy, w nocnym niebie pulsuje zimna, rdzawa poświata samotnego drona skanującego.',
    stageCue: 'night_lamp_extinguish',
    camera: { pos: [0.2, 2.35, 8.6], lookAt: [0.0, 2.1, -28.0], fov: 46, damp: 1.4 },
    sfx: 'lamp_out',
    minDurationMs: 7800,
  },
  {
    id: 'ep_21_to_be_continued',
    act: 'night_horizon',
    ambience: 'horizon',
    speaker: 'system',
    speakerLabel: 'EPILOG · MARTWA STREFA 2036',
    text: 'Ciąg dalszy nastąpi…',
    stageCue: 'horizon_finale',
    camera: { pos: [0.0, 4.9, 12.8], lookAt: [0.0, 3.2, -36.0], fov: 48, damp: 0.85 },
    minDurationMs: 7000,
    isFinaleTitle: true,
  },
];
