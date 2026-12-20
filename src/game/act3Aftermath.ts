import type { DialogueChoice, DialogueNode } from './types';

/**
 * Akt III — po transmisji (kapsuła). Kamery gasną, ale Fagatka nie zjeżdża od razu do Serwerowni:
 * rozlicza się z Kondziem na prywatnym kanale (obowiązkowe), może obejrzeć powtórkę streamu
 * (pierwszy ślad Witka) i przeczytać reakcje bloku na terminalu, a na koniec przez drzwi kapsuły
 * schodzi z Flagerem na Poziom -2 (Akt IV). Routing interakcji: `resolveAct3AftermathInteraction`.
 */

// The negotiation choices come back after each answer (one red attempt, one white attempt).
const kondzioDealChoices = (prefix: string): DialogueChoice[] => [
  {
    id: `${prefix}_gadane`,
    label: '„Osiemdziesiąt? Kondzio, to ja wyciągnąłem piętnaście milionów ludzi z kapsuł. Pół na pół i premia za dzisiaj.”',
    sublabel: 'Czerwony test GADANE ST 12 · +300 K premii od Kondzia',
    assertive: true,
    hideIfFlag: 'kondzioDealWon',
    skillCheck: {
      id: 'gadane:kondzio_second_stream',
      stat: 'gadane',
      difficulty: 12,
      kind: 'red',
      title: 'Renegocjacja drugiej transmisji',
      modifiers: [
        { flag: 'streamResult', equals: 'triumph', bonus: 1, label: 'Triumf na antenie' },
        { flag: 'negotiated7030', bonus: 1, label: 'Wywalczone 70/30 w Akcie II' },
        { flag: 'kondzioExposed', bonus: 2, label: 'Masz haka na Kondzia' },
      ],
      successNodeId: 'act3_after_deal_win',
      failureNodeId: 'act3_after_deal_fail',
      successEffects: {
        stats: { kredyty: 300 },
        flags: { kondzioDealWon: true },
        xp: 50,
        toast: '+300 K premii za transmisję · Druga transmisja pół na pół',
      },
      failureEffects: { xp: 15 },
    },
  },
  {
    id: `${prefix}_bandwidth`,
    label: '„Zanim cokolwiek podpiszę — skąd twój hologram ma tyle przepustowości na naszym zardzewiałym łączu?”',
    sublabel: 'Biały test CWANIACTWO ST 11 · Sprawdź, kto jeszcze siedzi na waszym kanale',
    hideIfFlag: 'bandwidthLeakSpotted',
    skillCheck: {
      id: 'cwaniactwo:kondzio_bandwidth',
      stat: 'cwaniactwo',
      difficulty: 11,
      kind: 'white',
      title: 'Kto jeszcze słucha prywatnego kanału',
      modifiers: [
        { flag: 'kondzioSniffed', bonus: 2, label: 'Sniffer z Aktu II' },
        { flag: 'minerState', equals: 'hijacked', bonus: 1, label: 'Przejęta koparka zna to łącze' },
      ],
      successNodeId: 'act3_after_bandwidth_win',
      failureNodeId: 'act3_after_bandwidth_fail',
      successEffects: {
        flags: { bandwidthLeakSpotted: true },
        xp: 40,
        toast: 'Ktoś trzeci siedzi na kanale — i nie w Sektorze Alfa, tylko pod wami',
      },
      failureEffects: { xp: 10 },
    },
  },
  {
    id: `${prefix}_end`,
    label: '„Pogadamy po wszystkim. Najpierw muszę zejść na -2.”',
    sublabel: 'Zakończ rozliczenie',
    nextNodeId: 'act3_after_kondzio_end',
  },
];

const VOD_TRACE_CHECK: DialogueChoice['skillCheck'] = {
  id: 'skrypty:vod_rust_frame',
  stat: 'skrypty',
  difficulty: 11,
  kind: 'white',
  title: 'Rdzawa klatka 47:12',
  modifiers: [
    { flag: 'droneInspected', bonus: 1, label: 'Czarna skrzynka drona z Aktu I' },
    { flag: 'rustTraceFound', bonus: 1, label: 'Rdzawy ślad z routera' },
  ],
  successNodeId: 'act3_vod_trace_win',
  failureNodeId: 'act3_vod_trace_fail',
  successEffects: {
    flags: { witekSignalTraced: true, witekPinged: true },
    xp: 50,
    toast: 'Rdzawa klatka odczytana · Sygnatura zapisana (bonus do dekodowania routingu w Akcie IV)',
  },
  failureEffects: { flags: { witekPinged: true }, xp: 15 },
};

// Flager on the line before the descent; every answer comes back here.
const descentChoices = (prefix: string): DialogueChoice[] => [
  {
    id: `${prefix}_room`,
    label: '„Co właściwie jest na tym -2? Mówiłeś tylko „nasza nowa Serwerownia”.”',
    nextNodeId: 'act3_descent_room',
  },
  {
    id: `${prefix}_why`,
    label: '„Czemu ja, Flager? Mogłeś wziąć kogokolwiek z kolejki do Pionizacji.”',
    nextNodeId: 'act3_descent_why',
  },
  {
    id: `${prefix}_witek`,
    label: '„W powtórce streamu siedzi rdzawa klatka. Podpisana „W1TEK_2025”.”',
    showIfFlag: 'witekSignalTraced',
    nextNodeId: 'act3_descent_witek',
  },
  {
    id: `${prefix}_leak`,
    label: '„Kondzio mówi, że ktoś pod nami podsłuchuje cały kanał. Z twojej farmy.”',
    showIfFlag: 'bandwidthLeakSpotted',
    nextNodeId: 'act3_descent_leak',
  },
  {
    id: `${prefix}_leash`,
    label: '„Przestań mnie prowadzić za rączkę. Zejdę, kiedy sam uznam, że jestem gotowy.”',
    sublabel: 'Biały test ANTY-JULEK ST 11 · +1 AUTONOMIA',
    assertive: true,
    hideIfFlag: 'descentLeashCheckDone',
    skillCheck: {
      id: 'antyJulek:descent_leash',
      stat: 'antyJulek',
      difficulty: 11,
      kind: 'white',
      title: 'Bez smyczy przed zejściem na -2',
      modifiers: [{ flag: 'witek2025Defied', bonus: 1, label: 'Odbiłeś docinkę o 2025 roku' }],
      successNodeId: 'act3_descent_leash_win',
      failureNodeId: 'act3_descent_leash_fail',
      successEffects: {
        stats: { autonomia: 1 },
        flags: { descentLeashCheckDone: true },
        xp: 40,
        toast: '+1 AUTONOMIA · Flager odpuszcza smycz',
      },
      failureEffects: { flags: { descentLeashCheckDone: true }, xp: 10 },
    },
  },
  {
    id: `${prefix}_wait`,
    label: '„Daj mi jeszcze chwilę w kapsule.”',
    sublabel: 'Wróć do kapsuły',
  },
  {
    id: `${prefix}_go`,
    label: '„Schodzę.”',
    sublabel: 'Zejdź do Serwerowni Poziomu -2 (Akt IV) — bez powrotu do kapsuły',
    nextNodeId: 'act3_descent_go',
  },
];

const back = { nextNodeId: 'act3_feed_hub' } as const;

export const ACT3_AFTERMATH_DIALOGUES: Record<string, DialogueNode> = {
  // ---------------------------------------------------------------------------
  // Koniec transmisji: kamery gasną, ale Fagatka zostaje w kapsule
  // ---------------------------------------------------------------------------
  act3_stream_outro_3: {
    id: 'act3_stream_outro_3',
    speaker: 'flager',
    stageNote: 'Kamery gasną, ale zielony oscyloskop na łączu prywatnym wciąż pulsuje',
    text: 'Macie pięć minut, żeby ogarnąć swoje życie. Wstawajcie, brudasy. — Kamery off. A ty, Fagatka, nie rozłączaj się. Kondzio chce się rozliczyć, a ja muszę przepiąć zasilanie w Serwerowni na -2. Daj mi kwadrans, potem schodzimy.',
    toneVariants: [
      {
        tiers: ['trusted', 'warm'],
        stageNote: 'Kamery gasną; w prywatnym kanale głos Flagera brzmi spokojniej, niemal po partnersku',
        text: 'Roznieśliśmy tę antenę, Fagatka — szacun. Kamery off. Nie rozłączaj się jeszcze: Kondzio chce się rozliczyć, a ja przepinam zasilanie w Serwerowni na -2. Daj mi kwadrans, potem schodzimy razem.',
      },
    ],
    effects: {
      flags: { streamDone: true },
      addJournal: {
        id: 'entry_act3_after',
        title: 'Akt III: Po transmisji',
        body: 'Kamery zgasły. Kondzio czeka na prywatnym kanale z rozliczeniem, a Flager przepina zasilanie Serwerowni na Poziomie -2. Zanim zejdziesz: powtórka streamu na Kamerze i wiadomości na Terminalu. Drzwi kapsuły to zejście z Flagerem.',
        act: 3,
      },
      toast: 'Transmisja zakończona · Kondzio czeka na prywatnym kanale',
    },
    nextNodeId: 'act3_after_kondzio_1',
  },

  // ---------------------------------------------------------------------------
  // Rozliczenie z Kondziem (obowiązkowe)
  // ---------------------------------------------------------------------------
  act3_after_kondzio_1: {
    id: 'act3_after_kondzio_1',
    speaker: 'kondzio',
    stageNote: 'Studio Kondzia gaśnie, ale fioletowy hologram zostaje w kapsule — tylko już bez uśmiechu do kamery',
    text: 'Wyłączyli nas z anteny, ale ja jeszcze nie skończyłem. Kanał prywatny, bez widzów. Porozmawiajmy jak ludzie, którzy właśnie przewrócili ramówkę całego sektora.',
    choices: [
      {
        id: 'a3_after_result_triumph',
        label: '„No i jak wyszło?”',
        showIfFlag: 'streamResult',
        showIfFlagValue: 'triumph',
        nextNodeId: 'act3_after_kondzio_triumph',
      },
      {
        id: 'a3_after_result_mixed',
        label: '„No i jak wyszło?”',
        showIfFlag: 'streamResult',
        showIfFlagValue: 'mixed',
        nextNodeId: 'act3_after_kondzio_mixed',
      },
      {
        id: 'a3_after_result_none',
        label: '„No i jak wyszło?”',
        showIfFlag: 'streamResult',
        showIfFlagValue: 'none',
        nextNodeId: 'act3_after_kondzio_mixed',
      },
      {
        id: 'a3_after_result_flop',
        label: '„No i jak wyszło?”',
        showIfFlag: 'streamResult',
        showIfFlagValue: 'flop',
        nextNodeId: 'act3_after_kondzio_flop',
      },
    ],
  },
  act3_after_kondzio_triumph: {
    id: 'act3_after_kondzio_triumph',
    speaker: 'kondzio',
    stageNote: 'Za hologramem przewijają się wykresy, które pną się pionowo w górę jak kolejka górska',
    text: 'Trzy miliony udostępnień, zarząd Sektora Alfa dzwoni do mnie od dwudziestu minut. Ludzie wyłączają kapsuły i wychodzą na klatki schodowe, Fagatka. Na klatki! Algorytm nie wie, co z tym zrobić — oznaczył nas jako „anomalię behawioralną”.',
    gestures: [{ gesture: 'clap', onText: 'Na klatki' }],
    nextNodeId: 'act3_after_kondzio_2',
  },
  act3_after_kondzio_mixed: {
    id: 'act3_after_kondzio_mixed',
    speaker: 'kondzio',
    stageNote: 'Hologram przewija słupki: połowa zielona, połowa czerwona',
    text: 'Połowa czatu wstała, połowa napisała, że jesteśmy sektą z piwnicy. Statystycznie to i tak najlepszy wynik od czasu, gdy pokazałem medytację z kotem. Zarząd jest... zaintrygowany.',
    nextNodeId: 'act3_after_kondzio_2',
  },
  act3_after_kondzio_flop: {
    id: 'act3_after_kondzio_flop',
    speaker: 'kondzio',
    stageNote: 'Hologram poprawia marynarkę, jakby chciał przykryć nią słupki oglądalności',
    text: 'Nie będę słodził. Dzwoniący wyszli z anteny bardziej zjulkowani, niż weszli, a reklamodawcy pytają, czy to był skecz. Ale wiesz, co jest dziwne? Nikt nie przełączył kanału. Piętnaście milionów ludzi patrzyło do samego końca.',
    nextNodeId: 'act3_after_kondzio_2',
  },
  act3_after_kondzio_2: {
    id: 'act3_after_kondzio_2',
    speaker: 'fagatka',
    stageNote: 'Odpala prawdziwego szluga od żarzącego się jeszcze peta',
    text: 'Liczby liczbami. Mów, ile jest na koncie i czego jeszcze chcesz, bo widzę po hologramie, że coś kombinujesz.',
    nextNodeId: 'act3_after_kondzio_deal',
  },
  act3_after_kondzio_deal: {
    id: 'act3_after_kondzio_deal',
    speaker: 'kondzio',
    stageNote: 'Splata palce i pochyla się do przodu, jakby siedział za biurkiem prezesa',
    text: 'Jutro o 20:00 druga transmisja. Ekskluzywnie dla Sektora Alfa — zamknięty kanał, czyści widzowie, sponsor z branży suplementów. Podział osiemdziesiąt do dwudziestu. Dla mnie, oczywiście — to ja ryzykuję licencję.',
    toneVariants: [
      {
        tiers: ['hostile'],
        stageNote: 'Hologram mruga chłodnym fioletem, bez krzty udawanej serdeczności',
        text: 'Nie lubimy się, wiem. Ale liczby lubią nas obu. Jutro o 20:00 druga transmisja dla Sektora Alfa, zamknięty kanał. Osiemdziesiąt do dwudziestu dla mnie — i nie zaczynaj, to hojna oferta jak na kogoś, kto mnie publicznie prześwietlał.',
      },
      {
        tiers: ['warm', 'trusted'],
        stageNote: 'Uśmiecha się szczerze, pierwszy raz bez studyjnego filtra',
        text: 'Jutro o 20:00 druga transmisja, ekskluzywnie dla Sektora Alfa. Zamknięty kanał, sponsor z suplementów. Wiem, że osiemdziesiąt do dwudziestu dla mnie brzmi jak rozbój, ale tak się zaczyna w tej branży. Zaufaj mi.',
      },
    ],
    passiveChecks: [
      {
        id: 'passive_kondzio_bandwidth_cwaniactwo',
        stat: 'cwaniactwo',
        difficulty: 9,
        text: 'Hologram ma przepustowość jak studio telewizyjne, a łącze z Sektora Alfa do Poziomu -2 to jeden zardzewiały światłowód. Coś tu nie gra z tym kanałem.',
        xpReward: 10,
      },
    ],
    choices: kondzioDealChoices('a3_after_deal'),
  },
  act3_after_deal_win: {
    id: 'act3_after_deal_win',
    speaker: 'kondzio',
    stageNote: 'Długa pauza. Hologram zacina się na pół sekundy, jakby ktoś po drugiej stronie liczył na palcach',
    text: 'Pół na pół... i trzysta za dzisiaj. Przelew poszedł. Wiesz, że zarząd mnie za to zje? Nieważne. Lubię przegrywać z kimś, kto umie się targować.',
    nextNodeId: 'act3_after_deal_more',
  },
  act3_after_deal_fail: {
    id: 'act3_after_deal_fail',
    speaker: 'kondzio',
    stageNote: 'Uśmiecha się cierpliwie, jak do dziecka, które próbuje negocjować kieszonkowe',
    text: 'Ładna przemowa. Na antenie by przeszła. Tu jest kanał prywatny, Fagatka — a tu liczę ja. Osiemdziesiąt do dwudziestu albo nic. Przemyśl to na spokojnie w swojej piwnicy.',
    nextNodeId: 'act3_after_deal_more',
  },
  act3_after_bandwidth_win: {
    id: 'act3_after_bandwidth_win',
    speaker: 'fagatka',
    stageNote: 'Przełącza wizjer na podgląd ruchu sieciowego i patrzy, jak pakiety Kondzia przeciskają się przez stary światłowód',
    text: 'Twój sygnał idzie po naszym łączu jak po autostradzie, bo ktoś mu ją poszerzył. Na kanale jest trzeci uczestnik, Kondzio. Siedzi od początku streamu i nic nie nadaje — tylko słucha. I nie siedzi w Sektorze Alfa. Siedzi pod nami.',
    nextNodeId: 'act3_after_bandwidth_win_2',
  },
  act3_after_bandwidth_win_2: {
    id: 'act3_after_bandwidth_win_2',
    speaker: 'kondzio',
    stageNote: 'Hologram pierwszy raz traci rytm i zaczyna mówić szybciej',
    text: 'Pod wami jest tylko Serwerownia Flagera i farma HyperQuantumCPU. Jeśli ktoś się podpiął do farmy... to wszystko, co dziś nadaliśmy, poszło też do niego. Powiedz Flagerowi. Dziś, nie jutro.',
    nextNodeId: 'act3_after_deal_more',
  },
  act3_after_bandwidth_fail: {
    id: 'act3_after_bandwidth_fail',
    speaker: 'fagatka',
    stageNote: 'Mruży oczy nad podglądem ruchu, który skacze jak szum na starym kineskopie',
    text: 'Pakiety skaczą jak pchły po starym kocu. Coś jest nie tak z tym łączem, ale bez sniffera nie powiem ci, co.',
    nextNodeId: 'act3_after_deal_more',
  },
  act3_after_deal_more: {
    id: 'act3_after_deal_more',
    speaker: 'kondzio',
    text: 'Coś jeszcze, czy mogę wracać tłumaczyć zarządowi, czemu piętnaście milionów ludzi stoi na klatkach schodowych?',
    choices: kondzioDealChoices('a3_after_more'),
  },
  act3_after_kondzio_end: {
    id: 'act3_after_kondzio_end',
    speaker: 'kondzio',
    stageNote: 'Hologram blednie do półprzezroczystości, ale nie znika z kapsuły',
    text: 'Dobrze. Zostawiam kanał otwarty — gdybyś zmienił zdanie, jestem tu. I Fagatka... coś z podziemi zżera mi sygnał od godziny. Uważaj na siebie na tym -2.',
    effects: {
      flags: { kondzioDebriefed: true },
      toast: 'Rozliczono się z Kondziem · Powtórka na Kamerze, wiadomości na Terminalu, potem Drzwi kapsuły',
    },
  },
  act3_after_kondzio_repeat: {
    id: 'act3_after_kondzio_repeat',
    speaker: 'kondzio',
    text: 'Kanał otwarty, zarząd dzwoni co trzy minuty. Jeśli chcesz wrócić do rozmowy o jutrzejszej transmisji — słucham.',
    choices: [
      {
        id: 'a3_after_repeat_deal',
        label: '„Wróćmy do interesów.”',
        nextNodeId: 'act3_after_deal_more',
      },
      {
        id: 'a3_after_repeat_close',
        label: '„Nie teraz.”',
        sublabel: 'Zakończ rozmowę',
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // Kamera: powtórka transmisji (opcjonalne) — pierwszy ślad Witka
  // ---------------------------------------------------------------------------
  act3_vod_1: {
    id: 'act3_vod_1',
    speaker: 'system',
    stageNote: 'Na małym monitorze nad kamerą rusza nagranie z 20:00. Pasek przewijania skacze po trzech godzinach materiału.',
    text: 'POWTÓRKA TRANSMISJI // PROGRAM PIONIZACJA // 20:00–22:47\n> Szczyt oglądalności: 15 102 044\n> Kolejka dzwoniących: 4 obsłużonych · 1 oczekujący (połączenie odrzucone przez system)',
    nextNodeId: 'act3_vod_2',
  },
  act3_vod_2: {
    id: 'act3_vod_2',
    speaker: 'fagatka',
    stageNote: 'Przewija klatka po klatce, z petem w kąciku ust',
    text: 'Pięciu dzwoniących? Odebraliśmy czterech. Kto był piąty... „W1TEK_2025”, w kolejce od równej 20:00. I czekaj — 47:12. Jedna klatka. Cała rdzawa.',
    gestures: [{ gesture: 'look_around', onText: 'czekaj' }],
    choices: [
      {
        id: 'a3_vod_trace',
        label: '„Rozbiorę tę klatkę bajt po bajcie.”',
        sublabel: 'Biały test SKRYPTY ST 11 · Odczytaj ukrytą wiadomość (pomoże w Akcie IV)',
        skillCheck: VOD_TRACE_CHECK,
      },
      {
        id: 'a3_vod_skip',
        label: '„Pewnie kompresja. Nie mam na to czasu.”',
        sublabel: 'Zamknij powtórkę',
        nextNodeId: 'act3_vod_skip',
      },
    ],
  },
  act3_vod_trace_win: {
    id: 'act3_vod_trace_win',
    speaker: 'witek',
    stageNote: 'Klatka rozwija się na cały monitor. Rdzawe litery na czarnym tle, czcionką z terminali z 2025 roku.',
    text: '> WIDZIAŁEM CAŁY STREAM, FAGATKA\n> CZTERECH DZWONIĄCYCH. PIĄTEGO NIE WPUŚCILIŚCIE\n> NIC NOWEGO',
    nextNodeId: 'act3_vod_trace_win_2',
  },
  act3_vod_trace_win_2: {
    id: 'act3_vod_trace_win_2',
    speaker: 'fagatka',
    stageNote: 'Gasi szluga szybciej, niż zamierzał',
    text: 'Ta klatka nie przyszła z zewnątrz. Wstrzyknął ją ktoś, kto miał dostęp do naszego enkodera — na łączu Flagera. Zapisuję jego sygnaturę. Jak go spotkam w sieci, poznam po zapachu.',
  },
  act3_vod_trace_fail: {
    id: 'act3_vod_trace_fail',
    speaker: 'fagatka',
    stageNote: 'Klatka pęka na piksele i znika z nagrania na jego oczach. Ekran terminala obok na sekundę zachodzi rdzą.',
    text: 'Skasowała się. Sama. Nagranie nie kasuje się samo, chyba że ktoś po drugiej stronie widzi, że w nie patrzysz.',
  },
  act3_vod_skip: {
    id: 'act3_vod_skip',
    speaker: 'fagatka',
    stageNote: 'Wyłącza monitor, ale ekran terminala obok na sekundę zachodzi rdzą',
    text: 'Kompresja. Na pewno kompresja.',
    effects: { flags: { witekPinged: true } },
  },
  act3_vod_again: {
    id: 'act3_vod_again',
    speaker: 'system',
    stageNote: 'Nagranie stoi na stopklatce. Licznik dzwoniących wciąż pokazuje jednego oczekującego.',
    text: 'POWTÓRKA TRANSMISJI // 47:12 — klatka oznaczona przez Fagatkę.',
    choices: [
      {
        id: 'a3_vod_again_trace',
        label: '„Jeszcze raz. Ta klatka musi gdzieś zostawić ślad.”',
        sublabel: 'Biały test SKRYPTY ST 11 · Odczytaj ukrytą wiadomość (pomoże w Akcie IV)',
        hideIfFlag: 'witekSignalTraced',
        skillCheck: VOD_TRACE_CHECK,
      },
      {
        id: 'a3_vod_again_close',
        label: 'Wyłącz monitor.',
        sublabel: 'Zamknij powtórkę',
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // Terminal: wiadomości z bloku (opcjonalne)
  // ---------------------------------------------------------------------------
  act3_feed_hub: {
    id: 'act3_feed_hub',
    speaker: 'system',
    stageNote: 'Skrzynka odbiorcza wyje powiadomieniami jak alarm przeciwpożarowy',
    text: 'NEO-POCZTA // 3 412 nowych wiadomości po transmisji. Filtr „znajomi z bloku i okolic”:',
    choices: [
      {
        id: 'a3_feed_sasiad_fixed',
        label: 'Sąsiad z Celi 4B (wiadomość głosowa)',
        showIfFlag: 'redPixelCompleted',
        nextNodeId: 'act3_feed_sasiad_fixed',
      },
      {
        id: 'a3_feed_sasiad',
        label: 'Sąsiad z Celi 4B',
        showIfFlag: 'talkedNeighbor',
        hideIfFlag: 'redPixelCompleted',
        nextNodeId: 'act3_feed_sasiad',
      },
      {
        id: 'a3_feed_melci_ok',
        label: 'Myszka Melci',
        showIfFlag: 'melciState',
        showIfFlagValue: 'success',
        nextNodeId: 'act3_feed_melci_ok',
      },
      {
        id: 'a3_feed_melci_slap',
        label: 'Myszka Melci',
        showIfFlag: 'melciState',
        showIfFlagValue: 'slapped',
        nextNodeId: 'act3_feed_melci_slap',
      },
      {
        id: 'a3_feed_rysiek',
        label: 'Rysiek „BGA” (Kram w Zaułku)',
        showIfFlag: 'gpuQuestCompleted',
        nextNodeId: 'act3_feed_rysiek',
      },
      {
        id: 'a3_feed_danek',
        label: 'Danek Jasnowidz',
        showIfFlag: 'danekMapUnlocked',
        nextNodeId: 'act3_feed_danek',
      },
      {
        id: 'a3_feed_julek',
        label: 'Nieznany nadawca: Julek_z_Sektora_C',
        nextNodeId: 'act3_feed_julek',
      },
      {
        id: 'a3_feed_shop',
        label: 'Neo-Vinted — ostatnie zakupy przed zejściem',
        sublabel: 'Firewall, chłodzenie i elektrolity przydadzą się w Akcie IV',
        effects: { openModal: 'neo_vinted' },
      },
      {
        id: 'a3_feed_close',
        label: 'Zamknij pocztę.',
      },
    ],
  },
  act3_feed_sasiad_fixed: {
    id: 'act3_feed_sasiad_fixed',
    speaker: 'sasiad',
    stageNote: 'Wiadomość głosowa, w tle szum klatki schodowej i trzask zapalniczki',
    text: 'Oglądałem na wizjerze, który mi naprawiłeś — czysty obraz, zero chwilówek. Jak gadałeś o tym kablu z Allegro, to pół piętra wyszło na korytarz. Stoimy tu teraz i palimy. Pierwszy raz od lat ktoś się tu do kogoś odezwał.',
    ...back,
  },
  act3_feed_sasiad: {
    id: 'act3_feed_sasiad',
    speaker: 'sasiad',
    stageNote: 'Krótka wiadomość tekstowa, pisana jednym palcem',
    text: 'Nie odzywałem się od tamtego razu, ale... widziałem stream. Przez szparę w drzwiach od 4C, bo mój wizjer dalej świruje. Jak będziesz wracał z tego swojego -2, zapukaj. Mam coś do pogadania.',
    ...back,
  },
  act3_feed_melci_ok: {
    id: 'act3_feed_melci_ok',
    speaker: 'melci',
    stageNote: 'Wiadomość z doklejonym gifem kota w kominiarce',
    text: 'Widziałam cię w telewizji, milionerze z piwnicy. Muszę przyznać — ten tekst o Julku to było coś. Pół ulicy pod latarnią gadało tylko o tym. Jakbyś kiedyś wyszedł na powierzchnię bez misji ratowania świata, wiesz, gdzie stoję.',
    ...back,
  },
  act3_feed_melci_slap: {
    id: 'act3_feed_melci_slap',
    speaker: 'melci',
    stageNote: 'Wiadomość bez emotek, co u Melci znaczy więcej niż krzyk',
    text: 'Widziałam stream. Ładnie mówisz o szacunku do ludzi jak na kogoś, kto mi przywalił pod latarnią. Piętnaście milionów może ci wierzyć. Ja pamiętam.',
    ...back,
  },
  act3_feed_rysiek: {
    id: 'act3_feed_rysiek',
    speaker: 'rysiek',
    stageNote: 'Wiadomość pisana capslockiem, z literówkami i rozmazanym zdjęciem kramu',
    text: 'FACHOWCU!!! oglądałem na starym kineskopie w kramie, cały zaułek się zebrał. jak mówiłeś o składaniu kompów ze śmietnika to mi się łza zakręciła. jutro mam promocję „na Fagatkę” — wszystko z demobilu -10%. nie dziękuj.',
    ...back,
  },
  act3_feed_danek: {
    id: 'act3_feed_danek',
    speaker: 'danek',
    stageNote: 'Wiadomość przychodzi o 22:47:00, co do sekundy w chwili końca streamu',
    text: 'Widziałem cię w kineskopie, zanim się włączyłeś. Za tobą stał rdzawy człowiek. Nie w kapsule — w kablu. Siedział w kablu i słuchał. Jak zejdziesz pod ziemię, nie patrz mu w oczy, tylko w port. Port nie kłamie.',
    ...back,
  },
  act3_feed_julek: {
    id: 'act3_feed_julek',
    speaker: 'system',
    stageNote: 'Wiadomość z konta założonego o 22:51. Zero znajomych, zero zdjęć.',
    text: 'JULEK_Z_SEKTORA_C: nie wiem po co to piszę. jestem tym julkiem. od roku nie wyszedłem z kapsuły. po waszym streamie wyszedłem. stoję na dachu bloku, pada kwas, a ja się śmieję jak debil. nie odpisuj. chciałem tylko żebyś wiedział.',
    nextNodeId: 'act3_feed_julek_2',
  },
  act3_feed_julek_2: {
    id: 'act3_feed_julek_2',
    speaker: 'fagatka',
    stageNote: 'Patrzy na wiadomość dłuższą chwilę i nie odpisuje',
    text: 'Peszek, Julek. Witaj na zewnątrz.',
    ...back,
  },

  // ---------------------------------------------------------------------------
  // Drzwi kapsuły: zejście z Flagerem na Poziom -2 (Akt IV)
  // ---------------------------------------------------------------------------
  act3_after_door_wait: {
    id: 'act3_after_door_wait',
    speaker: 'flager',
    stageNote: 'Głos w słuchawce, w tle szczęk przekaźników',
    text: 'Gdzie się wybierasz? Kondzio wisi na prywatnym kanale i spamuje mi, że nie odbierasz. Rozlicz się z nim, zanim zejdziemy — nie chcę, żeby jutro pisał do mnie o karach umownych.',
  },
  act3_descent_1: {
    id: 'act3_descent_1',
    speaker: 'flager',
    stageNote: 'Głos w słuchawce, przerywany trzaskiem. W tle wyją wentylatory i coś metalicznie stuka.',
    text: 'Zasilanie przepięte. Serwerownia stoi, ale farma HyperQuantumCPU dziwnie mi się dziś grzeje, a nikt na niej nic nie liczy. Schodź, młody. Winda serwisowa za kotłownią, kod 2025. Tak, wiem. Śmieszne.',
    toneVariants: [
      {
        tiers: ['trusted', 'warm'],
        stageNote: 'Głos w słuchawce, spokojniejszy niż zwykle, choć w tle wyją wentylatory',
        text: 'Zasilanie przepięte. Dobra robota dziś, Fagatka, serio. Tylko farma HyperQuantumCPU grzeje mi się bez powodu, a nikt na niej nic nie liczy. Schodź — winda serwisowa za kotłownią, kod 2025. Nie śmiej się.',
      },
      {
        tiers: ['hostile', 'tense'],
        stageNote: 'Głos w słuchawce, szorstki i zmęczony',
        text: 'Zasilanie przepięte. Rusz dupę, farma grzeje mi się bez powodu i nie mam czasu na twoje fochy. Winda serwisowa za kotłownią, kod 2025. Nie komentuj.',
      },
    ],
    choices: descentChoices('a3_desc'),
  },
  act3_descent_hub: {
    id: 'act3_descent_hub',
    speaker: 'flager',
    stageNote: 'W słuchawce słychać, jak zaciąga się szlugiem i czeka',
    text: 'Coś jeszcze, czy schodzisz?',
    choices: descentChoices('a3_desc_hub'),
  },
  act3_descent_room: {
    id: 'act3_descent_room',
    speaker: 'flager',
    text: 'Piętro pod kotłownią, którego nie ma na planach bloku. Szafy serwerowe, farma HyperQuantumCPU, zawór ciekłego azotu, który pamięta czasy, kiedy prąd był tani. Stamtąd robię całą Pionizację — każdy twój bliczek przeszedł przez te szafy.',
    nextNodeId: 'act3_descent_hub',
  },
  act3_descent_why: {
    id: 'act3_descent_why',
    speaker: 'flager',
    stageNote: 'Długa cisza w słuchawce, tylko szum wentylatorów',
    text: 'Bo w 2025 płakałeś na czacie jak wszyscy, ale jako jedyny potem wstałeś i zrobiłeś to obejście na routerze. Sam. Z kablem za dwadzieścia ziko. Kolejka do Pionizacji jest pełna ludzi, którzy chcą, żeby ktoś za nich wstał. Ty nie chciałeś.',
    toneVariants: [
      {
        tiers: ['hostile', 'tense'],
        text: 'Bo byłeś najtańszy. — Dobra, nie tylko. W 2025 płakałeś jak wszyscy, ale potem sam zrobiłeś obejście na routerze. Tacy się nie zdarzają często. Nie rób z tego wielkiej sprawy.',
      },
    ],
    nextNodeId: 'act3_descent_hub',
  },
  act3_descent_witek: {
    id: 'act3_descent_witek',
    speaker: 'flager',
    stageNote: 'Stukot klawiatury w tle urywa się w pół słowa',
    text: '... To niemożliwe. Witek nie ma dostępu do niczego od 2025. Sam mu odciąłem uprawnienia, osobiście. — Dobra. Schodź szybko i nic nie dotykaj, dopóki nie przejrzę logów enkodera.',
    nextNodeId: 'act3_descent_hub',
  },
  act3_descent_leak: {
    id: 'act3_descent_leak',
    speaker: 'flager',
    stageNote: 'Słychać, jak przełącza coś na konsoli, raz, drugi, trzeci',
    text: 'Kondzio widzi spiski w każdym pingu. — Ale farma faktycznie grzeje się bez obciążenia. Jeśli ktoś na niej siedzi, to znaczy, że siedzi w samym sercu Pionizacji. Zejdź i sprawdzimy razem.',
    nextNodeId: 'act3_descent_hub',
  },
  act3_descent_leash_win: {
    id: 'act3_descent_leash_win',
    speaker: 'flager',
    stageNote: 'Pierwszy raz od początku znajomości Flager nie odpyskowuje od razu',
    text: 'Dobra. Masz rację. Po dzisiejszym streamie nie jesteś już moim pionkiem, tylko wspólnikiem. Zejdź, kiedy będziesz gotowy. Czekam.',
    nextNodeId: 'act3_descent_hub',
  },
  act3_descent_leash_fail: {
    id: 'act3_descent_leash_fail',
    speaker: 'flager',
    stageNote: 'Parska śmiechem prosto w mikrofon',
    text: 'Zejdziesz, kiedy ja powiem, bo to ja płacę za prąd w tej twojej puszce. Jeden dobry stream i już gwiazda. Rusz się.',
    nextNodeId: 'act3_descent_hub',
  },
  act3_descent_go: {
    id: 'act3_descent_go',
    speaker: 'fagatka',
    stageNote: 'Zarzuca kurtkę, wsuwa paczkę prawdziwych szlugów do kieszeni i ostatni raz patrzy na swoją kapsułę',
    text: 'Dobra. Pokaż mi tę swoją piwnicę pod piwnicą.',
    effects: {
      setAct: 4,
      setMap: { mapId: 'server_room', x: 6.5, y: 7.5 },
      addJournal: {
        id: 'entry_act4_server',
        title: 'Akt IV: Serwerownia Poziomu -2',
        body: 'Zjechałeś windą serwisową na piętro, którego nie ma na planach bloku. Farma HyperQuantumCPU grzeje się bez obciążenia. Podejdź do Głównej Konsoli, by odpalić test na Archiwum: WITEK.',
        act: 4,
      },
      toast: 'Odblokowano Serwerownię Poziomu -2 (Akt IV)',
    },
    nextNodeId: 'act3_descent_arrive',
  },
  act3_descent_arrive: {
    id: 'act3_descent_arrive',
    speaker: 'system',
    stageNote: 'Winda serwisowa zgrzyta przez trzy piętra betonu. Drzwi otwierają się na szum setek wentylatorów.',
    text: 'SERWEROWNIA POZIOMU -2 // Centrum Danych Programu Pionizacja. Przy stanowisku po prawej mruga wizjer Flagera, a w głębi sali Główna Konsola wyświetla: ARCHIWUM KONFLIKTÓW: WITEK — gotowe do testu.',
  },
};
