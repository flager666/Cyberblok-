import type {
  ActNumber,
  DanekStage,
  DialogueChoice,
  DialogueNode,
  InventoryItem,
  MapId,
  StoryFlags,
} from './types';

/*
 * Zadanie poboczne „Minority Control: Najlepszy Temat na Mieście” (Danek „Jasnowidz”).
 *
 * Trzy cykle (Akt I, II, III): zebranie trzech składników -> warzenie w słoiku z grzałką USB ->
 * trans i wizja -> likwidacja jednego drobiazgu z przeszłości (Efekt Motyla) -> nagroda i kolejny
 * fragment Mapy Anomalii. Kroki zbierania i likwidacji są dodatkowymi wyborami wpiętymi
 * w istniejące rozmowy (koparka, Rysiek, automaty, Sąsiad 4B...), dzięki czemu quest nigdy nie
 * zasłania głównej fabuły tych obiektów.
 */

type QuestItem = Omit<InventoryItem, 'quantity'>;
type IngredientFlag = 'danekIng1' | 'danekIng2' | 'danekIng3';

const item = (id: string, name: string, description: string): QuestItem => ({
  id,
  name,
  description,
  category: 'quest',
});

export const DANEK_ITEMS = {
  coolant: item(
    'danek_coolant',
    'Koncentrat z chłodzenia koparki',
    'Strzykawka różowego płynu z obiegu nielegalnej koparki. Pachnie spaloną płytką i energetykiem. Składnik dla Danka.'
  ),
  capDust: item(
    'danek_cap_dust',
    'Pył z kondensatorów (rocznik 2018)',
    'Woreczek strunowy szarego pyłu z wylutowanych elektrolitów. Danek twierdzi, że 2018 to był dobry rocznik.'
  ),
  catalyst: item(
    'danek_catalyst',
    'Zmutowany porost zza automatu',
    'Fioletowy porost, który wyrósł na ciepłym zasilaczu automatu z nuggetsami. Lekko świeci. Katalizator dla Danka.'
  ),
  milkDrop: item(
    'danek_catalyst',
    'Kropla Cyber-Mleka w fiolce',
    'Jedna kropla mleka od Cyber-Kozy w fiolce po kroplach do oczu. Katalizator dla Danka.'
  ),
  rottenByte: item(
    'danek_rotten_byte',
    'Zgniły bajt',
    'Odprysk pękniętej płyty z zielonym nalotem na ścieżkach. Danek mówi, że tam siedzi zgniły bajt. Składnik dla Danka.'
  ),
  projectorDust: item(
    'danek_projector_dust',
    'Kurz z wentylatora projektora',
    'Kłąb kurzu z wentylatora projektora hologramu Kondzia. Naelektryzowany korporacyjnym światłem. Składnik dla Danka.'
  ),
  goatCondensate: item(
    'danek_goat_condensate',
    'Kondensat z obudowy Cyber-Kozy',
    'Kilka mętnych kropel zeskrobanych z radiatora Cyber-Kozy. Pachnie sianem i lutem. Składnik dla Danka.'
  ),
  ozone: item(
    'danek_ozone',
    'Ozon w słoiku po ogórkach',
    'Słoik zakręcony tuż po wyładowaniu w skrzynce sieciowej. W środku nic nie widać, ale pachnie burzą. Składnik dla Danka.'
  ),
  vendingFilter: item(
    'danek_vending_filter',
    'Filtr z automatu na Ulicy',
    'Tłusty filtr powietrza z automatu z nuggetsami. Ma w sobie dziesięć lat ulicznych oparów. Składnik dla Danka.'
  ),
  pipeCondensate: item(
    'danek_pipe_condensate',
    'Kondensat z rur w Zaułku',
    'Butelka wody kapiącej z rur kondensacyjnych nad skrzynką Pauliny. Danek nazywa to „wodą z charakterem”.'
  ),
} as const;

interface DanekCycle {
  gather: DanekStage;
  vision: DanekStage;
  target: DanekStage;
  done: DanekStage;
  /** Act in which the cycle can be started. */
  minAct: ActNumber;
  ingredients: {
    flag: IngredientFlag;
    label: string;
    where: string;
    mapId: MapId;
    fallback?: { fromAct: ActNumber; label: string; where: string; mapId: MapId };
  }[];
  itemIds: string[];
  targetLabel: string;
  targetWhere: string;
  targetMapId: MapId;
}

export const DANEK_CYCLES: readonly DanekCycle[] = [
  {
    gather: 'c1_gather',
    vision: 'c1_vision',
    target: 'c1_target',
    done: 'c1_rest',
    minAct: 1,
    ingredients: [
      { flag: 'danekIng1', label: 'koncentrat z chłodzenia koparki', where: 'Piwnica', mapId: 'basement' },
      { flag: 'danekIng2', label: 'pył z kondensatorów 2018', where: 'Kram Ryśka w Zaułku lub worki e-odpadów na Ulicy', mapId: 'alley' },
      { flag: 'danekIng3', label: 'porost zza automatu (albo kropla Cyber-Mleka)', where: 'Korytarz', mapId: 'corridor' },
    ],
    itemIds: ['danek_coolant', 'danek_cap_dust', 'danek_catalyst'],
    targetLabel: 'zardzewiały bezpiecznik z 2020',
    targetWhere: 'puszka transformatora na Ulicy',
    targetMapId: 'street',
  },
  {
    gather: 'c2_gather',
    vision: 'c2_vision',
    target: 'c2_target',
    done: 'c2_rest',
    minAct: 2,
    ingredients: [
      { flag: 'danekIng1', label: 'zgniły bajt', where: 'sterta e-odpadów w Piwnicy', mapId: 'basement' },
      {
        flag: 'danekIng2',
        label: 'kurz z wentylatora projektora Kondzia',
        where: 'Kapsuła',
        mapId: 'capsule',
        // Kondzio's hologram leaves after Act II; the CRT fans in the den hold the same dust.
        fallback: { fromAct: 3, label: 'kurz z wentylatorów CRT', where: 'dziupla Danka', mapId: 'danek_den' },
      },
      { flag: 'danekIng3', label: 'kondensat z Cyber-Kozy', where: 'Szopa przy Ulicy', mapId: 'shed' },
    ],
    itemIds: ['danek_rotten_byte', 'danek_projector_dust', 'danek_goat_condensate'],
    targetLabel: 'fioletowy kabelek w Paczkomacie',
    targetWhere: 'Skrytka 404 w Zaułku',
    targetMapId: 'alley',
  },
  {
    gather: 'c3_gather',
    vision: 'c3_vision',
    target: 'c3_target',
    done: 'complete',
    minAct: 3,
    ingredients: [
      { flag: 'danekIng1', label: 'ozon z wyładowań', where: 'skrzynka sieciowa na Ulicy', mapId: 'street' },
      { flag: 'danekIng2', label: 'filtr z automatu', where: 'automat z nuggetsami na Ulicy', mapId: 'street' },
      { flag: 'danekIng3', label: 'kondensat z rur', where: 'nad skrzynką Pauliny w Zaułku', mapId: 'alley' },
    ],
    itemIds: ['danek_ozone', 'danek_vending_filter', 'danek_pipe_condensate'],
    targetLabel: 'budzik Sąsiada 4B',
    targetWhere: 'Korytarz',
    targetMapId: 'corridor',
  },
];

const RESET_INGREDIENTS = { danekIng1: false, danekIng2: false, danekIng3: false } as const;

export function getDanekCycle(stage: DanekStage): DanekCycle | null {
  return DANEK_CYCLES.find((c) => [c.gather, c.vision, c.target].includes(stage)) ?? null;
}

export function hasAllDanekIngredients(flags: StoryFlags): boolean {
  return flags.danekIng1 && flags.danekIng2 && flags.danekIng3;
}

/** Dialogue opened by talking to Danek in his den, for the current quest state. */
export function getDanekDenDialogue(flags: StoryFlags, act: ActNumber): string {
  switch (flags.danekStage) {
    case 'unmet':
      return 'danek_intro_1';
    case 'c1_gather':
      return hasAllDanekIngredients(flags) ? 'danek_c1_brew_1' : 'danek_c1_waiting';
    case 'c1_vision':
      return 'danek_c1_vision_reminder';
    case 'c1_target':
      return 'danek_c1_reward_1';
    case 'c1_rest':
      return act >= 2 ? 'danek_c2_intro_1' : 'danek_rest_sleep';
    case 'c2_gather':
      return hasAllDanekIngredients(flags) ? 'danek_c2_brew_1' : 'danek_c2_waiting';
    case 'c2_vision':
      return 'danek_c2_vision_reminder';
    case 'c2_target':
      return 'danek_c2_reward_1';
    case 'c2_rest':
      return act >= 3 ? 'danek_c3_intro_1' : 'danek_rest_sleep';
    case 'c3_gather':
      return hasAllDanekIngredients(flags) ? 'danek_c3_brew_1' : 'danek_c3_waiting';
    case 'c3_vision':
      return 'danek_c3_vision_reminder';
    case 'c3_target':
      return 'danek_c3_reward_1';
    case 'complete':
    default:
      return 'danek_complete_idle';
  }
}

/** True while a cycle is under way (warned about before the point-of-no-return stream). */
export function isDanekCycleActive(flags: StoryFlags): boolean {
  return /_(gather|vision|target)$/.test(flags.danekStage);
}

type CycleIngredient = DanekCycle['ingredients'][number];
const resolveIngredient = (ing: CycleIngredient, act: ActNumber) =>
  ing.fallback && act >= ing.fallback.fromAct ? { ...ing, ...ing.fallback } : ing;

/** HUD objective for the quest, or null when it has nothing to say on this map. */
export function getDanekObjective(mapId: MapId, flags: StoryFlags, act: ActNumber): string | null {
  const stage = flags.danekStage;
  if (stage === 'c1_gather' && !flags.danekIng1 && !flags.minerDiscovered && mapId === 'basement') {
    return 'Minority Control — Idź od Skrzynki Rozdzielczej za grubym kablem Danka (ukryta koparka)';
  }
  if (mapId === 'danek_den') {
    if (stage === 'unmet') return 'Dziupla Danka — Pogadaj z Jasnowidzem na materacu';
    const cycle = getDanekCycle(stage);
    if (cycle && stage === cycle.gather) {
      return hasAllDanekIngredients(flags)
        ? 'Minority Control — Oddaj Dankowi wszystkie trzy składniki'
        : `Minority Control — Brakuje: ${cycle.ingredients
            .filter((i) => !flags[i.flag])
            .map((i) => resolveIngredient(i, act))
            .map((i) => `${i.label} (${i.where})`)
            .join(' · ')}`;
    }
    if (cycle && stage === cycle.vision) {
      return `Minority Control — Zlikwiduj cel z wizji: ${cycle.targetLabel} (${cycle.targetWhere})`;
    }
    if (cycle && stage === cycle.target) return 'Minority Control — Powiedz Dankowi, że cel zlikwidowany';
    if ((stage === 'c1_rest' && act >= 2) || (stage === 'c2_rest' && act >= 3)) {
      return 'Minority Control — Danek znowu coś widzi. Pogadaj z nim';
    }
    return 'Dziupla Danka — Wróć drzwiami do Piwnicy';
  }
  const cycle = getDanekCycle(stage);
  if (!cycle) return null;
  if (stage === cycle.gather) {
    if (hasAllDanekIngredients(flags)) {
      return mapId === 'basement'
        ? 'Minority Control — Masz komplet. Wejdź do dziupli Danka (drzwi w dolnej ścianie Piwnicy)'
        : null;
    }
    const here = cycle.ingredients
      .filter((i) => !flags[i.flag])
      .map((i) => resolveIngredient(i, act))
      .filter((i) => i.mapId === mapId);
    if (here.length === 0) return null;
    return `Minority Control — Składnik dla Danka tutaj: ${here.map((i) => i.label).join(' · ')}`;
  }
  if (stage === cycle.vision && mapId === cycle.targetMapId) {
    return `Minority Control — Efekt Motyla: zlikwiduj ${cycle.targetLabel}`;
  }
  if (stage === cycle.target && mapId === 'basement') {
    return 'Minority Control — Cel zlikwidowany. Wróć do dziupli Danka';
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Dialogi
// ---------------------------------------------------------------------------------------------

const DEN_NOTE =
  'Przerobiona suszarnia obok Piwnicy. Na sznurach zamiast prania wiszą wydruki z drukarki igłowej, pod ścianą buczy stos monitorów CRT. Danek siedzi po turecku na materacu, w hełmie z folii miedzianej oklejonym elektrodami EKG.';

export const DANEK_DIALOGUES: Record<string, DialogueNode> = {
  // ---------------------------------------------------------------- Wprowadzenie (Akt I)
  danek_intro_1: {
    id: 'danek_intro_1',
    gestures: [{ gesture: 'point', onText: 'czerwoną kropkę' }],
    speaker: 'danek',
    stageNote: DEN_NOTE,
    text: 'Widzisz tę czerwoną kropkę? To jest apokalipsa za trzy dni. Ale obraz mi się rozjeżdża, bo ten towar od chłopaków z góry to sama chemia z korpo. Potrzebuję czegoś czystego, mocniejszego, z charakterem. Jak zasnę na trzeźwo, to koniec — wyłączy mi się radar i nikt nie wyłapie anomalii.',
    nextNodeId: 'danek_intro_2',
  },
  danek_intro_2: {
    id: 'danek_intro_2',
    gestures: [{ gesture: 'look_around' }, { gesture: 'point', onText: 'Widzisz te mapy' }],
    speaker: 'danek',
    stageNote: 'Wskazuje na tablicę: mapę dzielnicy przeszytą czerwonymi kablami ze skrętki. Obraz na monitorach drga jak stream w 144p.',
    text: 'Słuchaj, Fagatka, nie patrz na mnie jak na ćpuna. Ja tu robię za cały wydział prewencji czasoprzestrzennej. Widzisz te mapy? Każda nitka to potencjalny koniec świata. Dopóki trzymam cykl i mam dobry temat, wyłapuję te anomalie, zanim się zmaterializują. Wystarczy skasować jeden drobny element z przeszłości i cyk — ludzkość kupuje sobie kolejny tydzień.',
    nextNodeId: 'danek_intro_3',
  },
  danek_intro_3: {
    id: 'danek_intro_3',
    speaker: 'fagatka',
    stageNote: 'Zerkasz na otwartą szufladę pod stosem monitorów. Pełna fiolek, strzykawek i woreczków strunowych.',
    text: 'Przecież masz pełną szufladę tego swojego stuffu.',
    nextNodeId: 'danek_intro_4',
  },
  danek_intro_4: {
    id: 'danek_intro_4',
    gestures: [{ gesture: 'deny', onText: 'Ten już nie klepie' }, { gesture: 'question', onText: 'koniec świata?' }],
    speaker: 'danek',
    stageNote: 'Zatrzaskuje szufladę kolanem, nie wstając z materaca.',
    text: 'Ten? Ten już nie klepie, młody! Na tym to ja co najwyżej przewidzę, że jutro w automacie znowu zabraknie sosu do nuggetsów. Do wykrywania apokalipsy potrzebuję nowej receptury. Jak przerwę cykl i zasnę normalnie, to mój mózg zresetuje bufory. Wizje znikną, mapy zgasną i za tydzień wszyscy tu wyparujemy. Idziesz szukać składników, czy wolisz koniec świata?',
    choices: [
      {
        id: 'danek_intro_accept',
        label: '„Dawaj tę recepturę. Ale jak się okaże, że ratuję świat przed brakiem sosu, to stawiasz nuggetsy.”',
        nextNodeId: 'danek_intro_recipe',
        effects: {
          flags: { danekStage: 'c1_gather', ...RESET_INGREDIENTS, danekMinerTip: true },
          xp: 10,
          addJournal: {
            id: 'quest_minority_control',
            title: 'Minority Control: Najlepszy Temat na Mieście',
            body: 'Danek „Jasnowidz” z suszarni obok Piwnicy twierdzi, że bez „mocniejszego tematu” jego wizje zgasną, a z nimi świat. Receptura (cykl 1): koncentrat z chłodzenia koparki w Piwnicy, pył z kondensatorów z 2018 od Ryśka „BGA”, zmutowany porost zza automatu na Korytarzu (albo kropla Cyber-Mleka).',
            act: 1,
          },
          toast: 'Nowe zadanie poboczne: Minority Control',
        },
      },
      {
        id: 'danek_intro_decline',
        label: '„Wolę koniec świata. Przynajmniej nie będę musiał wstawać na szóstą.”',
        nextNodeId: 'danek_intro_decline',
      },
    ],
  },
  danek_intro_decline: {
    id: 'danek_intro_decline',
    speaker: 'danek',
    stageNote: 'Wzrusza ramionami i wraca wzrokiem do pulsującej kropki.',
    text: 'Szanuję. Fatalizm to też jakiś temat. Jak zmienisz zdanie, to wiesz, gdzie mnie szukać. Ja się stąd nie ruszam — dosłownie, nogi mi zdrętwiały w 2029.',
  },
  danek_intro_recipe: {
    id: 'danek_intro_recipe',
    speaker: 'danek',
    stageNote: 'Wyrywa ze sznura wydruk i dyktuje z niego jak z recepty.',
    text: 'Po pierwsze: koncentrat z chłodzenia tej koparki, co za ścianą żre prąd z całego bloku. Nie widzisz jej? Idź od skrzynki rozdzielczej w Piwnicy za grubym czarnym kablem, który nie idzie do mieszkań. Po drugie: pył z kondensatorów z 2018 — Rysiek „BGA” ma tego pełne szuflady, tylko nie mów, że dla mnie. Po trzecie katalizator: zmutowany porost zza automatu z nuggetsami na Korytarzu. A jak masz dojścia do mleka od tej kozy z szopy, to jedna kropla też zadziała. Grzałkę USB i słoik mam swoje.',
  },

  danek_rest_sleep: {
    id: 'danek_rest_sleep',
    autoGestures: false,
    speaker: 'danek',
    stageNote: 'Siedzi z zamkniętymi oczami, palce na kolanach. Monitory pokazują spokojny, zielony szum.',
    text: 'Ćśś. Trzymam linię. Na razie miasto stoi — kupiliśmy mu tydzień. Nowy temat się jeszcze nie wykluł. Przyjdź, jak świat się przekręci o kolejny akt, to coś zobaczę.',
  },

  // ---------------------------------------------------------------- Cykl 1
  danek_c1_waiting: {
    id: 'danek_c1_waiting',
    gestures: [{ gesture: 'deny', onText: 'Jeszcze nie komplet' }],
    speaker: 'danek',
    stageNote: 'Bębni palcami w słoik z grzałką USB.',
    text: 'Jeszcze nie komplet, młody. Koncentrat z koparki w Piwnicy, pył z kondensatorów od Ryśka albo z worków na Ulicy, porost zza automatu na Korytarzu. Bez wszystkich trzech nie odpalam — wyjdzie mi wizja w 144p i przewidzę co najwyżej deszcz.',
    choices: [
      {
        id: 'danek_c1_milk_drop',
        label: '[Cyber-Mleko] Wpuść do słoika jedną kroplę Cyber-Mleka jako katalizator.',
        sublabel: 'Mleko zostaje w ekwipunku',
        flagReq: 'cyberMilkObtained',
        hideIfFlag: 'danekIng3',
        nextNodeId: 'danek_c1_milk_drop',
        effects: {
          flags: { danekIng3: true },
          xp: 15,
          addItem: DANEK_ITEMS.milkDrop,
          toast: 'Katalizator dla Danka: kropla Cyber-Mleka',
        },
      },
      { id: 'danek_c1_waiting_leave', label: '„Dobra, dobra. Idę.”' },
    ],
  },
  danek_c1_milk_drop: {
    id: 'danek_c1_milk_drop',
    gestures: [{ gesture: 'think', onText: 'Od kozy' }],
    speaker: 'danek',
    stageNote: 'Patrzy na kroplę pod światło gołej żarówki, jakby to był diament.',
    text: 'Od kozy? Z DRM-em? O, to jest czysty temat. Organiczny, a jednak z licencją. Odłóż do fiolki, nie rozlej.',
  },
  danek_c1_ing1_got: {
    id: 'danek_c1_ing1_got',
    speaker: 'system',
    stageNote: 'Nielegalna koparka · obieg chłodzenia',
    text: 'Odkręcasz zawór spustowy i nabierasz do strzykawki gęstego, różowego płynu. Jest ciepły jak herbata i pachnie jak spalona płytka po energetyku. Koparka nawet nie zwalnia — jej to wszystko jedno.',
  },
  danek_c1_ing2_rysiek: {
    id: 'danek_c1_ing2_rysiek',
    speaker: 'rysiek',
    stageNote: 'Rysiek sięga pod blat, nawet nie patrząc, i wysypuje do woreczka strunowego szczyptę szarego pyłu z wylutowanych elektrolitów.',
    text: 'Znowu ten wariat coś gotuje? Weź to, tylko nie mów, że ode mnie.',
  },
  danek_c1_ing2_ewaste_win: {
    id: 'danek_c1_ing2_ewaste_win',
    speaker: 'system',
    stageNote: 'Worki z e-odpadami · płyta z 2018',
    text: 'Znajdujesz płytę z datą 2018 na laminacie. Grot lutownicy, trzy ruchy i spuchnięte kondensatory wypadają do woreczka. Zgniatasz je w palcach na drobny, szary pył.',
  },
  danek_c1_ing2_ewaste_brute: {
    id: 'danek_c1_ing2_ewaste_brute',
    speaker: 'system',
    stageNote: 'Worki z e-odpadami · bez finezji',
    text: 'Wyrywasz kondensatory kombinerkami razem z kawałkiem laminatu. Jeden jeszcze trzymał ładunek i strzela ci w palce. Pył jest, palce jakoś też.',
  },
  danek_c1_ing3_lichen: {
    id: 'danek_c1_ing3_lichen',
    speaker: 'fagatka',
    stageNote: 'Wsuwasz rękę w szparę za automatem. Na ciepłej obudowie zasilacza rośnie fioletowy porost, który leciutko świeci.',
    text: 'Fuj. Ciepłe i miękkie. Jak to mnie przeżyje, to zgłaszam się do Sanepidu. Najpierw jednak do Danka.',
  },
  danek_c1_brew_1: {
    id: 'danek_c1_brew_1',
    speaker: 'danek',
    stageNote: 'Wsypuje, wlewa i wtrząsa wszystko do słoika. Grzałka USB syczy, płyn robi się krwistoczerwony.',
    text: 'Koncentrat, pył, katalizator. Grzałka na pięć woltów, bo na dziewięciu wychodzi z tego chemia z korpo. Teraz cisza. Jak zacznę gadać od rzeczy, to znaczy, że działa.',
    nextNodeId: 'danek_c1_brew_2',
    effects: {
      removeItem: ['danek_coolant', 'danek_cap_dust', 'danek_catalyst'],
      flags: { danekStage: 'c1_vision', ...RESET_INGREDIENTS },
      visualFx: 'shock_glitch',
      xp: 15,
    },
  },
  danek_c1_brew_2: {
    id: 'danek_c1_brew_2',
    speaker: 'system',
    stageNote: 'Trans',
    text: 'Danek wypija łyk prosto ze słoika, opada na materac i nieruchomieje z głową na piersi. Monitory CRT jeden po drugim przechodzą w czerwień. Na tablicy pulsuje kropka podpisana „ANOMALIA KRYTYCZNA”.',
    nextNodeId: 'danek_c1_vision',
  },
  danek_c1_vision: {
    id: 'danek_c1_vision',
    speaker: 'danek',
    stageNote: 'Mówi z zamkniętymi oczami, wolno, jakby czytał z bufora.',
    text: 'Widzę... puszkę. Transformator na Ulicy. W środku zardzewiały bezpiecznik, rocznik 2020. Za trzy dni ktoś go wymieni na nowy. Prąd w szopie skoczy, koza się zrestartuje, mleko pójdzie w chmurę, chmura spadnie na Sektor B... i nie ma Sektora B. Wyjmij ten bezpiecznik, zanim ktoś go naprawi.',
    effects: { toast: 'Efekt Motyla: zardzewiały bezpiecznik w puszce transformatora (Ulica)' },
  },
  danek_c1_vision_reminder: {
    id: 'danek_c1_vision_reminder',
    speaker: 'danek',
    stageNote: 'Wciąż w transie. Kropka na tablicy pulsuje.',
    text: 'Bezpiecznik... transformator... Ulica... Tik-tak, młody.',
  },
  danek_c1_target_1: {
    id: 'danek_c1_target_1',
    speaker: 'system',
    stageNote: 'Puszka transformatora · Efekt Motyla',
    text: 'Pod zardzewiałą klapą siedzi rząd bezpieczników. Jeden wygląda na starszy od reszty: rdza, nalepka „2020”, a nad nim kable, które wciąż buczą.',
    choices: [
      {
        id: 'danek_c1_target_careful',
        label: '[LUTOWNICA] Odłącz zasilanie gałęzi i wykręć bezpiecznik jak człowiek.',
        skillCheck: {
          id: 'lutownica:danek_c1_fuse',
          stat: 'lutownica',
          difficulty: 8,
          kind: 'white',
          successNodeId: 'danek_c1_target_done',
          failureNodeId: 'danek_c1_target_fail',
          successEffects: { flags: { danekStage: 'c1_target' }, xp: 20, toast: 'Bezpiecznik z 2020 zlikwidowany. Wróć do Danka' },
          failureEffects: { hepDelta: -5, visualFx: 'shock_glitch', toast: 'Kopnęło! -5 HEP' },
        },
      },
      {
        id: 'danek_c1_target_brute',
        label: 'Wyrwij go kombinerkami. Co może pójść nie tak.',
        sublabel: 'Zawsze działa · -10 HEP',
        nextNodeId: 'danek_c1_target_brute',
        effects: {
          flags: { danekStage: 'c1_target' },
          hepDelta: -10,
          visualFx: 'shock_glitch',
          xp: 15,
          toast: 'Bezpiecznik wyrwany (razem z kawałkiem ciebie). Wróć do Danka',
        },
      },
      { id: 'danek_c1_target_leave', label: 'Zamknij klapę. Jeszcze nie teraz.' },
    ],
  },
  danek_c1_target_done: {
    id: 'danek_c1_target_done',
    speaker: 'system',
    stageNote: 'Efekt Motyla',
    text: 'Bezpiecznik wychodzi z gniazda z cichym chrupnięciem rdzy. Nic nie wybucha, nic nie gaśnie. Gdzieś w oddali Cyber-Koza beczy, jakby straciła wątek.',
  },
  danek_c1_target_fail: {
    id: 'danek_c1_target_fail',
    speaker: 'system',
    stageNote: 'Efekt Motyla',
    text: 'Gałąź, którą odłączyłeś, nie była tą gałęzią. Prąd przechodzi ci przez łokieć i wraca ze zdziwieniem. Bezpiecznik siedzi dalej.',
    nextNodeId: 'danek_c1_target_1',
  },
  danek_c1_target_brute: {
    id: 'danek_c1_target_brute',
    speaker: 'fagatka',
    stageNote: 'Iskry. Zapach przypalonych włosów. Bezpiecznik w kombinerkach.',
    text: 'AUĆ. Dobra. Ratowanie ludzkości jest przereklamowane, ale mam bezpiecznik.',
  },
  danek_c1_reward_1: {
    id: 'danek_c1_reward_1',
    gestures: [{ gesture: 'open_hands', onText: 'Świat Uratowany' }],
    speaker: 'danek',
    stageNote: 'Otwiera oczy. Monitory wracają do zieleni, kropka na tablicy gaśnie.',
    text: 'Czujesz to? Nie? No właśnie. Nic się nie stało — i to jest cały sukces mojego wydziału. Świat Uratowany. Na razie.',
    nextNodeId: 'danek_c1_reward_2',
    effects: {
      flags: { danekStage: 'c1_rest', danekMapUnlocked: true },
      xp: 25,
      stats: { kredyty: 25 },
      addJournal: {
        id: 'danek_cycle1_done',
        title: 'Minority Control: Świat Uratowany (na razie)',
        body: 'Bezpiecznik z 2020 zniknął z transformatora, Sektor B dalej stoi. Danek dał mi Mapę Anomalii: skrytki na Korytarzu, w Piwnicy i na Ulicy. Następny temat „wykluje się” w kolejnym akcie.',
        act: 1,
      },
      toast: 'Mapa Anomalii: 3 skrytki na Korytarzu, w Piwnicy i na Ulicy · +25 K',
    },
  },
  danek_c1_reward_2: {
    id: 'danek_c1_reward_2',
    gestures: [{ gesture: 'think', onText: 'Sektor B mnie martwi' }],
    speaker: 'danek',
    stageNote: 'Podaje ci wydruk z mapą, na którym zakreślił długopisem kilka miejsc.',
    text: 'Tylko ten Sektor B mnie martwi. Za często tam miga. Ktoś tam albo robi rewolucję, albo grilla na balkonie. Masz, to Mapa Anomalii. Tam, gdzie czasoprzestrzeń się przetarła, ludzie gubią rzeczy. Kredyty, fanty... Bierz, oni i tak myślą, że im się przyśniło.',
  },

  // ---------------------------------------------------------------- Cykl 2 (Akt II+)
  danek_c2_intro_1: {
    id: 'danek_c2_intro_1',
    gestures: [{ gesture: 'greet', onText: 'Dobrze, że jesteś' }],
    speaker: 'danek',
    stageNote: 'Siedzi wyprostowany, oczy podkrążone. Na tablicy przybyło czerwonych nitek.',
    text: 'Fagatka! Dobrze, że jesteś. Tamten temat już nie klepie — tolerancja, rozumiesz. Sektor B się rusza, a ja widzę go jak przez zaparowaną szybę. Potrzebuję jeszcze lepszego tematu.',
    choices: [
      {
        id: 'danek_c2_accept',
        label: '„Co tym razem? Tylko nic, co żyje i gryzie.”',
        nextNodeId: 'danek_c2_recipe',
        effects: {
          flags: { danekStage: 'c2_gather', ...RESET_INGREDIENTS },
          addJournal: {
            id: 'danek_cycle2_recipe',
            title: 'Minority Control: Jeszcze lepszy temat',
            body: 'Receptura (cykl 2): zgniły bajt ze sterty e-odpadów w Piwnicy, kurz z wentylatora projektora hologramu Kondzia, kondensat z obudowy Cyber-Kozy w szopie.',
            act: 2,
          },
          toast: 'Minority Control: cykl 2',
        },
      },
      { id: 'danek_c2_later', label: '„Nie teraz, mam swoje apokalipsy.”' },
    ],
  },
  danek_c2_recipe: {
    id: 'danek_c2_recipe',
    gestures: [{ gesture: 'explain', onText: 'zgniły bajt' }],
    speaker: 'danek',
    stageNote: 'Liczy na palcach, każdy palec owinięty taśmą miedzianą.',
    text: 'Jeden: zgniły bajt. Weź odprysk pękniętej płyty z tej sterty w Piwnicy, tej z zielonym nalotem. Dwa: kurz z wentylatora projektora twojego kumpla z hologramu. Korporacyjne światło, najlepsze. Trzy: kondensat z obudowy kozy w szopie. Gryźć nie gryzie. Kopie.',
  },
  danek_c2_waiting: {
    id: 'danek_c2_waiting',
    speaker: 'danek',
    stageNote: 'Ogląda pusty słoik pod światło.',
    text: 'Zgniły bajt z Piwnicy, kurz z projektora Kondzia — a jak tego hologramu już nie ma, to wydmuchaj kurz z moich kineskopów — i kondensat z kozy. Ani grama mniej, Fagatka. Na dwóch składnikach to ja zobaczę co najwyżej poniedziałek.',
  },
  danek_c2_ing1_got: {
    id: 'danek_c2_ing1_got',
    speaker: 'fagatka',
    stageNote: 'Odłamujesz róg pękniętej płyty. Na ścieżkach rośnie zielony nalot, jakby ktoś zostawił na niej kanapkę w 2024.',
    text: 'Zgniły bajt. Nie wierzę, że to mówię na głos.',
  },
  danek_c2_ing1_got_scrap: {
    id: 'danek_c2_ing1_got_scrap',
    speaker: 'fagatka',
    stageNote: 'Odłamujesz róg pękniętej płyty z zielonym nalotem.',
    text: 'Zgniły bajt dla Danka. Dobra, a teraz, co jeszcze tu leży...',
    nextNodeId: 'kartofel_flager_briefing',
  },
  danek_c2_ing2_kondzio: {
    id: 'danek_c2_ing2_kondzio',
    gestures: [{ gesture: 'frustrated', onText: 'Ej, ej' }],
    speaker: 'kondzio',
    stageNote: 'Hologram migocze, kiedy wsadzasz pędzelek w kratkę wentylatora projektora.',
    text: 'Ej, ej, EJ! Co ty robisz z moim wentylatorem?! To jest sprzęt firmowy, mam na niego leasing!',
    nextNodeId: 'danek_c2_ing2_kondzio_2',
  },
  danek_c2_ing2_kondzio_2: {
    id: 'danek_c2_ing2_kondzio_2',
    speaker: 'fagatka',
    stageNote: 'Zsypujesz szary kłąb kurzu do woreczka.',
    text: 'Serwis. Darmowy. Dla jasnowidza. Nie pytaj, Kondzio, i tak ci się nie zmieści w Excelu.',
  },
  danek_c2_ing2_crt: {
    id: 'danek_c2_ing2_crt',
    speaker: 'danek',
    stageNote: 'Kiwa głową na stos monitorów, nie otwierając oczu.',
    text: 'Kondzia już nie ma, ale jego kurz był tylko korporacyjnym światłem na wentylatorze. Moje kineskopy świecą od 2009. Wydmuchaj kratki z tyłu, wszystko, co spadnie, to twoje.',
    choices: [
      {
        id: 'danek_c2_take_crt_dust',
        label: 'Wydmuchaj kurz z wentylatorów kineskopów do woreczka.',
        nextNodeId: 'danek_c2_ing2_crt_got',
        effects: {
          flags: { danekIng2: true },
          xp: 15,
          addItem: DANEK_ITEMS.projectorDust,
          toast: `Składnik dla Danka: ${DANEK_ITEMS.projectorDust.name}`,
        },
      },
      { id: 'danek_c2_crt_leave', label: 'Później.' },
    ],
  },
  danek_c2_ing2_crt_got: {
    id: 'danek_c2_ing2_crt_got',
    speaker: 'fagatka',
    stageNote: 'Z kratek wysypuje się szary, naelektryzowany kłąb. Jeden z monitorów na chwilę pokazuje twarz Kondzia.',
    text: 'Dobra, tego nie widziałem. Kurz jest. Twarzy Kondzia w kineskopie nie było.',
  },
  danek_miner_tip: {
    id: 'danek_miner_tip',
    speaker: 'system',
    stageNote: 'Skrzynka rozdzielcza · wskazówka Danka',
    text: 'Gruby czarny przewód, o którym mówił Danek, rzeczywiście nie idzie do mieszkań. Wije się po ścianie w prawy dolny róg piwnicy i znika za regałem. Za regałem coś buczy i grzeje jak piekarnik.',
    effects: {
      flags: { minerDiscovered: true },
      xp: 20,
      toast: 'Odkryto nielegalną koparkę krypto w rogu piwnicy!',
    },
  },
  danek_c2_ing3_goat: {
    id: 'danek_c2_ing3_goat',
    speaker: 'system',
    stageNote: 'Cyber-Koza · radiator',
    text: 'Zeskrobujesz z radiatora kozy kilka mętnych kropel do fiolki. Koza obraca łeb, patrzy na ciebie czerwoną diodą i wydaje dźwięk, który brzmi jak „DRM_LOCK: OFFENDED”.',
  },
  danek_c2_brew_1: {
    id: 'danek_c2_brew_1',
    speaker: 'danek',
    stageNote: 'Bajt, kurz i kondensat lądują w słoiku. Grzałka syczy na niebiesko.',
    text: 'O. O tak. To jest temat z charakterem. Jakby ktoś zgrał całą dzielnicę na dyskietkę i zalał ją kompotem. Cisza teraz.',
    nextNodeId: 'danek_c2_brew_2',
    effects: {
      removeItem: ['danek_rotten_byte', 'danek_projector_dust', 'danek_goat_condensate'],
      flags: { danekStage: 'c2_vision', ...RESET_INGREDIENTS },
      visualFx: 'shock_glitch',
      xp: 20,
    },
  },
  danek_c2_brew_2: {
    id: 'danek_c2_brew_2',
    speaker: 'system',
    stageNote: 'Trans',
    text: 'Danek opada na materac. Monitory jeden po drugim robią się czerwone, drukarka igłowa sama z siebie wypluwa kartkę pełną cyfr „404”. Na tablicy pulsuje kropka nad Zaułkiem.',
    nextNodeId: 'danek_c2_vision',
  },
  danek_c2_vision: {
    id: 'danek_c2_vision',
    speaker: 'danek',
    stageNote: 'Szepcze, a jego palce wystukują coś na kolanie jak na klawiaturze.',
    text: 'Paczkomat... Skrytka 404 w Zaułku. Za panelem serwisowym wisi fioletowy kabelek. Za tydzień ktoś go podłączy, paczkomat dostanie aktualizację, aktualizacja otworzy wszystkie skrytki naraz, a w jednej z nich śpi coś, czego nikt nie powinien budzić. Odetnij fiolet. Tylko fiolet.',
    effects: { toast: 'Efekt Motyla: fioletowy kabelek w Paczkomacie (Zaułek)' },
  },
  danek_c2_vision_reminder: {
    id: 'danek_c2_vision_reminder',
    speaker: 'danek',
    stageNote: 'W transie. Drukarka cicho klekocze.',
    text: 'Fiolet... Skrytka 404... Zaułek... nie zielony, zielony jest od ekspresu.',
  },
  danek_c2_target_1: {
    id: 'danek_c2_target_1',
    speaker: 'system',
    stageNote: 'Paczkomat „InPost-2026” · panel serwisowy',
    text: 'Pod odklejoną naklejką „NIE OTWIERAĆ” jest panel serwisowy. Wiązka kabli: czerwony, czarny, zielony i jeden fioletowy, luźno zwisający, z końcówką owiniętą taśmą.',
    choices: [
      {
        id: 'danek_c2_target_script',
        label: '[SKRYPTY] Uśpij panel z apki serwisowej i odepnij fiolet na zimno.',
        skillCheck: {
          id: 'skrypty:danek_c2_wire',
          stat: 'skrypty',
          difficulty: 8,
          kind: 'white',
          successNodeId: 'danek_c2_target_done',
          failureNodeId: 'danek_c2_target_fail',
          successEffects: { flags: { danekStage: 'c2_target' }, xp: 35, toast: 'Fioletowy kabelek zlikwidowany. Wróć do Danka' },
          failureEffects: { toast: 'Paczkomat wyje alarmem. Spróbuj inaczej' },
        },
      },
      {
        id: 'danek_c2_target_brute',
        label: 'Szarpnij fiolet i uciekaj, zanim paczkomat zacznie krzyczeć.',
        sublabel: 'Zawsze działa · -5 HEP',
        nextNodeId: 'danek_c2_target_brute',
        effects: {
          flags: { danekStage: 'c2_target' },
          hepDelta: -5,
          visualFx: 'shock_glitch',
          xp: 15,
          toast: 'Kabelek wyrwany. Wróć do Danka',
        },
      },
      { id: 'danek_c2_target_leave', label: 'Zostaw panel w spokoju.' },
    ],
  },
  danek_c2_target_done: {
    id: 'danek_c2_target_done',
    speaker: 'system',
    stageNote: 'Efekt Motyla',
    text: 'Panel gaśnie posłusznie, fioletowy kabelek wychodzi z gniazda bez oporu. Ekran paczkomatu wyświetla na sekundę „AKTUALIZACJA ANULOWANA”, a potem reklamę kebaba.',
  },
  danek_c2_target_fail: {
    id: 'danek_c2_target_fail',
    speaker: 'system',
    stageNote: 'Efekt Motyla',
    text: 'Apka serwisowa prosi o login z 2026 roku. Wpisujesz „admin”. Paczkomat odpowiada syreną i komunikatem „ZGŁOSZONO KRADZIEŻ”. Po minucie milknie, bo nikt nie przyjechał.',
    nextNodeId: 'danek_c2_target_1',
  },
  danek_c2_target_brute: {
    id: 'danek_c2_target_brute',
    speaker: 'fagatka',
    stageNote: 'Szarpnięcie, iskra, syrena, cisza.',
    text: 'Nikt nie widział. Nikt nigdy nie widzi. Fiolet jest mój.',
  },
  danek_c2_reward_1: {
    id: 'danek_c2_reward_1',
    gestures: [{ gesture: 'open_hands', onText: 'Świat Uratowany' }],
    speaker: 'danek',
    stageNote: 'Budzi się z westchnieniem ulgi. Czerwone nitki na tablicy zwijają się w kłębek.',
    text: 'Skrytki się nie otworzą. To, co w nich śpi, dalej śpi. Kolejny tydzień kupiony, Fagatka. Świat Uratowany. Na razie.',
    nextNodeId: 'danek_c2_reward_2',
    effects: {
      flags: { danekStage: 'c2_rest', danekMapAlley: true },
      xp: 50,
      stats: { kredyty: 35 },
      addJournal: {
        id: 'danek_cycle2_done',
        title: 'Minority Control: Skrytki dalej śpią',
        body: 'Fioletowy kabelek wyleciał z Paczkomatu, aktualizacja się nie odbyła. Danek dopisał do Mapy Anomalii skrytkę w Zaułku. Następny temat w Akcie III.',
        act: 2,
      },
      toast: 'Mapa Anomalii: nowa skrytka w Zaułku · +35 K',
    },
  },
  danek_c2_reward_2: {
    id: 'danek_c2_reward_2',
    gestures: [{ gesture: 'deny', onText: 'to nie grill' }],
    speaker: 'danek',
    stageNote: 'Dorysowuje długopisem kółko na twojej mapie.',
    text: 'Ale Sektor B... Sektor B dalej miga. Teraz już wiem, że to nie grill. Grill tak nie miga. Masz, w Zaułku jest skrytka. Ktoś tam zostawił coś w 2028 i zapomniał, bo czas mu się tam zawinął.',
  },

  // ---------------------------------------------------------------- Cykl 3 (Akt III, przed streamem)
  danek_c3_intro_1: {
    id: 'danek_c3_intro_1',
    gestures: [{ gesture: 'deny', onText: 'ostatni raz' }],
    speaker: 'danek',
    stageNote: 'Hełm z folii miedzianej ma nowe łaty. Danek nie mruga od dłuższej chwili.',
    text: 'To ostatni raz, młody. Czuję, że po twoim streamie Ulica się dla nas zamknie, a ja bez Ulicy nie zbiorę tematu. Jedna, ostatnia receptura. Najmocniejsza.',
    choices: [
      {
        id: 'danek_c3_accept',
        label: '„Ostatni raz. Potem idziesz spać jak człowiek.”',
        nextNodeId: 'danek_c3_recipe',
        effects: {
          flags: { danekStage: 'c3_gather', ...RESET_INGREDIENTS },
          addJournal: {
            id: 'danek_cycle3_recipe',
            title: 'Minority Control: Najlepszy temat na mieście',
            body: 'Receptura (cykl 3, przed streamem): ozon z wyładowań skrzynki sieciowej na Ulicy, filtr z automatu na Ulicy, kondensat z rur nad skrzynką Pauliny w Zaułku.',
            act: 3,
          },
          toast: 'Minority Control: cykl 3 (zrób to przed streamem)',
        },
      },
      { id: 'danek_c3_later', label: '„Najpierw własne sprawy. Wrócę.”' },
    ],
  },
  danek_c3_recipe: {
    id: 'danek_c3_recipe',
    speaker: 'danek',
    stageNote: 'Podaje ci pusty słoik po ogórkach.',
    text: 'Ozon. Skrzynka sieciowa na Ulicy strzela, jak przelatuje dron — złap to do słoika i zakręć, zanim ucieknie. Potem filtr z automatu z nuggetsami na Ulicy, dziesięć lat ulicznych oparów. I kondensat z rur w Zaułku, tych nad skrzynką od hydroponiki. Woda z charakterem.',
  },
  danek_c3_waiting: {
    id: 'danek_c3_waiting',
    speaker: 'danek',
    stageNote: 'Patrzy na zegar, którego nie ma.',
    text: 'Ozon, filtr, kondensat. Ulica i Zaułek. Szybko, Fagatka — jak pójdzie stream, to po temacie.',
  },
  danek_c3_ing1_got: {
    id: 'danek_c3_ing1_got',
    speaker: 'system',
    stageNote: 'Skrzynka sieciowa · wyładowanie',
    text: 'Czekasz z otwartym słoikiem, aż nad głową przeleci dron. Skrzynka strzela niebieską iskrą, a ty zakręcasz wieczko. W środku nic nie widać, ale słoik pachnie burzą.',
  },
  danek_c3_ing2_got: {
    id: 'danek_c3_ing2_got',
    speaker: 'fagatka',
    stageNote: 'Wysuwasz z boku automatu tłusty, czarny filtr powietrza.',
    text: 'Dziesięć lat oparów z frytury i kwaśnego deszczu. Jeśli Danek to wypije, to sam zadzwonię po karetkę. Albo po egzorcystę.',
  },
  danek_c3_ing3_got: {
    id: 'danek_c3_ing3_got',
    speaker: 'system',
    stageNote: 'Rury kondensacyjne · Zaułek',
    text: 'Podstawiasz butelkę pod najbardziej zardzewiałe kolano rury. Krople spadają wolno, z rytmem, jakby coś po drugiej stronie liczyło do stu.',
  },
  danek_c3_brew_1: {
    id: 'danek_c3_brew_1',
    gestures: [{ gesture: 'agree', onText: 'To jest to' }],
    speaker: 'danek',
    stageNote: 'Wieczko słoika z ozonem otwiera z namaszczeniem. Płyn w słoiku z grzałką zaczyna świecić sam z siebie.',
    text: 'To jest to. Najlepszy temat na mieście. Jak nie zobaczę na tym końca świata, to znaczy, że go nie ma. Do zobaczenia po drugiej stronie, młody.',
    nextNodeId: 'danek_c3_brew_2',
    effects: {
      removeItem: ['danek_ozone', 'danek_vending_filter', 'danek_pipe_condensate'],
      flags: { danekStage: 'c3_vision', ...RESET_INGREDIENTS },
      visualFx: 'shock_glitch',
      xp: 20,
    },
  },
  danek_c3_brew_2: {
    id: 'danek_c3_brew_2',
    speaker: 'system',
    stageNote: 'Trans',
    text: 'Wszystkie monitory naraz robią się czerwone i na moment pokazują twarz Danka — tylko starszą. Kropka na tablicy pulsuje nad Korytarzem, tuż obok drzwi do celi 4B.',
    nextNodeId: 'danek_c3_vision',
  },
  danek_c3_vision: {
    id: 'danek_c3_vision',
    speaker: 'danek',
    stageNote: 'Głos ma spokojny, prawie trzeźwy.',
    text: 'Budzik. Sąsiad z 4B ma budzik z 2019, który dzwoni Bajmem. Jutro zadzwoni o 6:30, sąsiad wstanie lewą nogą, kopnie kabel, kabel pójdzie do serwerowni... i dalej już nie widzę, bo dalej jest tylko szum. Budzik musi zniknąć.',
    effects: { toast: 'Efekt Motyla: budzik Sąsiada 4B (Korytarz)' },
  },
  danek_c3_vision_reminder: {
    id: 'danek_c3_vision_reminder',
    speaker: 'danek',
    stageNote: 'W transie nuci coś pod nosem. Brzmi jak Bajm.',
    text: 'Budzik... 4B... „co mi Panie dasz”... budzik.',
  },
  danek_c3_target_1: {
    id: 'danek_c3_target_1',
    speaker: 'sasiad',
    stageNote: 'Sąsiad przytrzymuje drzwi celi 4B butem. Na półce za nim tyka plastikowy budzik w kształcie koguta.',
    text: 'Budzik? Mój budzik z 2019? A po co ci budzik, młody? Ten kogut budzi mnie od sześciu lat i ani razu się nie spóźnił. To jest jedyna rzecz w tym bloku, która działa.',
    choices: [
      {
        id: 'danek_c3_target_talk',
        label: '[GADANE] „Ten budzik ma w firmware’ze backdoora z Chin. Słucha, jak śpisz.”',
        skillCheck: {
          id: 'gadane:danek_c3_clock',
          stat: 'gadane',
          difficulty: 8,
          kind: 'white',
          successNodeId: 'danek_c3_target_done',
          failureNodeId: 'danek_c3_target_fail',
          successEffects: { flags: { danekStage: 'c3_target' }, xp: 40, toast: 'Budzik zlikwidowany. Wróć do Danka' },
          failureEffects: { toast: 'Sąsiad nie łyknął' },
        },
      },
      {
        id: 'danek_c3_target_swap',
        label: '[CWANIACTWO] Gdy patrzy w wizjer, podmień koguta na stary zegarek z kapsuły.',
        sublabel: 'Zawsze działa · mniej XP',
        nextNodeId: 'danek_c3_target_swap',
        effects: { flags: { danekStage: 'c3_target' }, xp: 20, toast: 'Kogut podmieniony. Wróć do Danka' },
      },
      { id: 'danek_c3_target_leave', label: '„Nieważne. Dobranoc.”' },
    ],
  },
  danek_c3_target_done: {
    id: 'danek_c3_target_done',
    speaker: 'sasiad',
    stageNote: 'Zrywa koguta z półki i wciska ci go w ręce, jakby parzył.',
    text: 'Z Chin?! Wiedziałem. WIEDZIAŁEM, że on się na mnie patrzy. Zabierz go. Zakop. Od jutra wstaję na wizjer.',
  },
  danek_c3_target_fail: {
    id: 'danek_c3_target_fail',
    gestures: [{ gesture: 'deny', onText: 'Backdoor' }],
    speaker: 'sasiad',
    stageNote: 'Mruży oczy za czerwonym wizjerem.',
    text: 'Backdoor to ty masz w głowie, młody. Kogut zostaje.',
    nextNodeId: 'danek_c3_target_1',
  },
  danek_c3_target_swap: {
    id: 'danek_c3_target_swap',
    speaker: 'fagatka',
    stageNote: 'Kogut ląduje w kieszeni kurtki. Na półce tyka twój stary zegarek z wyświetlaczem LCD.',
    text: 'Zamiana uczciwa. Mój też dzwoni. Tylko w innej tonacji.',
  },
  danek_c3_target_fled: {
    id: 'danek_c3_target_fled',
    speaker: 'system',
    stageNote: 'Drzwi celi 4B · zamknięte',
    text: 'Sąsiada nie ma, ale zza drzwi 4B dobiega tykanie, a co jakiś czas krótki, testowy fragment Bajmu. Budzik stoi za drzwiami, podpięty do smart-gniazdka z diodą widoczną przez szparę.',
    choices: [
      {
        id: 'danek_c3_fled_script',
        label: '[SKRYPTY] Znajdź smart-gniazdko w sieci bloku i odetnij mu prąd na zawsze.',
        skillCheck: {
          id: 'skrypty:danek_c3_socket',
          stat: 'skrypty',
          difficulty: 8,
          kind: 'white',
          successNodeId: 'danek_c3_target_fled_done',
          failureNodeId: 'danek_c3_target_fled_fail',
          successEffects: { flags: { danekStage: 'c3_target' }, xp: 40, toast: 'Budzik zamilkł na zawsze. Wróć do Danka' },
          failureEffects: { toast: 'Gniazdko ma hasło „kogut2019”. Albo nie.' },
        },
      },
      {
        id: 'danek_c3_fled_brute',
        label: 'Wsadź śrubokręt w szparę i wyrwij kabel z gniazdka.',
        sublabel: 'Zawsze działa · -5 HEP',
        nextNodeId: 'danek_c3_target_fled_done',
        effects: {
          flags: { danekStage: 'c3_target' },
          hepDelta: -5,
          visualFx: 'shock_glitch',
          xp: 20,
          toast: 'Budzik zamilkł. Wróć do Danka',
        },
      },
      { id: 'danek_c3_fled_leave', label: 'Odejdź od drzwi.' },
    ],
  },
  danek_c3_target_fled_done: {
    id: 'danek_c3_target_fled_done',
    speaker: 'system',
    stageNote: 'Efekt Motyla',
    text: 'Dioda gaśnie, Bajm urywa się w pół słowa. Za drzwiami 4B robi się cicho jak w serwerowni po awarii.',
  },
  danek_c3_target_fled_fail: {
    id: 'danek_c3_target_fled_fail',
    speaker: 'system',
    stageNote: 'Efekt Motyla',
    text: 'Gniazdko odrzuca połączenie i na złość odtwarza cały refren. Gdzieś piętro wyżej ktoś wali w kaloryfer.',
    nextNodeId: 'danek_c3_target_fled',
  },
  danek_c3_reward_1: {
    id: 'danek_c3_reward_1',
    gestures: [{ gesture: 'question', onText: 'co to znaczy' }],
    speaker: 'danek',
    stageNote: 'Zdejmuje hełm z folii miedzianej. Pierwszy raz widzisz jego czoło: czerwone ślady po elektrodach.',
    text: 'Cisza. Nigdzie nic nie miga. Nawet Sektor B. Wiesz, co to znaczy? Że przez najbliższy tydzień świat da sobie radę beze mnie. Świat Uratowany. Na razie — ale tym razem to „na razie” jest długie.',
    nextNodeId: 'danek_c3_reward_2',
    effects: {
      flags: { danekStage: 'complete', danekMapFinal: true },
      xp: 60,
      stats: { kredyty: 45 },
      addJournal: {
        id: 'danek_cycle3_done',
        title: 'Minority Control: Najlepszy Temat na Mieście',
        body: 'Budzik z 4B zniknął, mapy Danka zgasły, a on sam pierwszy raz od lat poszedł spać. Ostatnia skrytka z Mapy Anomalii jest w szufladzie w jego dziupli.',
        act: 3,
      },
      toast: 'Minority Control ukończone · ostatnia skrytka w szufladzie Danka · +45 K',
    },
  },
  danek_c3_reward_2: {
    id: 'danek_c3_reward_2',
    gestures: [{ gesture: 'point', onText: 'A w szufladzie' }],
    speaker: 'danek',
    stageNote: 'Kładzie się na materacu i mówi już z zamkniętymi oczami.',
    text: 'Ostatnia przepowiednia, gratis. Jak zejdziesz tam, gdzie szumi najgłośniej, nie słuchaj tego, co krzyczy. Słuchaj tego, co milczy. A w szufladzie pod monitorami masz swoją działkę. Nie, nie tę. Tę drugą.',
  },
  danek_complete_idle: {
    id: 'danek_complete_idle',
    speaker: 'system',
    stageNote: DEN_NOTE,
    text: 'Danek śpi. Normalnie, na trzeźwo, z hełmem na piersi. Monitory pokazują spokojny szum, kropka na tablicy nie pulsuje. Świat — o dziwo — dalej istnieje.',
  },

  // ---------------------------------------------------------------- Dziupla: oględziny
  den_board_inspect: {
    id: 'den_board_inspect',
    speaker: 'system',
    stageNote: 'Tablica Apokalipsy',
    text: 'Mapa dzielnicy przypięta do płyty pilśniowej, przeszyta czerwonymi kablami ze skrętki. Każdy kabel łączy pinezkę z wydrukiem: „SEKTOR B — ???”, „AUTOMAT — SOS”, „KOZA — !!!”. W rogu długopisem: „jak to czytasz, to znaczy, że żyjemy”.',
  },
  den_crt_inspect: {
    id: 'den_crt_inspect',
    speaker: 'system',
    stageNote: 'Stos monitorów CRT',
    text: 'Sześć monitorów kineskopowych na stalowym regale, każdy pokazuje inny szum. Danek twierdzi, że to kamery z przyszłości. Z tyłu wszystkie są podpięte do jednej listwy z 2009 roku.',
  },
  den_jar_inspect: {
    id: 'den_jar_inspect',
    speaker: 'system',
    stageNote: 'Słoik z grzałką USB',
    text: 'Słoik po ogórkach z miedzianą spiralą, kablem USB i strzykawką przyklejoną taśmą do boku. Na wieczku flamastrem: „TEMAT — NIE PIĆ (chyba że Danek)”.',
  },

  // ---------------------------------------------------------------- Mapa Anomalii: skrytki
  danek_cache_1: {
    id: 'danek_cache_1',
    speaker: 'system',
    stageNote: 'Skrytka z Mapy Anomalii · Korytarz',
    text: 'Za luźną kratką wentylacji leży zawinięty w folię aluminiową rulon kredytów i karteczka: „Jeśli to znajdziesz, to znaczy, że Danek miał rację. Nie mów mu. — W.”',
    effects: {
      flags: { danekCache1: true },
      stats: { kredyty: 20 },
      xp: 10,
      addJournal: {
        id: 'danek_cache_lore_1',
        title: 'Sekret Poziomu -2: Karteczka od „W.”',
        body: 'W skrytce na Korytarzu ktoś podpisany „W.” zostawił kredyty i wiadomość o Danku. Ktoś przede mną już szedł tropem jego map.',
        act: 1,
      },
      toast: 'Skrytka z Mapy Anomalii: +20 K',
    },
  },
  danek_cache_2: {
    id: 'danek_cache_2',
    speaker: 'system',
    stageNote: 'Skrytka z Mapy Anomalii · Piwnica',
    text: 'W szczelinie za rurą ciepłowniczą tkwi metalowa puszka po herbacie. W środku kredyty i wyblakła przepustka do serwerowni z datą 2027 i nazwiskiem zamazanym markerem.',
    effects: {
      flags: { danekCache2: true },
      stats: { kredyty: 25 },
      xp: 10,
      addJournal: {
        id: 'danek_cache_lore_2',
        title: 'Sekret Poziomu -2: Przepustka z 2027',
        body: 'Ktoś schował w Piwnicy przepustkę do serwerowni sprzed czterech lat. Nazwisko zamazane, ale zdjęcie przypomina młodszego Flagera.',
        act: 1,
      },
      toast: 'Skrytka z Mapy Anomalii: +25 K',
    },
  },
  danek_cache_3: {
    id: 'danek_cache_3',
    speaker: 'system',
    stageNote: 'Skrytka z Mapy Anomalii · Ulica',
    text: 'Pod luźną płytą chodnika, dokładnie tam, gdzie Danek narysował oko, leży wodoodporny woreczek z kredytami i paragonem z automatu: „SOS DO NUGGETSÓW — BRAK”. Data: jutro.',
    effects: {
      flags: { danekCache3: true },
      stats: { kredyty: 20 },
      xp: 10,
      addJournal: {
        id: 'danek_cache_lore_3',
        title: 'Sekret Ulicy: Paragon z jutra',
        body: 'Paragon z automatu z jutrzejszą datą. Albo zegar w drukarce paragonów się sypie, albo Danek naprawdę coś widzi.',
        act: 1,
      },
      toast: 'Skrytka z Mapy Anomalii: +20 K',
    },
  },
  danek_cache_4: {
    id: 'danek_cache_4',
    speaker: 'system',
    stageNote: 'Skrytka z Mapy Anomalii · Zaułek',
    text: 'Za obluzowaną cegłą w ścianie Zaułka leży stary pendrive w kształcie kaczki i kredyty spięte gumką recepturką. Na pendrivie jeden plik: „SEKTOR_B_NIE_OTWIERAC.txt”, pusty.',
    effects: {
      flags: { danekCache4: true },
      stats: { kredyty: 30 },
      xp: 10,
      addJournal: {
        id: 'danek_cache_lore_4',
        title: 'Sekret Zaułka: Pusty plik o Sektorze B',
        body: 'Pendrive-kaczka z pustym plikiem o Sektorze B. Pusty, ale data modyfikacji zmienia się za każdym razem, kiedy na niego patrzę.',
        act: 2,
      },
      toast: 'Skrytka z Mapy Anomalii: +30 K',
    },
  },
  danek_cache_5: {
    id: 'danek_cache_5',
    speaker: 'system',
    stageNote: 'Skrytka z Mapy Anomalii · szuflada Danka',
    text: 'W szufladzie pod monitorami, pod fiolkami „tematu, co już nie klepie”, leży koperta z twoim imieniem i kredytami. W środku kartka: „Dzięki, młody. Widziałem, że przyjdziesz. — D.”',
    effects: {
      flags: { danekCache5: true },
      stats: { kredyty: 30 },
      xp: 10,
      addJournal: {
        id: 'danek_cache_lore_5',
        title: 'Sekret Dziupli: Koperta od Danka',
        body: 'Danek zostawił mi kopertę, zanim w ogóle go poznałem. Albo naprawdę widzi przyszłość, albo pisze takie koperty do wszystkich.',
        act: 3,
      },
      toast: 'Skrytka z Mapy Anomalii: +30 K',
    },
  },
};

/** Interactable id -> dialogue for Mapa Anomalii caches. */
export const DANEK_CACHE_DIALOGUES: Record<string, string> = {
  corridor_anomaly_cache: 'danek_cache_1',
  basement_anomaly_cache: 'danek_cache_2',
  street_anomaly_cache: 'danek_cache_3',
  alley_anomaly_cache: 'danek_cache_4',
  den_anomaly_cache: 'danek_cache_5',
};

// ---------------------------------------------------------------------------------------------
// Wpięcia w istniejące rozmowy
// ---------------------------------------------------------------------------------------------

interface Injection {
  nodes: string[];
  choice: DialogueChoice;
}

const stepChoice = (
  id: string,
  stage: DanekStage,
  label: string,
  nextNodeId: string,
  extra: Partial<DialogueChoice> = {}
): DialogueChoice => ({
  id,
  label: `[Minority Control] ${label}`,
  showIfFlag: 'danekStage',
  showIfFlagValue: stage,
  nextNodeId,
  ...extra,
});

const ingredient = (
  id: string,
  stage: DanekStage,
  flag: IngredientFlag,
  label: string,
  nextNodeId: string,
  questItem: QuestItem
): DialogueChoice =>
  stepChoice(id, stage, label, nextNodeId, {
    hideIfFlag: flag,
    effects: { flags: { [flag]: true } as Partial<StoryFlags>, xp: 15, addItem: questItem, toast: `Składnik dla Danka: ${questItem.name}` },
  });

const RYSIEK_NODES = [
  'street_rysiek_intro',
  'street_rysiek_before_act2',
  'street_rysiek_done',
  'street_rysiek_miner_discount',
  'street_rysiek_tech_discount',
  'street_rysiek_bluff_discount',
];
const NEIGHBOR_NODES = [
  'act1_neighbor',
  'act1_neighbor_after_awake',
  'act1_neighbor_after_reprog',
  'redpixel_hub',
  'redpixel_after_done',
];

export const DANEK_INJECTIONS: readonly Injection[] = [
  // Cykl 1
  {
    nodes: ['act1_miner', 'act1_miner_after_cut', 'act1_miner_after_hijacked'],
    choice: ingredient('danek_c1_take_coolant', 'c1_gather', 'danekIng1', 'Odessij strzykawką koncentrat z obiegu chłodzenia koparki.', 'danek_c1_ing1_got', DANEK_ITEMS.coolant),
  },
  {
    nodes: RYSIEK_NODES,
    choice: ingredient('danek_c1_ask_rysiek', 'c1_gather', 'danekIng2', '„Rysiek, masz pył z kondensatorów z 2018? Pytam dla kolegi.”', 'danek_c1_ing2_rysiek', DANEK_ITEMS.capDust),
  },
  {
    nodes: ['street_ewaste_inspect'],
    choice: stepChoice('danek_c1_ewaste_solder', 'c1_gather', '[LUTOWNICA] Wylutuj kondensatory z płyty z 2018 i zetrzyj je na pył.', 'danek_c1_ing2_ewaste_win', {
      hideIfFlag: 'danekIng2',
      nextNodeId: undefined,
      skillCheck: {
        id: 'lutownica:danek_c1_caps',
        stat: 'lutownica',
        difficulty: 8,
        kind: 'white',
        successNodeId: 'danek_c1_ing2_ewaste_win',
        failureNodeId: 'danek_c1_ing2_ewaste_brute',
        successEffects: { flags: { danekIng2: true }, xp: 25, addItem: DANEK_ITEMS.capDust, toast: `Składnik dla Danka: ${DANEK_ITEMS.capDust.name}` },
        failureEffects: { flags: { danekIng2: true }, hepDelta: -5, addItem: DANEK_ITEMS.capDust, toast: 'Pył zdobyty, ale kopnęło · -5 HEP' },
      },
    }),
  },
  {
    nodes: ['act1_vending', 'act1_vending_after_free', 'act1_vending_after_smashed'],
    choice: ingredient('danek_c1_take_lichen', 'c1_gather', 'danekIng3', 'Sięgnij za automat po zmutowany porost z ciepłego zasilacza.', 'danek_c1_ing3_lichen', DANEK_ITEMS.catalyst),
  },
  {
    nodes: ['shed_transformer_inspect'],
    choice: stepChoice('danek_c1_open_fuse_box', 'c1_vision', 'Otwórz puszkę i znajdź bezpiecznik z 2020.', 'danek_c1_target_1'),
  },
  // Cykl 2
  {
    nodes: ['kartofel_scrap_done'],
    choice: ingredient('danek_c2_take_byte', 'c2_gather', 'danekIng1', 'Odłam róg pękniętej płyty z zielonym nalotem (zgniły bajt).', 'danek_c2_ing1_got', DANEK_ITEMS.rottenByte),
  },
  {
    nodes: ['kartofel_scrap_inspect'],
    choice: ingredient('danek_c2_take_byte_first', 'c2_gather', 'danekIng1', 'Odłam róg pękniętej płyty z zielonym nalotem (zgniły bajt).', 'danek_c2_ing1_got_scrap', DANEK_ITEMS.rottenByte),
  },
  {
    nodes: ['act2_kondzio_logs', 'act2_after_logs', 'act2_kondzio_choice'],
    choice: ingredient('danek_c2_take_dust', 'c2_gather', 'danekIng2', 'Wymieć pędzelkiem kurz z wentylatora projektora hologramu.', 'danek_c2_ing2_kondzio', DANEK_ITEMS.projectorDust),
  },
  {
    nodes: ['shed_goat_intro', 'shed_goat_done'],
    choice: ingredient('danek_c2_take_condensate', 'c2_gather', 'danekIng3', 'Zeskrob do fiolki kondensat z radiatora Cyber-Kozy.', 'danek_c2_ing3_goat', DANEK_ITEMS.goatCondensate),
  },
  {
    nodes: ['street_inpost_inspect', 'street_inpost_done', 'street_inpost_before_act2'],
    choice: stepChoice('danek_c2_open_panel', 'c2_vision', 'Odklej naklejkę „NIE OTWIERAĆ” i zajrzyj do panelu serwisowego.', 'danek_c2_target_1'),
  },
  // Cykl 3
  {
    nodes: ['street_junction_inspect'],
    choice: ingredient('danek_c3_take_ozone', 'c3_gather', 'danekIng1', 'Złap ozon z wyładowania do słoika po ogórkach.', 'danek_c3_ing1_got', DANEK_ITEMS.ozone),
  },
  {
    nodes: ['street_vending_inspect'],
    choice: ingredient('danek_c3_take_filter', 'c3_gather', 'danekIng2', 'Wysuń z boku automatu tłusty filtr powietrza.', 'danek_c3_ing2_got', DANEK_ITEMS.vendingFilter),
  },
  {
    nodes: ['paulina_crate_inspect', 'paulina_crate_empty'],
    choice: ingredient('danek_c3_take_condensate', 'c3_gather', 'danekIng3', 'Podstaw butelkę pod kapiącą rurę kondensacyjną.', 'danek_c3_ing3_got', DANEK_ITEMS.pipeCondensate),
  },
  {
    nodes: NEIGHBOR_NODES,
    choice: stepChoice('danek_c3_ask_clock', 'c3_vision', '„Sąsiedzie, ten budzik z kogutem... możemy pogadać?”', 'danek_c3_target_1'),
  },
  {
    nodes: ['act1_neighbor_after_fled'],
    choice: stepChoice('danek_c3_fled_clock', 'c3_vision', 'Nasłuchuj pod drzwiami 4B. Coś tam tyka.', 'danek_c3_target_fled'),
  },
];

/**
 * Adds the quest choices to existing dialogue nodes. A node without choices gets a matching
 * "carry on" choice (same visibility) so the injected step never hides its normal ending.
 */
export function injectDanekChoices(dialogues: Record<string, DialogueNode>): void {
  for (const { nodes, choice } of DANEK_INJECTIONS) {
    for (const nodeId of nodes) {
      const node = dialogues[nodeId];
      if (!node) throw new Error(`[danekQuest] Brak węzła ${nodeId}`);
      const choices = [...(node.choices ?? [])];
      if (choices.some((c) => c.id === choice.id)) continue;
      if (choices.length === 0) {
        choices.push({ ...choice }, {
          id: `${choice.id}__${nodeId}__continue`,
          label: node.nextNodeId ? 'Dalej.' : 'Zostaw to.',
          showIfFlag: choice.showIfFlag,
          showIfFlagValue: choice.showIfFlagValue,
          hideIfFlag: choice.hideIfFlag,
          nextNodeId: node.nextNodeId,
        });
      } else {
        // Before the usual trailing "leave" choice.
        choices.splice(Math.max(0, choices.length - 1), 0, { ...choice });
      }
      dialogues[nodeId] = { ...node, choices };
    }
  }
}
