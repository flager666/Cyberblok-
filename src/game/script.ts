import { ACT3_AFTERMATH_DIALOGUES } from './act3Aftermath';
import { DANEK_DIALOGUES, injectDanekChoices } from './danekQuest';
import type { DialogueNode } from './types';

export const DIALOGUES: Record<string, DialogueNode> = {
  // =========================================================================
  // AKT I: STAN UMYSŁU
  // =========================================================================
  act1_intro_1: {
    id: 'act1_intro_1',
    speaker: 'system',
    stageNote: '06:30 · Przymusowa aktualizacja siatkówki (nieopłacona od 3 miesięcy) · Kapsuła na Poziomie -2',
    text: 'Zimny, błękitny impuls przebiega przez nerw wzrokowy. Nad głową, wśród plątaniny kabli izolowanych szarą taśmą klejącą, mruga czerwona dioda awaryjna. Otrzymano debuff „Przydziałowe Nuggetsy” (-20% prędkości, skurcz żołądka).',
    passiveChecks: [
      {
        id: 'p_intro_cwaniactwo',
        stat: 'cwaniactwo',
        difficulty: 9,
        text: 'Pod kratką wentylacyjną obok koi coś delikatnie zabrzęczało przy wibracji alarmu. Śruby od pokrywy są luźne — ktoś tu wcześniej coś schował.',
        unlockFlag: 'ventStashDiscovered',
        xpReward: 20,
      },
    ],
    nextNodeId: 'act1_intro_2',
  },
  act1_intro_2: {
    id: 'act1_intro_2',
    speaker: 'flager',
    stageNote: 'Łącze implantowe z trzaskiem zakłóceń',
    text: 'Wstawaj, Misio, robota jest. Hajs się sam nie zrobi.',
    passiveChecks: [
      {
        id: 'p_flager_tone',
        stat: 'gadane',
        difficulty: 9,
        text: 'Dzwoni o 6:30 z takim pośpiechem, bo sam nie ma zapasowego łącza. Jeśli dobrze to rozegrasz, podbijesz stawkę za zlecenie.',
        xpReward: 15,
      },
      {
        id: 'p_flager_spine',
        stat: 'antyJulek',
        difficulty: 9,
        text: 'Znowu testuje, jak nisko się schylisz. Nie musisz być potulny z samego rana.',
        xpReward: 15,
      },
    ],
    choices: [
      {
        id: 'a1_passive',
        label: '„Kurwa, Flager... Jest środek nocy. Wciągnąłem wczoraj przydziałowe nuggetsy i mam taką srakę, że nawet nanoboty medyczne złożyły wypowiedzenie.”',
        sublabel: 'Kanoniczna · Bez ryzyka',
        nextNodeId: 'act1_flager_a',
      },
      {
        id: 'a1_sass',
        label: '„Sam sobie wstawaj o 6:30. Wyłącz ten czerwony alarm z siatkówki, bo mi zaraz oczy wypali.”',
        sublabel: 'Wymaga ANTY-JULEK 2 · +1 AUTONOMIA · +25 XP (-10 K z nagrody)',
        assertive: true,
        req: { stat: 'antyJulek', min: 2, label: 'ANTY-JULEK' },
        effects: {
          stats: { autonomia: 1 },
          flags: { talkedBackAct1: true },
          xp: 25,
          toast: '+1 AUTONOMIA (Flager zapamiętał pyskowanie)',
        },
        nextNodeId: 'act1_flager_b',
      },
      {
        id: 'a1_haggle',
        label: '„6:30 to taryfa nocna, szefie. Dorzucasz trzydzieści kredytów premii albo śpię dalej, a ty sam lecisz do piwnicy.”',
        sublabel: 'Rzut 2k6 · Negocjacja wyższego bliczka (+30 K)',
        skillCheck: {
          id: 'gadane:act1_blik_haggle',
          stat: 'gadane',
          difficulty: 9,
          kind: 'red',
          successNodeId: 'act1_flager_haggle_win',
          failureNodeId: 'act1_flager_haggle_fail',
          successEffects: {
            flags: { negotiatedHigherBlik: true },
            stats: { autonomia: 1 },
            xp: 40,
            toast: 'Sukces! Wynegocjowano +30 K premii nocnej',
          },
          failureEffects: {
            stats: { antyJulek: -1 },
            xp: 15,
            toast: 'Porażka negocjacji · -1 ANTY-JULEK',
          },
        },
      },
    ],
  },
  act1_flager_a: {
    id: 'act1_flager_a',
    speaker: 'flager',
    text: 'Zajebiście. Cieszę się, że u ciebie wszystko stabilnie. Dobra, słuchaj, mamy problem. Główny światłowód w twoim sektorze leży. Jakiś dron transportowy wjebał się prosto w węzeł komunikacyjny.',
    nextNodeId: 'act1_fagatka_witek',
  },
  act1_flager_b: {
    id: 'act1_flager_b',
    speaker: 'flager',
    text: 'Nie pyskuj, młody, bo ci zdalnie zablokuję kibel. Główny światłowód w twoim sektorze leży. Jakiś dron transportowy wjebał się prosto w węzeł komunikacyjny.',
    passiveChecks: [
      {
        id: 'passive_flager_kibel_antyjulek',
        stat: 'antyJulek',
        difficulty: 8,
        text: 'Kibel to tylko straszak. Flager nie gada tak, żeby cię zgnoić — sprawdza, czy wstaniesz bez przypominania. W 2025 płakałeś nad kablem. Dziś wystarczy wzruszyć ramionami i robić swoje.',
        xpReward: 10,
      },
    ],
    nextNodeId: 'act1_fagatka_witek',
  },
  act1_flager_haggle_win: {
    id: 'act1_flager_haggle_win',
    speaker: 'flager',
    stageNote: 'Krótka cisza na łączu, słychać zirytowane prychnięcie',
    text: 'Bezczelny się robisz na tych starych pamięciach... Dobra, dorzucę trzydzieści ziko do bliczka, ale ma działać przed siódmą. Główny światłowód w twoim sektorze leży — dron transportowy wjebał się w węzeł.',
    nextNodeId: 'act1_fagatka_witek',
  },
  act1_flager_haggle_fail: {
    id: 'act1_flager_haggle_fail',
    speaker: 'flager',
    stageNote: 'Śmiech suchy jak rdza',
    text: 'Taryfa nocna? Chłopie, ty śpisz w kapsule na mój koszt. Zrób to bez dyskusji, zanim ci podetnę przydział prądu. Główny światłowód leży, bo dron wjebał się w węzeł komunikacyjny.',
    nextNodeId: 'act1_fagatka_witek',
  },
  act1_fagatka_witek: {
    id: 'act1_fagatka_witek',
    gestures: [{ gesture: 'angry', onText: 'Znowu' }],
    speaker: 'fagatka',
    stageNote: 'Wstaje z koi, zahaczając głową o niski sufit kapsuły',
    text: 'Znowu?! Przysięgam, te drony mają wgrany algorytm Witka. Pamiętasz, jak w 2025 roku Witek rozwalił krzesłem ten kabel z Allegro za 25 zeta?',
    nextNodeId: 'act1_flager_cry',
  },
  act1_flager_cry: {
    id: 'act1_flager_cry',
    speaker: 'flager',
    stageNote: 'Ton suchy jak stary laminat',
    text: 'Pamiętam. I pamiętam, jak wtedy płakałeś.',
    choices: [
      {
        id: 'a1_cry_a',
        label: '„Nie płakałem! Tylko mi się wtedy interfejs zbugował!”',
        sublabel: 'Kanoniczna wymówka · ANTY-JULEK bez zmian',
        nextNodeId: 'act1_flager_quest',
      },
      {
        id: 'a1_cry_b',
        label: '„Chuj z tym kablem, mów, co mam robić.”',
        sublabel: '+1 AUTONOMIA · +15 XP',
        assertive: true,
        effects: {
          stats: { autonomia: 1 },
          xp: 15,
          toast: '+1 AUTONOMIA',
        },
        nextNodeId: 'act1_flager_quest',
      },
      {
        id: 'a1_cry_check_antyjulek',
        label: '„Płakałem? Chłopie, ten kabel za 25 zeta z Allegro trzymał wtedy cały nasz serwer, zanim w ogóle kupiłeś swój wizjer!”',
        sublabel: 'Rzut 2k6 ANTY-JULEK · Odbij docinkę o 2025 (+1 ANTY-JULEK, +1 AUTONOMIA)',
        skillCheck: {
          id: 'antyJulek:witek_2025_cable',
          stat: 'antyJulek',
          difficulty: 9,
          kind: 'red',
          title: 'Riposta o kabel z Allegro z 2025 roku',
          successNodeId: 'act1_flager_cry_win',
          failureNodeId: 'act1_flager_quest',
          successEffects: {
            flags: { witek2025Defied: true },
            stats: { antyJulek: 1, autonomia: 1 },
            xp: 40,
            toast: 'Riposta siadła! +1 ANTY-JULEK · +1 AUTONOMIA',
          },
          failureEffects: {
            xp: 15,
          },
        },
      },
    ],
  },
  act1_flager_cry_win: {
    id: 'act1_flager_cry_win',
    speaker: 'flager',
    stageNote: 'Krótkie chrząknięcie po drugiej stronie łącza',
    text: 'Dobra, dobra, pamięć to ty masz lepszą niż te twoje kości DDR4. Słuchaj uważnie: musisz zejść do piwnicy i zresetować obejście na starym routerze. Jak zewrzesz styki, to zjarasz kartę sieciową całego bloku.',
    effects: {
      addJournal: {
        id: 'quest_ping20',
        title: 'Zlecenie: Ping na poziomie 20 ms',
        body: '1. Zabierz kurtkę i lutownicę z kapsuły. 2. Zejdź na korytarz Poziomu -2. 3. Przepnij router w piwnicy.',
        act: 1,
      },
      toast: 'Nowe zadanie: Ping na poziomie 20 ms',
    },
  },
  act1_flager_quest: {
    id: 'act1_flager_quest',
    speaker: 'flager',
    text: 'Płakałeś. A teraz słuchaj: musisz zejść do piwnicy i zresetować obejście na starym routerze. Tylko ostrożnie. Jak zewrzesz styki, to zjarasz kartę sieciową całego bloku.',
    effects: {
      addJournal: {
        id: 'quest_ping20',
        title: 'Zlecenie: Ping na poziomie 20 ms',
        body: '1. Zabierz kurtkę i lutownicę z kapsuły. 2. Zejdź na korytarz Poziomu -2. 3. Przepnij router w piwnicy.',
        act: 1,
      },
      toast: 'Nowe zadanie: Ping na poziomie 20 ms',
    },
  },

  // =========================================================================
  // KAPSUŁA 3D — EKSPLORACJA, UKRYTA SKRYTKA I PRZETAKTOWANIE
  // =========================================================================
  act1_bigos: {
    id: 'act1_bigos',
    speaker: 'fagatka',
    text: 'Zimny bigos z wtorku w wgniecionej menażce. Obok leży kawałek tłustego papieru z zapisanym starym kuponem i stara grzałka oporowa.',
    passiveChecks: [
      {
        id: 'p_bigos_lut',
        stat: 'lutownica',
        difficulty: 9,
        text: 'Ten zasilacz przy terminalu ciągnie lewy prąd — jeśli podkręcisz napięcie na kondensatorach, Neo-Vinted policzy Ci 15% taniej za prowizję węzła.',
        xpReward: 15,
      },
    ],
    choices: [
      {
        id: 'a1_bigos_overclock',
        label: '[Przetaktuj zasilacz terminala] Użyj lutownicy, żeby obejść prowizję węzła Neo-Vinted.',
        sublabel: 'Biały Test LUTOWNICA · Stała zniżka -15% w Neo-Vinted',
        hideIfFlag: 'terminalOverclocked',
        skillCheck: {
          id: 'lutownica:capsule_overclock',
          stat: 'lutownica',
          difficulty: 8,
          kind: 'white',
          successNodeId: 'act1_overclock_win',
          failureNodeId: 'act1_overclock_fail',
          successEffects: {
            flags: { terminalOverclocked: true },
            stats: { ping: -4 },
            xp: 45,
            toast: 'Terminal przetaktowany! -15% cen w Neo-Vinted · -4 ms PING',
          },
          failureEffects: {
            xp: 15,
            toast: 'Zwarcie na kondensatorze — spróbuj po podbiciu LUTOWNICY',
          },
        },
      },
      {
        id: 'a1_bigos_eat',
        label: 'Zjedz łyżkę zimnego bigosu na zagryzkę po nuggetsach.',
        sublabel: 'Klasyk z 2031 roku',
        nextNodeId: 'act1_bigos_taste',
      },
    ],
  },
  act1_overclock_win: {
    id: 'act1_overclock_win',
    speaker: 'fagatka',
    stageNote: 'Wentylator terminala wchodzi na wyższe obroty, ekran CRT świeci ostrzej',
    text: 'Czysty lut. Zmostkowałem dzielnik napięcia — terminal przestał doliczać marżę Sektora Alfa na Neo-Vinted, a przy okazji ping spadł o 4 ms.',
  },
  act1_overclock_fail: {
    id: 'act1_overclock_fail',
    speaker: 'fagatka',
    stageNote: 'Błękitna iskra strzela z obudowy',
    text: 'Auć! Ręce mi jeszcze drżą po tych nuggetsach. Lepiej podbić LUTOWNICĘ zanim spalę jedyny komputer w tej klitce.',
  },
  act1_bigos_taste: {
    id: 'act1_bigos_taste',
    speaker: 'fagatka',
    text: 'Kapusta kiszona i kiełbasa syntetyczna drugiej kategorii. Wciąż bije na głowę przydziałowe nuggetsy z automatu.',
  },

  act1_bed: {
    id: 'act1_bed',
    speaker: 'fagatka',
    text: 'Koja sypialna. Jeśli teraz się położę, Flager odpali mi zdalny budzik prosto w nerw wzrokowy. Ale kratka wentylacyjna obok łóżka wygląda podejrzanie krzywo.',
    choices: [
      {
        id: 'a1_bed_inspect_vent',
        label: '[Zbadaj kratkę wentylacyjną pod podłogą] Sprawdź, czy ktoś nie schował tam fantów.',
        sublabel: 'Biały Test CWANIACTWO · Odkrywa ukryty obiekt 3D w kapsule',
        hideIfFlag: 'ventStashDiscovered',
        skillCheck: {
          id: 'cwaniactwo:vent_search',
          stat: 'cwaniactwo',
          difficulty: 8,
          kind: 'white',
          successNodeId: 'act1_vent_found',
          failureNodeId: 'act1_vent_miss',
          successEffects: {
            flags: { ventStashDiscovered: true },
            xp: 35,
            toast: 'Odkryto ukryty schowek 3D pod kratką wentylacyjną!',
          },
          failureEffects: {
            xp: 10,
          },
        },
      },
      {
        id: 'a1_bed_leave',
        label: 'Zostaw koję w spokoju. Czas działać.',
        sublabel: 'Zamknij',
      },
    ],
  },
  act1_vent_found: {
    id: 'act1_vent_found',
    speaker: 'fagatka',
    stageNote: 'Podważasz róg metalowej kratki — na podłodze kapsuły pojawia się ukryta kaseta techniczna',
    text: 'Ha! Poprzedni lokator zostawił pod kratką zaplombowaną kasetkę serwisową. Leży na wierzchu pośrodku podłogi — muszę ją tylko otworzyć.',
  },
  act1_vent_miss: {
    id: 'act1_vent_miss',
    speaker: 'fagatka',
    text: 'Tylko kurz i stara folia po fajkach. Może coś mi się przywidziało — wrócę tu, jak wyostrzę CWANIACTWO.',
  },

  act1_vent_stash: {
    id: 'act1_vent_stash',
    speaker: 'system',
    stageNote: 'Zaplombowana metalowa kasetka wyciągnięta spod kratki wentylacyjnej',
    text: 'Zardzewiała kasetka z magnetycznym zamkiem szyfrowym. W środku coś ciężkiego brzęczy.',
    choices: [
      {
        id: 'a1_stash_lut',
        label: '[Wypal zamek lutownicą] Roztop elektromagnes bez uszkodzenia środka.',
        sublabel: 'Biały Test LUTOWNICA · +60 K + Chip (+1 SKRYPTY)',
        skillCheck: {
          id: 'lutownica:vent_pry',
          stat: 'lutownica',
          difficulty: 9,
          kind: 'white',
          successNodeId: 'act1_stash_open',
          failureNodeId: 'act1_stash_fail',
          successEffects: {
            flags: { ventStashLooted: true },
            stats: { kredyty: 60, skrypty: 1 },
            xp: 35,
            addItem: {
              id: 'hidden_sd_chip',
              name: 'Zaszyfrowany Chip z Kratki',
              description: 'Stary akcelerator kodu poprzedniego netrunnera (+1 SKRYPTY).',
              category: 'hardware',
            },
            toast: 'Otwarto schowek! +60 K · +1 SKRYPTY',
          },
          failureEffects: {
            xp: 15,
            toast: 'Zamek ani drgnie — zwiększ LUTOWNICĘ lub spróbuj CWANIASTWEM',
          },
        },
      },
      {
        id: 'a1_stash_cwa',
        label: '[Zbadaj ślady palców na pokrętle] Odgadnij stary kod z wytartych cyfr.',
        sublabel: 'Biały Test CWANIACTWO · +60 K + Chip (+1 SKRYPTY)',
        skillCheck: {
          id: 'cwaniactwo:vent_pick',
          stat: 'cwaniactwo',
          difficulty: 9,
          kind: 'white',
          successNodeId: 'act1_stash_open',
          failureNodeId: 'act1_stash_fail',
          successEffects: {
            flags: { ventStashLooted: true },
            stats: { kredyty: 60, skrypty: 1 },
            xp: 35,
            addItem: {
              id: 'hidden_sd_chip',
              name: 'Zaszyfrowany Chip z Kratki',
              description: 'Stary akcelerator kodu poprzedniego netrunnera (+1 SKRYPTY).',
              category: 'hardware',
            },
            toast: 'Otwarto schowek! +60 K · +1 SKRYPTY',
          },
          failureEffects: {
            xp: 15,
            toast: 'Błędna kombinacja — zwiększ CWANIACTWO lub użyj LUTOWNICY',
          },
        },
      },
      {
        id: 'a1_stash_later',
        label: 'Odłóż na później.',
        sublabel: 'Zamknij',
      },
    ],
  },
  act1_stash_open: {
    id: 'act1_stash_open',
    speaker: 'fagatka',
    text: 'Pękło jak suchy opłatek! W środku leżało 60 kredytów w fizycznych tokenach i stary chip akceleratora kodu. Poziom -2 jednak potrafi oddać.',
  },
  act1_stash_fail: {
    id: 'act1_stash_fail',
    speaker: 'fagatka',
    text: 'Cholerstwo się zacięło. Nie będę szarpał na siłę — podbiję statystykę i wrócę po ten łup.',
  },

  act1_ddr4_pickup: {
    id: 'act1_ddr4_pickup',
    speaker: 'system',
    text: 'Zebrano: Skrzynka starych pamięci DDR4. Kości z epoki sprzed wielkiego krachu — kolekcjonerzy na Neo-Vinted płacą za to żywą gotówką.',
    passiveChecks: [
      {
        id: 'p_ddr4_gadane',
        stat: 'gadane',
        difficulty: 10,
        text: 'Jak dodasz w opisie aukcji „niekopane, trzymane pod kocem”, zgarniesz ekstra 15 K powyżej ceny rynkowej.',
        xpReward: 15,
      },
    ],
    effects: {
      flags: { collectedDdr4: true },
      xp: 20,
      addItem: {
        id: 'ddr4_box',
        name: 'Skrzynka starych pamięci DDR4',
        description: 'Przedmiot handlowy. Można wystawić na Neo-Vinted za 35 K (lub 50 K przy GADANE ≥ 4).',
        category: 'quest',
      },
      toast: 'Zebrano: Skrzynka starych pamięci DDR4',
    },
  },
  act1_jacket_pickup: {
    id: 'act1_jacket_pickup',
    speaker: 'fagatka',
    text: 'Kurtka z kapturem i stara lutownica w kieszeni. Można schodzić na korytarz Poziomu -2 i do piwnicy.',
    effects: {
      flags: { tookJacket: true },
      xp: 20,
      addItem: {
        id: 'lutownica_kit',
        name: 'Kurtka i lutownica polowa',
        description: 'Podstawowy zestaw przetrwania technika z CyberBloku 4.',
        category: 'hardware',
      },
      toast: 'Ekwipunek gotowy — wyjdź na Korytarz Poziomu -2',
    },
  },
  act1_need_jacket: {
    id: 'act1_need_jacket',
    speaker: 'fagatka',
    text: 'Nie wyjdę na korytarz w samych gaciach i bez lutownicy. Najpierw zgarnę kurtkę spod prawej ściany.',
  },

  // =========================================================================
  // KORYTARZ POZIOMU -2 (3D) — AUTOMAT Z NUGGETSAMI (LOKALNE ZDARZENIA)
  // =========================================================================
  act1_vending: {
    id: 'act1_vending',
    speaker: 'fagatka',
    stageNote: 'Czerwony automat „NUGGETS 2031” buczy głośno, rzucając krwawą poświatę na mokry beton',
    text: 'Automat z przydziałowymi nuggetsami. To przez niego umieram od 6:30. Pod dolną klapką widać serwisowy port diagnostyczny oraz kasetę z tokenami i tabletkami Gastro-Fix.',
    passiveChecks: [
      {
        id: 'p_vend_skrypty',
        stat: 'skrypty',
        difficulty: 9,
        text: 'Ten sterownik działa na niezabezpieczonym jądrze z 2027 roku. Możesz przełączyć cały automat w tryb darmowego rozdawnictwa (FREE MODE) i zrobić sąsiadom święto.',
        xpReward: 15,
      },
      {
        id: 'p_vend_lut',
        stat: 'lutownica',
        difficulty: 9,
        text: 'Boczna blacha wisi na dwóch zmęczonych nitach. Jedno precyzyjne podważenie i wyciągniesz z wrzutnika zarówno gotówkę, jak i zapas Gastro-Fix.',
        xpReward: 15,
      },
    ],
    choices: [
      {
        id: 'a1_vend_hack',
        label: '[Przeprogramuj firmware na FREE MODE] Zhakuj terminal automatu i uwolnij zapasy dla bloku.',
        sublabel: 'Biały Test SKRYPTY · Zmienia wygląd automatu 3D na zielony · Darmowy Gastro-Fix + +1 AUTONOMIA',
        skillCheck: {
          id: 'skrypty:vending_hack',
          stat: 'skrypty',
          difficulty: 9,
          kind: 'white',
          successNodeId: 'act1_vending_hack_win',
          failureNodeId: 'act1_vending_fail',
          successEffects: {
            flags: { vendingState: 'hacked_free', nuggetsyDebuff: false },
            stats: { autonomia: 1 },
            xp: 35,
            addJournal: {
              id: 'entry_vending_free',
              title: 'Automat w trybie FREE MODE',
              body: 'Zhakowałeś automat na Korytarzu Poziomu -2. Ekran świeci na zielono, debuff Przydziałowe Nuggetsy wyleczony, a mieszkańcy bloku szepczą o cudzie.',
              act: 1,
            },
            toast: 'FREE MODE aktywny! Usunięto debuff Nuggetsy · +1 AUTONOMIA',
          },
          failureEffects: {
            flags: { vendingState: 'alarmed' },
            stats: { antyJulek: -1 },
            xp: 15,
            toast: 'ALARM AUTOMATU! -1 ANTY-JULEK',
          },
        },
      },
      {
        id: 'a1_vend_smash',
        label: '[Rozbrój obudowę lutownicą] Wybebesz kasetkę serwisową po leki i kredyty.',
        sublabel: 'Biały Test LUTOWNICA · Automat 3D zaczyna iskrzyć · Darmowy Gastro-Fix + +45 K',
        skillCheck: {
          id: 'lutownica:vending_smash',
          stat: 'lutownica',
          difficulty: 9,
          kind: 'white',
          successNodeId: 'act1_vending_smash_win',
          failureNodeId: 'act1_vending_fail',
          successEffects: {
            flags: { vendingState: 'smashed', nuggetsyDebuff: false },
            stats: { kredyty: 45 },
            xp: 35,
            addJournal: {
              id: 'entry_vending_smash',
              title: 'Rozbrojony Automat Nuggets 2031',
              body: 'Wyciągnąłeś 45 K z kasetki i darmowy Gastro-Fix z uszkodzonego automatu. Obudowa iskrzy pomarańczowym światłem awaryjnym.',
              act: 1,
            },
            toast: 'Rozbrojono automat! +45 K · Usunięto debuff Nuggetsy',
          },
          failureEffects: {
            flags: { vendingState: 'alarmed' },
            stats: { antyJulek: -1 },
            xp: 15,
            toast: 'Porażenie z zasilacza automatu! -1 ANTY-JULEK',
          },
        },
      },
      {
        id: 'a1_vend_kartofel_nugget',
        label: '[Kartofel-Bank] Wbij elektrody w przydziałowego nuggetsa z automatu.',
        sublabel: 'Ścieżka „Julka” · Próba zasilenia pendrive’a syntetycznym mięsem',
        showIfFlag: 'kartofelFound',
        hideIfFlag: 'kartofelCharged',
        // One shock is enough to learn that polymer nuggets don't conduct.
        hideIfFlags: ['kartofelNuggetTried'],
        nextNodeId: 'kartofel_nugget_fail',
        effects: {
          hepDelta: -5,
          visualFx: 'shock_glitch',
          flags: { kartofelNuggetTried: true },
          toast: 'ERROR: 98% POLYMERS DETECTED · Małe zwarcie (-5% HEP)',
        },
      },
      {
        id: 'a1_vend_leave',
        label: 'Zostaw ten złom w spokoju. Nigdy więcej nuggetsów.',
        sublabel: 'Odejdź',
      },
    ],
  },
  act1_vending_hack_win: {
    id: 'act1_vending_hack_win',
    speaker: 'system',
    stageNote: 'Czerwony ekran automatu gaśnie i rozbłyska czystą szmaragdową zielenią: [PRZYDZIAŁ OTWARTY]',
    text: 'Z klapki wypada blister tabletek „Gastro-Fix 31”. Łykasz jedną na miejscu — skurcze żołądka ustępują natychmiast, a zielona łuna zalewa korytarz.',
  },
  act1_vending_smash_win: {
    id: 'act1_vending_smash_win',
    speaker: 'fagatka',
    stageNote: 'Z wnętrza sypią się pomarańczowe iskry, garść tokenów i zapasowy blister Gastro-Fix',
    text: 'Czterdzieści pięć kredytów i lek na żołądek bez płacenia złodziejom z Sektora Alfa. Automat trochę dymi, ale przynajmniej przestał buczeć.',
  },
  act1_vending_fail: {
    id: 'act1_vending_fail',
    speaker: 'system',
    stageNote: 'Krótki pisk syreny, czerwony stroboskop na obudowie i przeskok ładunku po palcach',
    text: 'WYKRYTO INGERENCJĘ // BLOKADA MECHANIZMU. Prąd lekko wyprostował Ci fryzurę (-1 ANTY-JULEK). Możesz spróbować ponownie po rozwinięciu statystyki.',
  },
  act1_vending_after_free: {
    id: 'act1_vending_after_free',
    speaker: 'fagatka',
    text: 'Automat świeci kojącą zielenią w trybie FREE MODE. Żołądek już jak nowy, a cały Poziom -2 nie musi dzisiaj głodować.',
    choices: [
      {
        id: 'a1_vend_free_kartofel_nugget',
        label: '[Kartofel-Bank] Wbij elektrody w darmowego przydziałowego nuggetsa.',
        sublabel: 'Ścieżka „Julka” · Próba zasilenia pendrive’a nuggetsem z automatu',
        showIfFlag: 'kartofelFound',
        hideIfFlag: 'kartofelCharged',
        // One shock is enough to learn that polymer nuggets don't conduct.
        hideIfFlags: ['kartofelNuggetTried'],
        nextNodeId: 'kartofel_nugget_fail',
        effects: {
          hepDelta: -5,
          visualFx: 'shock_glitch',
          flags: { kartofelNuggetTried: true },
          toast: 'ERROR: 98% POLYMERS DETECTED · Małe zwarcie (-5% HEP)',
        },
      },
      {
        id: 'a1_vend_free_close',
        label: 'Odejdź od automatu.',
        showIfFlag: 'kartofelFound',
        hideIfFlag: 'kartofelCharged',
      },
    ],
  },
  act1_vending_after_smashed: {
    id: 'act1_vending_after_smashed',
    speaker: 'fagatka',
    text: 'Wypatroszony wrak automatu posypuje korytarz pomarańczowymi iskrami. Swoje już z niego wyciągnąłem.',
    choices: [
      {
        id: 'a1_vend_smashed_kartofel_nugget',
        label: '[Kartofel-Bank] Wbij elektrody w leżącego na podłodze przydziałowego nuggetsa.',
        sublabel: 'Ścieżka „Julka” · Próba zasilenia pendrive’a syntetycznym nuggetsem',
        showIfFlag: 'kartofelFound',
        hideIfFlag: 'kartofelCharged',
        // One shock is enough to learn that polymer nuggets don't conduct.
        hideIfFlags: ['kartofelNuggetTried'],
        nextNodeId: 'kartofel_nugget_fail',
        effects: {
          hepDelta: -5,
          visualFx: 'shock_glitch',
          flags: { kartofelNuggetTried: true },
          toast: 'ERROR: 98% POLYMERS DETECTED · Małe zwarcie (-5% HEP)',
        },
      },
      {
        id: 'a1_vend_smashed_close',
        label: 'Zostaw wrak w spokoju.',
        showIfFlag: 'kartofelFound',
        hideIfFlag: 'kartofelCharged',
      },
    ],
  },

  // =========================================================================
  // KORYTARZ POZIOMU -2 (3D) — SĄSIAD Z CELI 4B (ROZGAŁĘZIONA SCENA)
  // =========================================================================
  act1_neighbor: {
    id: 'act1_neighbor',
    speaker: 'sasiad',
    stageNote: 'Stoi pod drzwiami 4B w czarnej skórzanej kurtce, z czerwonym wizjerem na oku i papierosem w ustach',
    text: 'Zrozum swoje wnętrze, a zhakujesz system... Oddech... Harmonia... Sektor Alfa uczy nas spokoju...',
    passiveChecks: [
      {
        id: 'p_neighbor_cwa',
        stat: 'cwaniactwo',
        difficulty: 9,
        text: 'Przyjrzyj się modułowi przy czerwonym wizjerze — ma dolutowany mikronadajnik podprogowy Sektora Alfa. A z kieszeni jego czarnej skórzanej kurtki wystaje żółta karta z kodem serwisowym piwnicy.',
        xpReward: 20,
      },
    ],
    choices: [
      {
        id: 'a1_neigh_wake',
        label: '[Wyrwij go z transu] „Stary, tynk leci ci na łeb, a Kondzio trzepie na tobie kasę. Zdejmij te słuchawki i pogadaj jak człowiek.”',
        sublabel: 'Biały Test GADANE · Zdejmuje słuchawki w 3D + daje hasło do piwnicy (+2 do testów routera)',
        skillCheck: {
          id: 'gadane:neighbor_wake',
          stat: 'gadane',
          difficulty: 9,
          kind: 'white',
          modifiers: [
            {
              flag: 'vendingState',
              equals: 'hacked_free',
              bonus: 2,
              label: 'Automat w trybie FREE MODE',
            },
            {
              flag: 'vendingState',
              equals: 'smashed',
              bonus: -1,
              label: 'Zdemolowałeś automat',
            },
          ],
          successNodeId: 'act1_neighbor_wake_win',
          failureNodeId: 'act1_neighbor_wake_fail',
          successEffects: {
            flags: {
              talkedNeighbor: true,
              neighborState: 'awakened',
              hasBasementPassword: true,
            },
            xp: 35,
            addItem: {
              id: 'basement_pass',
              name: 'Karta Serwisowa Piwnicy od Sąsiada 4B',
              description: 'Zawiera schemat styków routera (+2 do testów w piwnicy).',
              category: 'quest',
            },
            addJournal: {
              id: 'entry_neighbor_awake',
              title: 'Przebudzony Sąsiad z 4B',
              body: 'Wyrwałeś sąsiada z transu podcastów Kondzia. Zostawił słuchawki na ziemi i dał Ci kartę serwisową do piwnicy.',
              act: 1,
            },
            toast: 'Sąsiad 4B obudzony! Zdobyto Kartę Serwisową Piwnicy',
          },
          failureEffects: {
            flags: { talkedNeighbor: true },
            xp: 15,
          },
        },
      },
      {
        id: 'a1_neigh_reprog',
        label: '[Przeprogramuj częstotliwość słuchawek] Podmień podcast Kondzia na surowe archiwum Flagera.',
        sublabel: 'Czerwony Test CWANIACTWO · Zmienia kolor słuchawek 3D na cyjan + +30 K',
        skillCheck: {
          id: 'cwaniactwo:neighbor_reprogram',
          stat: 'cwaniactwo',
          difficulty: 9,
          kind: 'red',
          successNodeId: 'act1_neighbor_reprog_win',
          failureNodeId: 'act1_neighbor_reprog_fail',
          successEffects: {
            flags: {
              talkedNeighbor: true,
              neighborState: 'reprogrammed',
              hasBasementPassword: true,
            },
            stats: { kredyty: 30 },
            xp: 35,
            addItem: {
              id: 'basement_pass',
              name: 'Karta Serwisowa Piwnicy od Sąsiada 4B',
              description: 'Zawiera schemat styków routera (+2 do testów w piwnicy).',
              category: 'quest',
            },
            toast: 'Przeprogramowano słuchawki Sąsiada! +30 K + Karta Serwisowa',
          },
          failureEffects: {
            flags: { talkedNeighbor: true },
            xp: 15,
          },
        },
      },
      {
        id: 'a1_neigh_pionizuj',
        label: '[Spionizuj go jak Flager] „Wstawaj, brudasie! Zaraz ci odetnę tlen w celi jak nie oddasz klucza!”',
        sublabel: 'Czerwony Test ANTY-JULEK · Sąsiad ucieka ze sceny 3D + +1 AUTONOMIA',
        assertive: true,
        skillCheck: {
          id: 'antyJulek:neighbor_pionizuj',
          stat: 'antyJulek',
          difficulty: 9,
          kind: 'red',
          successNodeId: 'act1_neighbor_fled_win',
          failureNodeId: 'act1_neighbor_wake_fail',
          successEffects: {
            flags: {
              talkedNeighbor: true,
              neighborState: 'fled',
              hasBasementPassword: true,
            },
            stats: { autonomia: 1 },
            xp: 35,
            addItem: {
              id: 'basement_pass',
              name: 'Karta Serwisowa Piwnicy od Sąsiada 4B',
              description: 'Zawiera schemat styków routera (+2 do testów w piwnicy).',
              category: 'quest',
            },
            addJournal: {
              id: 'entry_neighbor_fled',
              title: 'Sąsiad 4B spionizowany',
              body: 'Krzyknąłeś na sąsiada w stylu Flagera. Uciekł do celi, zostawiając na macie porzuconą kartę serwisową do piwnicy.',
              act: 1,
            },
            toast: 'Sąsiad uciekł do celi! +1 AUTONOMIA + Karta Serwisowa',
          },
          failureEffects: {
            flags: { talkedNeighbor: true },
            stats: { antyJulek: -1 },
            xp: 15,
          },
        },
      },
      {
        id: 'a1_neigh_ignore',
        label: 'Omiń go szerokim łukiem.',
        sublabel: 'Bez zmian',
        nextNodeId: 'act1_neighbor_fagatka',
      },
    ],
  },
  act1_neighbor_wake_win: {
    id: 'act1_neighbor_wake_win',
    gestures: [{ gesture: 'frustrated', onText: 'Głowa mnie pęka' }],
    speaker: 'sasiad',
    stageNote: 'Mruga oczami, powoli zdejmuje świecące słuchawki i kładzie je obok maty',
    text: 'Czekaj... jak długo ja tu siedziałem? Głowa mnie pęka. Słuchaj, pracowałem kiedyś przy kablach w piwnicy. Masz moją kartę serwisową ze schematem — i powiedz temu całemu Kondziowi, jeśli go kiedyś spotkasz, że kończę z jego sektą.',
  },
  act1_neighbor_wake_fail: {
    id: 'act1_neighbor_wake_fail',
    gestures: [{ gesture: 'open_hands', onText: 'Oddychaj' }],
    speaker: 'sasiad',
    stageNote: 'Uśmiecha się nieobecnie, pogłaśniając słuchawki',
    text: 'Twoja złość to tylko wysoki ping duszy, bracie... Oddychaj z Sektorem Alfa...',
  },
  act1_neighbor_reprog_win: {
    id: 'act1_neighbor_reprog_win',
    gestures: [{ gesture: 'agree', onText: 'mocny przekaz' }],
    speaker: 'sasiad',
    stageNote: 'Diody na słuchawkach przeskakują z fioletu na ostry cyjan. Sąsiad prostuje plecy jak struna.',
    text: '„Nie bądź jak Julek... Julek to stan umysłu...” Kurde, ale mocny przekaz! Masz tu trzydzieści kredytów za kalibrację kanału i mój stary schemat routera z piwnicy!',
  },
  act1_neighbor_reprog_fail: {
    id: 'act1_neighbor_reprog_fail',
    speaker: 'fagatka',
    text: 'Zabezpieczone parowaniem Bluetooth 9. Nie udało się podmienić strumienia zanim odwrócił głowę.',
  },
  act1_neighbor_fled_win: {
    id: 'act1_neighbor_fled_win',
    speaker: 'sasiad',
    stageNote: 'Zrywa się z krzykiem i zamyka za sobą pancerne drzwi celi 4B. Na pustej macie zostaje żółta karta.',
    text: 'Jezu, tylko nie odcinaj tlenu!! Bierz kartę serwisową i daj mi spokój!!',
  },
  act1_neighbor_fagatka: {
    id: 'act1_neighbor_fagatka',
    speaker: 'fagatka',
    text: 'Znowu medytuje do podcastów Kondzia. Sektor -2 się sypie, tynk leci na głowę, a typ szuka czakry między rurami od ścieków.',
    effects: {
      flags: { talkedNeighbor: true },
      addJournal: {
        id: 'entry_kondzio_podcasts',
        title: 'Sąsiad z Celi 4B',
        body: 'Sąsiad słucha w kółko podcastów Kondzia z Sektora Alfa o „cyfrowej harmonii”. Wygląda na kompletnie odklejonego.',
        act: 1,
      },
    },
  },
  act1_neighbor_after_awake: {
    id: 'act1_neighbor_after_awake',
    speaker: 'sasiad',
    stageNote: 'Mruga nerwowo lewym okiem — w jego czerwonym wizjerze co chwilę miga jaskrawy baner reklamowy',
    text: 'Dzięki za kubeł zimnej wody, Fagatka. Słuchawki leżą wyłączone, ale ten cholerny wizjer dalej mi sypie prosto w oko chwilówkami z Sektora Alfa! I jeszcze jeden martwy piksel mruga dokładnie na środku.',
    toneVariants: [
      {
        requireFlags: { vendingState: 'hacked_free' },
        stageNote: 'Uśmiecha się z ulgą, zerkając w stronę automatu, choć lewe oko wciąż mu drga od banerów',
        text: 'Widziałem, co zrobiłeś z automatem — w końcu normalny chłop na tym piętrze! Tylko ten pieprzony wizjer dalej mi pcha w oko chwilówki z Sektora Alfa i jakiś martwy piksel mi mruga centralnie przed nosem.',
      },
      {
        requireFlags: { vendingState: 'smashed' },
        stageNote: 'Zerka nerwowo w stronę rozbitego automatu i cofa się pół kroku pod drzwi 4B',
        text: 'Słuchawki wyłączyłem, ale po tym, jak rozwaliłeś automat, to się trochę boję ciebie o coś prosić... Ten wizjer dalej mi sypie w oko chwilówkami Sektora Alfa, a czerwony piksel nie daje nawet zasnąć.',
      },
    ],
    choices: [
      {
        id: 'redpixel_start_awake',
        label: '„Pokaż ten wizjer. Wytnę ci ten adware bez resetowania pamięci.”',
        sublabel: 'Zadanie poboczne: Czerwony Piksel · Korytarz / Ulica / Piwnica',
        nextNodeId: 'redpixel_intro',
        effects: {
          flags: { redPixelQuestStarted: true },
          xp: 15,
          addJournal: {
            id: 'entry_redpixel_start',
            title: 'Czerwony Piksel Sąsiada 4B',
            body: 'Wizjer optyczny Sąsiada 4B ma zacięty moduł adware Sektora Alfa. Możesz poszukać opornika 470 Ω w e-odpadach na Ulicy, zgrać plik hosts.alfablok ze skrzynki sieciowej / routera w Piwnicy albo załatwić sprawę od ręki.',
            act: 1,
          },
          toast: 'Nowe zadanie poboczne: Czerwony Piksel Sąsiada 4B',
        },
      },
      {
        id: 'redpixel_later_awake',
        label: '„Trzymaj się, wrócę z narzędziami jak ogarnę swoje sprawy.”',
      },
    ],
  },
  act1_neighbor_after_reprog: {
    id: 'act1_neighbor_after_reprog',
    speaker: 'sasiad',
    stageNote: 'Stoi wyprostowany jak struna, ale co 15 sekund krzywi się od czerwonego błysku w wizjerze',
    text: '„Wstawaj, brudasie, hajs się sam nie zrobi...” Kurde, ta nowa mantra stawia do pionu! Tylko wizjer dostał od niej czkawki — Sektor Alfa dalej mi wciska w oko chwilówki i jakiś czerwony piksel mruga bez przerwy.',
    choices: [
      {
        id: 'redpixel_start_reprog',
        label: '„Daj, ogarnę ci ten wizjer zanim dostaniesz oczopląsu.”',
        sublabel: 'Zadanie poboczne: Czerwony Piksel · Korytarz / Ulica / Piwnica',
        nextNodeId: 'redpixel_intro',
        effects: {
          flags: { redPixelQuestStarted: true },
          xp: 15,
          addJournal: {
            id: 'entry_redpixel_start',
            title: 'Czerwony Piksel Sąsiada 4B',
            body: 'Wizjer optyczny Sąsiada 4B ma zacięty moduł adware Sektora Alfa. Możesz poszukać opornika 470 Ω w e-odpadach na Ulicy, zgrać plik hosts.alfablok ze skrzynki sieciowej / routera w Piwnicy albo załatwić sprawę od ręki.',
            act: 1,
          },
          toast: 'Nowe zadanie poboczne: Czerwony Piksel Sąsiada 4B',
        },
      },
      {
        id: 'redpixel_later_reprog',
        label: '„Mrugaj w rytm mantry, wrócę później.”',
      },
    ],
  },
  act1_neighbor_after_fled: {
    id: 'act1_neighbor_after_fled',
    speaker: 'fagatka',
    text: 'Pusta mata po Sąsiedzie 4B i pomięta kartka z napisem „Wyszłem po spokój, nie pukać”. Flager byłby ze mnie dumny.',
  },

  // =========================================================================
  // ZADANIE POBOCZNE (AKT I/II): „CZERWONY PIKSEL SĄSIADA 4B”
  // =========================================================================
  redpixel_intro: {
    id: 'redpixel_intro',
    speaker: 'sasiad',
    stageNote: 'Zsuwa na sekundę krawędź wizjera — na bocznej obudowie widać dolutowany miniaturowy chip Sektora Alfa',
    text: 'Byle tylko nie skasować mi kalibracji z 2024 roku, bo znowu będę widział korytarz w 240p. Jak wyciągniesz czysty filtr `hosts.alfablok` z routera w piwnicy albo ze skrzynki na ulicy, to wgrasz mi łatkę bez cięcia. Albo znajdź opornik 470 Ω w tych workach z elektrośmieciami na górze i utnij temu cholerstwu prąd.',
    nextNodeId: 'redpixel_hub',
  },
  redpixel_hub: {
    id: 'redpixel_hub',
    speaker: 'sasiad',
    stageNote: 'Czerwona dioda wizjera mruga nerwowo w rytmie korporacyjnego dżingla „KREDYT-TLEN 0%”',
    text: 'I jak, Fagatka? Znalazłeś coś na ten czerwony piksel i reklamy Sektora Alfa, czy robimy to na żywioł?',
    toneVariants: [
      {
        tiers: ['hostile', 'tense'],
        stageNote: 'Trzyma rękę blisko oprawki wizjera, jakby obawiał się, że zaraz mu go wyrwiesz',
        text: 'Tylko ostrożnie z łapami, dobra? Masz w ogóle jakiś konkret na ten adware, czy chcesz mi to załatwić tak jak ten automat?',
      },
      {
        tiers: ['warm', 'trusted'],
        stageNote: 'Wyciąga z kieszeni paczkę szlugów i patrzy na ciebie z wyraźną nadzieją',
        text: 'No, nareszcie! Masz już ten filtr albo opornik, czy lecimy na żywioł? W twoich rękach to chociaż wiem, że nie oślepnę.',
      },
    ],
    choices: [
      {
        id: 'redpixel_try_dns',
        label: '„Dawaj port diagnostyczny — wrzucę ci czysty filtr DNS i wytnę domenę Sektora Alfa.”',
        sublabel: 'Biały Test SKRYPTY (ST 9) · +2 z plikiem hosts.alfablok',
        skillCheck: {
          id: 'skrypty:redpixel_dns',
          stat: 'skrypty',
          difficulty: 9,
          kind: 'white',
          modifiers: [
            {
              flag: 'redPixelHostsDumped',
              bonus: 2,
              label: 'Plik hosts.alfablok w ekwipunku',
            },
          ],
          successNodeId: 'redpixel_dns_win',
          failureNodeId: 'redpixel_dns_fail',
          successEffects: {
            flags: {
              redPixelOutcome: 'patched_dns',
              redPixelCompleted: true,
            },
            stats: { kredyty: 45 },
            xp: 45,
            addItem: {
              id: 'mocne_2031',
              name: 'Paczka „Mocnych 2031”',
              description: 'Ostatnia nieskażona paczka analogowych szlugów z zapasu Sąsiada 4B.',
              category: 'quest',
            },
            addJournal: {
              id: 'entry_redpixel_done',
              title: 'Czerwony Piksel — Czysty Patch DNS',
              body: 'Wgrałeś do wizjera Sąsiada 4B czysty filtr DNS. Reklamy zniknęły, optyka świeci na spokojną zieleń, a Sąsiad odpalił 45 K i paczkę „Mocnych 2031”.',
              act: 1,
            },
            toast: 'Czerwony Piksel ukończony! +45 K, +45 XP i Paczka „Mocnych 2031”',
          },
          failureEffects: {
            xp: 15,
            toast: 'Adware zresetował port USB — spróbuj zdobyć hosts.alfablok!',
          },
        },
      },
      {
        id: 'redpixel_try_solder',
        label: '„Nie ruszaj łbem — wylutuję ci ten chip adware na żywo i zepnę zasilanie opornikiem.”',
        sublabel: 'Biały Test LUTOWNICA (ST 9) · +2 z Opornikiem 470 Ω z e-odpadów',
        skillCheck: {
          id: 'lutownica:redpixel_solder',
          stat: 'lutownica',
          difficulty: 9,
          kind: 'white',
          modifiers: [
            {
              flag: 'redPixelResistorFound',
              bonus: 2,
              label: 'Opornik 470 Ω z e-odpadów',
            },
          ],
          successNodeId: 'redpixel_solder_win',
          failureNodeId: 'redpixel_solder_fail',
          successEffects: {
            flags: {
              redPixelOutcome: 'soldered_clean',
              redPixelCompleted: true,
            },
            xp: 45,
            addItem: {
              id: 'alfa_beacon_chip',
              name: 'Moduł Nadajnika Sektora Alfa',
              description: 'Wylutowany z wizjera Sąsiada 4B dowód na nielegalny spam podprogowy Kondzia (+2 do negocjacji 70/30 w Akcie II).',
              category: 'quest',
            },
            addJournal: {
              id: 'entry_redpixel_done',
              title: 'Czerwony Piksel — Wylutowany Nadajnik',
              body: 'Czystym lutem wyciąłeś z wizjera Sąsiada 4B moduł adware Sektora Alfa. Zatrzymałeś chip jako twardy dowód przeciwko Kondziowi.',
              act: 1,
            },
            toast: 'Czerwony Piksel ukończony! Zdobyto Moduł Nadajnika Sektora Alfa (+45 XP)',
          },
          failureEffects: {
            xp: 15,
            visualFx: 'shock_glitch',
            toast: 'Mała iskra na płytce wizjera — zdobądź Opornik 470 Ω z e-odpadów!',
          },
        },
      },
      {
        id: 'redpixel_try_hijack',
        label: '„Daj na sekundę, przełączę kanał…” (Podmień reklamy na promo swojego kanału)',
        sublabel: 'Czerwony Test CWANIACTWO (ST 9) · +60 K + fioletowy wizjer 3D',
        hideIfFlag: 'redPixelHijackFailed',
        skillCheck: {
          id: 'cwaniactwo:redpixel_hijack',
          stat: 'cwaniactwo',
          difficulty: 9,
          kind: 'red',
          successNodeId: 'redpixel_hijack_win',
          failureNodeId: 'redpixel_hijack_fail',
          successEffects: {
            flags: {
              redPixelOutcome: 'hijacked_ads',
              redPixelCompleted: true,
            },
            stats: { kredyty: 60 },
            xp: 35,
            addJournal: {
              id: 'entry_redpixel_done',
              title: 'Czerwony Piksel — Przejęcie Reklam',
              body: 'Podmieniłeś w wizjerze Sąsiada 4B spam Sektora Alfa na własną autopromocję streamu i skasowałeś 60 K „za serwis”.',
              act: 1,
            },
            toast: 'Ad-Hijack udany! +60 K i +35 XP',
          },
          failureEffects: {
            flags: { redPixelHijackFailed: true },
            xp: 15,
            toast: 'Sąsiad wyczuł przekręt — ta opcja jest spalona!',
          },
        },
      },
      {
        id: 'redpixel_try_tape',
        label: '[Czarna taśma izolacyjna] „Przestań jęczeć — zaklejamy diodę i wracasz do pionu.”',
        sublabel: 'Czerwony Test ANTY-JULEK (ST 9) · +1 AUTONOMIA + przygaszony wizjer 3D',
        assertive: true,
        skillCheck: {
          id: 'antyJulek:redpixel_tape',
          stat: 'antyJulek',
          difficulty: 9,
          kind: 'red',
          successNodeId: 'redpixel_tape_win',
          failureNodeId: 'redpixel_tape_fail',
          successEffects: {
            flags: {
              redPixelOutcome: 'taped_over',
              redPixelCompleted: true,
            },
            stats: { autonomia: 1 },
            xp: 30,
            addJournal: {
              id: 'entry_redpixel_done',
              title: 'Czerwony Piksel — Terapia Taśmą',
              body: 'Zakleiłeś martwy piksel Sąsiada czarną taśmą izolacyjną i krótko wyjaśniłeś mu, że najpierw pion, potem gadżety.',
              act: 1,
            },
            toast: 'Problem rozwiązany po staremu! +1 AUTONOMIA i +30 XP',
          },
          failureEffects: {
            xp: 15,
            stats: { gadane: -1 },
          },
        },
      },
      {
        id: 'redpixel_hub_exit',
        label: '„Wrócę, jak znajdę części na Ulicy albo w Piwnicy.”',
      },
    ],
  },
  redpixel_dns_win: {
    id: 'redpixel_dns_win',
    gestures: [{ gesture: 'agree', onText: 'Zero banerów' }],
    speaker: 'sasiad',
    stageNote: 'Czerwona poświata wizjera przechodzi w kojącą, czystą zieleń. Sąsiad wypuszcza długi obłok dymu.',
    text: 'O kurczę... Cisza! Zero banerów, zero chwilówek, nawet martwy piksel zgasł! Jesteś magik, Fagatka. Łap czterdzieści pięć kredytów i ostatnią paczkę analogowych „Mocnych 2031” — jeszcze ci się przydadzą.',
  },
  redpixel_dns_fail: {
    id: 'redpixel_dns_fail',
    gestures: [{ gesture: 'frustrated', onText: 'Wyskoczył' }],
    speaker: 'sasiad',
    stageNote: 'Z wizjera rozlega się 8-bitowy dżingiel reklamowy o 200% głośności',
    text: 'Ała! Wyskoczył mi na całe oko kupon na sojowe nuggetsy! Bez czystego pliku `hosts.alfablok` z Piwnicy albo skrzynki na Ulicy ten firewall Sektora Alfa nas nie puści.',
  },
  redpixel_solder_win: {
    id: 'redpixel_solder_win',
    speaker: 'sasiad',
    stageNote: 'Kłębek dymu z kalafonii, delikatne kliknięcie — wizjer zapala się ciepłym, stabilnym bursztynem',
    text: 'Czysta robota! Nawet nie poczułem gorąca, a ten syf wreszcie zniknął z siatkówki. A ten wylutowany chip weź sobie na pamiątkę — na obudowie ma numer seryjny Sektora Alfa. Kondzio na bank nie chciałby, żeby ktoś go pokazał na głos.',
  },
  redpixel_solder_fail: {
    id: 'redpixel_solder_fail',
    speaker: 'fagatka',
    text: 'Iskra przeskoczyła po obudowie wizjera! Bez porządnego opornika 470 Ω z worków e-odpadów na Ulicy spalę mu całą optykę.',
  },
  redpixel_hijack_win: {
    id: 'redpixel_hijack_win',
    speaker: 'sasiad',
    stageNote: 'Wizjer rozbłyska neonowym fioletem z przewijającym się napisem „STREAM FAGATKI 20:00 — WBIJAJ!”',
    text: 'Eee... nie ma już chwilówek, ale dlaczego w rogu oka lata mi reklama twojego kanału? Dobra, przynajmniej nie miga na czerwono. Masz tu sześćdziesiąt kredytów za fatygę, cwaniaku.',
  },
  redpixel_hijack_fail: {
    id: 'redpixel_hijack_fail',
    gestures: [{ gesture: 'deny', onText: 'O nie' }],
    speaker: 'sasiad',
    stageNote: 'Patrzy podejrzliwie znad oprawki wizjera',
    text: 'Ej, widzę w logu, że próbujesz mi wkleić link do swojego kanału! O nie, na taki „serwis” się nie piszę. Zrób to porządnie albo wcale.',
  },
  redpixel_tape_win: {
    id: 'redpixel_tape_win',
    speaker: 'sasiad',
    stageNote: 'Czarny pasek taśmy izolacyjnej równo przykrywa dolną krawędź wizjera. Światło wyraźnie przygasa.',
    text: 'No... w sumie nic już nie mruga. Kąt widzenia spadł o trzydzieści procent, ale przynajmniej mam spokój w głowie. Dzięki za twardy reset, Fagatka.',
  },
  redpixel_tape_fail: {
    id: 'redpixel_tape_fail',
    speaker: 'sasiad',
    text: 'Spokojnie z tą taśmą! Jeszcze mi rzęsy wyrwiesz! Przyjdź z lutownicą albo kablem, jak człowiek.',
  },
  redpixel_after_done: {
    id: 'redpixel_after_done',
    speaker: 'sasiad',
    text: 'Wizjer śmiga bez ani jednego spamu od Sektora Alfa. Jak kiedyś będziesz potrzebować wsparcia na korytarzu Poziomu -2, mów śmiało, Fagatka.',
    toneVariants: [
      {
        requireFlags: { redPixelOutcome: 'hijacked_ads' },
        stageNote: 'W fioletowej poświacie wizjera powoli przesuwa się napis „STREAM FAGATKI 20:00”',
        text: 'Spamu od korpo już nie ma, fakt, ale twój baner lata mi po lewym oku jak mucha. Dobrze, że chociaż zapłaciłem raz, cwaniaku — więcej tu przy moim wizjerze nie grzeb.',
      },
      {
        requireFlags: { redPixelOutcome: 'taped_over' },
        stageNote: 'Przekrzywia głowę, żeby spojrzeć na ciebie ponad paskiem czarnej taśmy izolacyjnej',
        text: 'No cóż... pół korytarza mam w ciemnościach, ale przynajmniej nic mi po głowie nie miga. Taśma izolacyjna trzyma mocniej niż obietnice Sektora Alfa.',
      },
      {
        tiers: ['trusted'],
        stageNote: 'Kiwa głową z wyraźną wdzięcznością i wyciąga papierosa',
        text: 'Obraz jak żyleta, zero chwilówek, zero szumu. Jakby na tym piętrze kiedykolwiek było gorąco — drzwi 4B masz zawsze otwarte, Fagatka. Swój chłop jesteś.',
      },
    ],
  },
  redpixel_router_hosts: {
    id: 'redpixel_router_hosts',
    speaker: 'system',
    stageNote: 'Router działa stabilnie · W buforze diagnostycznym miga lista czarnych domen Sektora Alfa',
    text: 'WĘZEŁ KOMUNIKACYJNY POZIOMU -2 // STATUS: ONLINE. Zauważasz w tablicy routingu gotową listę filtrów reklamowych Sektora Alfa — idealną do oczyszczenia wizjera Sąsiada 4B.',
    choices: [
      {
        id: 'redpixel_router_dump',
        label: '[Czerwony Piksel] Zgraj plik `hosts.alfablok` na przenośną pamięć.',
        sublabel: 'Daje +2 do testu SKRYPTY u Sąsiada 4B',
        effects: {
          flags: { redPixelHostsDumped: true },
          xp: 15,
          addItem: {
            id: 'hosts_alfablok',
            name: 'Plik `hosts.alfablok`',
            description: 'Lokalna lista blokowania serwerów adware Sektora Alfa (+2 do testu Skrypty w wizjerze 4B).',
            category: 'quest',
          },
          toast: 'Zgrano plik hosts.alfablok! Wróć do Sąsiada 4B',
        },
      },
      {
        id: 'redpixel_router_leave',
        label: 'Zostaw router w spokoju.',
      },
    ],
  },

  // =========================================================================
  // PIWNICA CYBERBLOKU 4 (3D) — ROUTER + NIELEGALNA KOPARKA KRYPTO
  // =========================================================================
  act1_router_prep: {
    id: 'act1_router_prep',
    speaker: 'system',
    stageNote: 'Skrzynka rozdzielcza wygląda jak spaghetti po brutalnej wojnie domowej. Obok leży rozbity dron transportowy.',
    text: 'WĘZEŁ KOMUNIKACYJNY POZIOMU -2 // STATUS: ZERWANE ŁĄCZE. Dron transportowy z „nowym algorytmem od Witka” wbił się prosto w szafę, wyrywając kolorowe pętle światłowodów.',
    passiveChecks: [
      {
        id: 'p_basement_miner',
        stat: 'cwaniactwo',
        difficulty: 9,
        text: 'Zaraz... Jeden gruby czarny przewód zasilający w ogóle nie idzie do mieszkań! Wije się w prawy dolny róg piwnicy — ktoś podpiął na lewo koparkę krypto do naszego łącza!',
        unlockFlag: 'minerDiscovered',
        xpReward: 25,
      },
    ],
    choices: [
      {
        id: 'a1_r_minigame',
        label: '[Ręczne przepięcie światłowodu] Otwórz panel styków i podepnij 3 pary w tym spaghetti kabli.',
        sublabel: 'Minigra techniczna · Bez rzutu kośćmi',
        effects: {
          openModal: 'router_minigame',
        },
      },
      {
        id: 'a1_r_drone_salvage',
        label: '[Wykręć czarną skrzynkę z rozbitego drona] Sprawdź, czy to naprawdę „algorytm Witka” wbił go w światłowód.',
        sublabel: 'Biały Test LUTOWNICA · +40 K za części + +1 SKRYPTY z modułu nawigacji',
        hideIfFlag: 'droneInspected',
        skillCheck: {
          id: 'lutownica:drone_blackbox',
          stat: 'lutownica',
          difficulty: 8,
          kind: 'white',
          title: 'Rozbiórka rozbitego drona transportowego',
          successNodeId: 'act1_drone_salvage_win',
          failureNodeId: 'act1_drone_salvage_fail',
          successEffects: {
            flags: { droneInspected: true, rustTraceFound: true },
            stats: { kredyty: 40, skrypty: 1 },
            xp: 45,
            addItem: {
              id: 'drone_nav_chip',
              name: 'Czarna Skrzynka Drona (0xW1T3K)',
              description: 'Moduł telemetryczny drona, który celowo uderzył w światłowód Poziomu -2 (+1 SKRYPTY).',
              category: 'hardware',
            },
            toast: 'Wymontowano czarną skrzynkę drona! +40 K · +1 SKRYPTY',
          },
          failureEffects: {
            xp: 15,
            toast: 'Obudowa drona zakleszczona — podbij LUTOWNICĘ',
          },
        },
      },
      {
        id: 'a1_r_lut_bypass',
        label: '[Mostkowanie sprzętowe lutownicą] Zlutuj obejście na krótko poza uszkodzoną płytą.',
        sublabel: 'Biały Test LUTOWNICA · Natychmiastowa naprawa bez minigry + +45 XP',
        skillCheck: {
          id: 'lutownica:router_bypass',
          stat: 'lutownica',
          difficulty: 9,
          kind: 'white',
          modifiers: [
            {
              flag: 'hasBasementPassword',
              bonus: 2,
              label: 'Karta Serwisowa Sąsiada 4B',
            },
          ],
          successNodeId: 'act1_router_anomaly',
          failureNodeId: 'act1_router_bypass_fail',
          successEffects: {
            xp: 45,
            toast: 'Czyste obejście lutownicą! Światłowód spięty',
          },
          failureEffects: {
            xp: 15,
            toast: 'Nieudany lut — możesz użyć panelu ręcznego',
          },
        },
      },
      {
        id: 'a1_r_skr_trace',
        label: '[Zdalny reset firmware + zrzut pakietów] Przełącz trasowanie przez konsolę diagnostyczną.',
        sublabel: 'Biały Test SKRYPTY · Natychmiastowa naprawa + automatycznie odkrywa „Rdzawy ślad”',
        skillCheck: {
          id: 'skrypty:router_trace',
          stat: 'skrypty',
          difficulty: 9,
          kind: 'white',
          modifiers: [
            {
              flag: 'hasBasementPassword',
              bonus: 2,
              label: 'Karta Serwisowa Sąsiada 4B',
            },
          ],
          successNodeId: 'act1_router_done',
          failureNodeId: 'act1_router_bypass_fail',
          successEffects: {
            flags: { rustTraceFound: true },
            xp: 60,
            addJournal: {
              id: 'entry_rust_trace',
              title: 'Rdzawy ślad (ERR_0xW1T3K)',
              body: 'Podczas zdalnego resetu routera przechwyciłeś pełny zrzut samoreplikującego się rdzawego kodu 0xW1T3K.',
              act: 1,
            },
            toast: 'Skrypt przeszedł! Przechwycono „Rdzawy ślad”',
          },
          failureEffects: {
            xp: 15,
          },
        },
      },
      {
        id: 'a1_r_search_miner',
        label: '[Prześledź dziwne buczenie w piwnicy] Sprawdź, dokąd ucieka prąd ze skrzynki.',
        sublabel: 'Biały Test CWANIACTWO · Odkrywa ukrytą koparkę krypto w rogu piwnicy 3D',
        hideIfFlag: 'minerDiscovered',
        skillCheck: {
          id: 'cwaniactwo:basement_miner_find',
          stat: 'cwaniactwo',
          difficulty: 9,
          kind: 'white',
          successNodeId: 'act1_miner_found',
          failureNodeId: 'act1_miner_miss',
          successEffects: {
            flags: { minerDiscovered: true },
            xp: 30,
            toast: 'Odkryto nielegalną koparkę krypto 3D w rogu piwnicy!',
          },
          failureEffects: {
            xp: 10,
          },
        },
      },
    ],
  },
  act1_drone_salvage_win: {
    id: 'act1_drone_salvage_win',
    speaker: 'fagatka',
    stageNote: 'Podważasz przypaloną pokrywę drona — na kości pamięci pulsuje rdzawy ciąg 0xW1T3K',
    text: 'Miałem rację! Ten dron wcale nie stracił GPS-u. Ktoś nadpisał mu wektor lotu rdzawym nagłówkiem 0xW1T3K, żeby przywalił dokładnie w nasz światłowód. Kondensatory pójdą za 40 K, a koprocesor przyda się do skryptów.',
    nextNodeId: 'act1_router_prep',
  },
  act1_drone_salvage_fail: {
    id: 'act1_drone_salvage_fail',
    speaker: 'fagatka',
    text: 'Śruby w pancerzu drona stopiły się od uderzenia. Bez pewniejszej ręki z LUTOWNICĄ nie wyciągnę modułu w całości.',
    nextNodeId: 'act1_router_prep',
  },
  act1_router_bypass_fail: {
    id: 'act1_router_bypass_fail',
    speaker: 'fagatka',
    text: 'Styki są zbyt zaśniedziałe na szybki numer. Mogę po prostu otworzyć skrzynkę i spiąć kable ręcznie.',
  },
  act1_miner_found: {
    id: 'act1_miner_found',
    speaker: 'fagatka',
    stageNote: 'Za rurą ciepłowniczą w prawym rogu piwnicy rozbłyska rząd pomarańczowych diod GPU',
    text: 'No proszę! Ktoś podpiął w rogu piwnicy nielegalną koparkę krypto prosto pod światłowód naszego bloku. Dlatego ping tak skacze!',
  },
  act1_miner_miss: {
    id: 'act1_miner_miss',
    speaker: 'fagatka',
    text: 'Ciemno tu jak w dupie u Witka — sam szum rur. Może jak podbiję CWANIACTWO, wyłapię źródło tego brzęczenia.',
  },

  act1_miner: {
    id: 'act1_miner',
    speaker: 'system',
    stageNote: 'Otwarty stelaż z czterema gorącymi kartami GPU buczy w rogu piwnicy',
    text: 'NIELEGALNA KOPARKA KRYPTO (Węzeł Pasożytniczy). Ciągnie 40% pasma Poziomu -2 i podgrzewa kable.',
    choices: [
      {
        id: 'a1_miner_cut',
        label: '[Odetnij pasożyta lutownicą] Wypnij koparkę i wyczyść linię bloku.',
        sublabel: 'Biały Test LUTOWNICA · Koparka 3D gaśnie · Stałe -8 ms PING + +35 XP',
        skillCheck: {
          id: 'lutownica:miner_cut',
          stat: 'lutownica',
          difficulty: 9,
          kind: 'white',
          successNodeId: 'act1_miner_cut_win',
          failureNodeId: 'act1_miner_fail',
          successEffects: {
            flags: { minerState: 'cut' },
            stats: { ping: -8 },
            xp: 35,
            addJournal: {
              id: 'entry_miner_cut',
              title: 'Odcięta koparka w piwnicy',
              body: 'Wypiąłeś nielegalną koparkę krypto. Łącze odetchnęło (-8 ms PING), a piwnica ucichła.',
              act: 1,
            },
            toast: 'Koparka odcięta! -8 ms PING na stałe',
          },
          failureEffects: {
            xp: 15,
          },
        },
      },
      {
        id: 'a1_miner_hijack',
        label: '[Przepnij portfel wypłat na siebie] Zostaw koparkę włączoną, ale zgarnij jej urobek.',
        sublabel: 'Czerwony Test SKRYPTY · Diody 3D zmieniają kolor na cyjan · +60 K + +35 XP',
        skillCheck: {
          id: 'skrypty:miner_hijack',
          stat: 'skrypty',
          difficulty: 9,
          kind: 'red',
          successNodeId: 'act1_miner_hijack_win',
          failureNodeId: 'act1_miner_fail',
          successEffects: {
            flags: { minerState: 'hijacked' },
            stats: { kredyty: 60, autonomia: 1 },
            xp: 35,
            addJournal: {
              id: 'entry_miner_hijack',
              title: 'Przejęta koparka w piwnicy',
              body: 'Przepiąłeś cudzą koparkę na swój portfel (+60 K). Świeci teraz Twoim cyjanem.',
              act: 1,
            },
            toast: 'Przejęto koparkę! +60 Kredytów · +1 AUTONOMIA',
          },
          failureEffects: {
            xp: 15,
          },
        },
      },
      {
        id: 'a1_miner_leave',
        label: 'Na razie nie ruszaj koparki.',
        sublabel: 'Odejdź',
      },
    ],
  },
  act1_miner_cut_win: {
    id: 'act1_miner_cut_win',
    speaker: 'fagatka',
    stageNote: 'Wentylatory cichną, pomarańczowe diody gasną jedna po drugiej',
    text: 'Koniec darmowego prądu, cwaniaczku. Od razu czuć na linii, że opóźnienia spadły o osiem milisekund.',
  },
  act1_miner_hijack_win: {
    id: 'act1_miner_hijack_win',
    speaker: 'fagatka',
    stageNote: 'Diody koparki przeskakują na błękitny cyjan — portfel implantowy pika potwierdzeniem przelewu',
    text: 'Sto trzydzieści kredytów z nieodebranego bufora. Kto znalazł, ten bierze — jak to mówi Flager, nigdy nie bądź jak Julek.',
  },
  act1_miner_fail: {
    id: 'act1_miner_fail',
    speaker: 'fagatka',
    text: 'Obudowa parzy w łapy, a skrypt odrzucił certyfikat. Trzeba tu wrócić lepiej przygotowanym.',
  },
  act1_miner_after_cut: {
    id: 'act1_miner_after_cut',
    speaker: 'fagatka',
    text: 'Zimny, martwy stelaż po lewej koparce. Przynajmniej już nie dławi naszego światłowodu.',
  },
  act1_miner_after_hijacked: {
    id: 'act1_miner_after_hijacked',
    speaker: 'fagatka',
    text: 'Moja własna cyjanowa koparka cicho mruczy w kącie piwnicy. Oby Flager nie sprawdził licznika za szybko.',
  },

  // After Router Minigame
  act1_router_anomaly: {
    id: 'act1_router_anomaly',
    speaker: 'system',
    stageNote: 'Na pół sekundy monitor routera zalewa rdzawy zrzut pamięci',
    text: 'ERR_0xW1T3K // SELF-REPLICATING PIXEL — Wykryto nienaturalną sygnaturę w nagłówkach pakietów. Zanim klikniesz główny przełącznik, możesz zbadać log.',
    passiveChecks: [
      {
        id: 'passive_router_anomaly_skrypty',
        stat: 'skrypty',
        difficulty: 8,
        text: 'Ten nagłówek nie jest śmieciem z predykcji. Sygnatura 0xW1T3K replikuje się sama — ktoś wkleił do pakietów żywy kod, a nie błąd transmisji. Zapisz offset, zanim Flager każe ci to zignorować.',
        xpReward: 10,
      },
    ],
    choices: [
      {
        id: 'a1_report_rust',
        label: '[Zgłoś anomalię] „Flager, logi tego routera wyglądają srodze dziwnie. W nagłówkach widzę rdzawy kod, jakby martwe piksele same się replikowały.”',
        sublabel: 'Wymaga SKRYPTY 2 · Odblokowuje wpis „Rdzawy ślad” + +35 XP',
        req: { stat: 'skrypty', min: 2, label: 'SKRYPTY' },
        effects: {
          flags: { rustTraceFound: true },
          xp: 35,
          addJournal: {
            id: 'entry_rust_trace',
            title: 'Rdzawy ślad (ERR_0xW1T3K)',
            body: 'W nagłówkach routera piwnicznego wykryto samoreplikujący się rdzawy kod z sygnaturą 0xW1T3K. Flager zbył temat.',
            act: 1,
          },
          toast: 'Dziennik: Odblokowano wpis „Rdzawy ślad”',
        },
        nextNodeId: 'act1_router_flager_ignore',
      },
      {
        id: 'a1_skip_rust',
        label: '[Zignoruj i kliknij przełącznik] Przełącz od razu na zapasowy światłowód.',
        sublabel: 'Szybkie zamknięcie zlecenia',
        nextNodeId: 'act1_router_done',
      },
    ],
  },
  act1_router_flager_ignore: {
    id: 'act1_router_flager_ignore',
    speaker: 'flager',
    text: 'Zignoruj to, pewnie śmieci z systemu predykcyjnego. Rób swoje i przełączaj światłowód.',
    nextNodeId: 'act1_router_done',
  },
  act1_router_done: {
    id: 'act1_router_done',
    speaker: 'fagatka',
    stageNote: 'Kontrolka zmienia kolor z czerwieni na zieleń. Dźwięk przywróconej sieci.',
    text: 'Ping zjechał tak nisko, że ten blok tego nie pamięta. Jestem geniuszem.',
    effects: {
      flags: { routerFixed: true, neoVintedUnlocked: true },
      stats: { ping: -48 },
      xp: 45,
    },
    nextNodeId: 'act1_flager_blik',
  },
  act1_flager_blik: {
    id: 'act1_flager_blik',
    speaker: 'flager',
    text: 'Jesteś cwelem, ale moim cwelem. Masz tu bliczka na szlugi. Tytuł przelewu: „szlugi i obladzanie”.',
    toneVariants: [
      {
        tiers: ['tense', 'hostile'],
        requireFlags: { talkedBackAct1: true },
        stageNote: 'Ton lodowaty, bez cienia żartu',
        text: 'Wreszcie. Po tym twoim porannym pyskowaniu myślałem, że zjarasz całą piwnicę. Masz bliczka na szlugi — i nie każ mi więcej czekać.',
      },
      {
        tiers: ['tense', 'hostile'],
        stageNote: 'Ton lodowaty, bez cienia żartu',
        text: 'Wreszcie. Już myślałem, że zjarasz całą piwnicę. Masz bliczka na szlugi — i nie każ mi więcej czekać.',
      },
      {
        tiers: ['warm', 'trusted'],
        requireFlags: { negotiatedHigherBlik: true },
        stageNote: 'W słuchawce słychać krótkie, niemal zadowolone prychnięcie',
        text: 'Dobra robota, młody. Drogo mnie kosztujesz, ale przynajmniej działa. Masz tu bliczka na szlugi razem z tą twoją premią nocną, tytuł jak zawsze: „szlugi i obladzanie”.',
      },
      {
        tiers: ['warm', 'trusted'],
        stageNote: 'W słuchawce słychać krótkie, niemal zadowolone prychnięcie',
        text: 'Dobra robota, młody — czysto i bez marudzenia. Może jeszcze będą z ciebie ludzie. Masz tu bliczka na szlugi, tytuł jak zawsze: „szlugi i obladzanie”.',
      },
    ],
    nextNodeId: 'act1_fagatka_ddr4_chat',
  },
  act1_fagatka_ddr4_chat: {
    id: 'act1_fagatka_ddr4_chat',
    speaker: 'fagatka',
    text: 'Dzięki. A tak w ogóle, mamy dzisiaj jakiś grupowy byznes? Znalazłem skrzynkę starych pamięci DDR4.',
    toneVariants: [
      {
        requireFlags: { collectedDdr4: false },
        text: 'Dzięki. A tak w ogóle, mamy dzisiaj jakiś grupowy byznes? W kapsule stoi karton ze starymi DDR4, jeszcze do niego nie zajrzałem.',
      },
    ],
    choices: [
      {
        id: 'a1_flager_press_secret',
        label: '„Zanim się rozłączysz — słyszałem, że znasz kogoś wysoko w Sektorze Alfa jeszcze z czasów YouTube. O kim ty milczysz?”',
        sublabel: 'Czerwony Test GADANE · Przyciśnij Flagera (+2 do negocjacji z Kondziem w Akcie II)',
        skillCheck: {
          id: 'gadane:flager_secret',
          stat: 'gadane',
          difficulty: 9,
          kind: 'red',
          modifiers: [
            {
              flag: 'rustTraceFound',
              bonus: 1,
              label: 'Znalazłeś Rdzawy ślad',
            },
          ],
          successNodeId: 'act1_flager_secret_win',
          failureNodeId: 'act1_flager_julek',
          successEffects: {
            flags: { flagerSecretKnown: true },
            xp: 45,
            addJournal: {
              id: 'entry_flager_secret',
              title: 'Tajemnica Flagera z 2023 roku',
              body: 'Flager wygadał się, że przed krachem handlował ruchem z Kondziem. Ta wiedza da Ci mocną kartę przetargową w Akcie II.',
              act: 1,
            },
            toast: 'Odkryto tajemnicę Flagera (+2 do negocjacji w Akcie II)!',
          },
          failureEffects: {
            xp: 15,
          },
        },
      },
      {
        id: 'a1_flager_normal_end',
        label: '„Dobra, wystawię je zaraz na Neo-Vinted i wbijam do lobby.”',
        sublabel: 'Kontynuuj bez drążenia',
        nextNodeId: 'act1_flager_julek',
      },
    ],
  },
  act1_flager_secret_win: {
    id: 'act1_flager_secret_win',
    speaker: 'flager',
    stageNote: 'Chwila ciszy i ciężkie westchnienie w mikrofon',
    text: 'Skąd ty... Dobra, młody, zamknij jadaczkę, ale powiem ci jedno: jak Kondzio kiedyś się odezwie, nie wierz w jego gadkę o „przypadkowym backdoorze”. W 2023 sam sprzedawał nasze dane pod ruch w Sektorze Alfa. Zapamiętaj to.',
    nextNodeId: 'act1_flager_julek',
  },
  act1_flager_julek: {
    id: 'act1_flager_julek',
    speaker: 'flager',
    text: 'Wystaw te DDR4 na Neo-Vinted, kolekcjonerzy kupią wszystko. Tylko nie rozwal tego hajsu od razu. Pamiętasz, co ustaliliśmy? Nigdy nie bądź jak Julek. Julek to stan umysłu.',
    toneVariants: [
      {
        requireFlags: { collectedDdr4: false },
        text: 'To zgarnij ten karton z kapsuły i wystaw te DDR4 na Neo-Vinted, kolekcjonerzy kupią wszystko. Tylko nie rozwal tego hajsu od razu. Pamiętasz, co ustaliliśmy? Nigdy nie bądź jak Julek. Julek to stan umysłu.',
      },
      {
        julkizacja: true,
        stageNote: 'Przez trzask łącza przebija szczera irytacja',
        text: 'Wystaw te DDR4 na Neo-Vinted i w końcu weź się w garść, bo gadasz dziś jak textbookowy Julek. Jedna wypłata i już widzę, jak przepalasz wszystko w pół godziny. Ogarnij łeb i wracaj do kapsuły.',
      },
      {
        tiers: ['warm', 'trusted'],
        text: 'Puść te DDR4 na Neo-Vinted — kolekcjonerzy zeżrą je z pocałowaniem ręki. Tylko pilnuj marży i nie rób z siebie Julka. Wbijaj do lobby, jak się ogarniesz.',
      },
    ],
    effects: {
      toast: 'Odblokowano Neo-Vinted w terminalu! Wróć do kapsuły i wbij do lobby PUBG.',
    },
  },

  // =========================================================================
  // AKT II: NIEPROSZONY GOŚĆ
  // =========================================================================
  act1_pubg_confirm: {
    id: 'act1_pubg_confirm',
    speaker: 'system',
    stageNote: 'Kursor wisi nad ikoną PUBG. Wentylator terminala cichnie, jakby na coś czekał.',
    text: 'Odpalenie PUBG zaczyna dłuższą scenę fabularną (Akt II), której nie da się przerwać w połowie. Otwarte wątki poczekają na ciebie po rozmowie — ale jeśli chcesz jeszcze coś domknąć, teraz jest dobry moment.',
    choices: [
      {
        id: 'a1_pubg_launch',
        label: 'Odpal PUBG.',
        sublabel: 'Rozpocznij Akt II',
        nextNodeId: 'act2_pubg_freeze',
      },
      {
        id: 'a1_pubg_wait',
        label: 'Jeszcze nie.',
        sublabel: 'Wróć do eksploracji',
      },
    ],
  },
  act2_pubg_freeze: {
    id: 'act2_pubg_freeze',
    speaker: 'system',
    stageNote: 'Na ekranie samolot transportowy PUBG... Nagle obraz zamarza. Całą kapsułę zalewa ostry, fioletowy impuls.',
    text: 'UTRACONO POŁĄCZENIE Z LOBBY // WYKRYTO ZEWNĘTRZNY PROTOKÓŁ HOLOGRAFICZNY [BACKDOOR: TWIERDZA_2022].',
    effects: {
      setAct: 2,
      flags: { kondzioArrived: true },
      openModal: null,
      xp: 35,
    },
    nextNodeId: 'act2_fagatka_lag',
  },
  act2_fagatka_lag: {
    id: 'act2_fagatka_lag',
    gestures: [{ gesture: 'look_around', onText: 'Kondzio' }],
    speaker: 'fagatka',
    stageNote: 'Powietrze na środku kapsuły faluje. Materializuje się sylwetka w garniturze z włókna węglowego.',
    text: 'Flager… To chyba nie jest zwykły lag. Kondzio?!',
    nextNodeId: 'act2_flager_shock',
  },
  act2_flager_shock: {
    id: 'act2_flager_shock',
    speaker: 'flager',
    stageNote: 'Głos napięty, w tle szybkie stukanie w klawiaturę',
    text: 'Ten Kondzio? Twój pierwszy szef od montowania filmów z Twierdzy Krzyżowiec na YouTube?',
    nextNodeId: 'act2_kondzio_1',
  },
  act2_kondzio_1: {
    id: 'act2_kondzio_1',
    speaker: 'kondzio',
    stageNote: 'Spokojnie, ignorując Flagera',
    text: 'Cześć, Fagatka. Dawno się nie widzieliśmy. Przejrzałem logi. Twoja dieta wciąż opiera się na bigosie i fajkach — a na korytarzu cisza. Grzeczny dzień, jak na ciebie.',
    toneVariants: [
      {
        requireFlags: { neighborState: 'awakened' },
        stageNote: 'Uśmiecha się miękko, choć w kąciku oka przemyka chłodna kalkulacja',
        text: 'Cześć, Fagatka. Dawno się nie widzieliśmy. Zauważyłem, że właśnie wylogowałeś mojego najwierniejszego słuchacza z celi 4B — niezły spadek retencji na jednym piętrze. Cóż, bigos i fajki nadal robią swoje.',
      },
      {
        requireFlags: { neighborState: 'reprogrammed' },
        stageNote: 'Unosi brew, jakby oglądał cudzy, całkiem zgrabny kod',
        text: 'Cześć, Fagatka. Dawno się nie widzieliśmy. Mój słuchacz z celi 4B od godziny nadaje na zupełnie innej częstotliwości. Ładna robota — choć wolałbym, żebyś przestrajał ludzi na moją falę, nie na swoją.',
      },
      {
        requireFlags: { neighborState: 'fled' },
        stageNote: 'Na moment przewija w powietrzu nagranie z kamery korytarza',
        text: 'Cześć, Fagatka. Dawno się nie widzieliśmy. Mój słuchacz z celi 4B wybiegł dziś na klatkę w samych skarpetach i do teraz nie wrócił. Logi mówią, że ostatnią osobą przy jego drzwiach byłeś ty.',
      },
      {
        requireFlags: { vendingState: 'smashed' },
        stageNote: 'Spokojnie, ignorując Flagera',
        text: 'Cześć, Fagatka. Dawno się nie widzieliśmy. Przejrzałem logi. Bigos, fajki — i rozbity automat z przydziałem na korytarzu. Spółdzielnia już liczy, komu dopisać szkodę.',
      },
      {
        requireFlags: { vendingState: 'alarmed' },
        stageNote: 'Spokojnie, ignorując Flagera',
        text: 'Cześć, Fagatka. Dawno się nie widzieliśmy. Przejrzałem logi. Automat na twoim korytarzu wył dziś alarmem przez kwadrans. Subtelność nigdy nie była twoją mocną stroną.',
      },
      {
        requireFlags: { vendingState: 'hacked_free' },
        stageNote: 'Spokojnie, ignorując Flagera',
        text: 'Cześć, Fagatka. Dawno się nie widzieliśmy. Przejrzałem logi. Automat na twoim korytarzu wydał dziś darmowy przydział i nikt nie wie dlaczego. Ja wiem.',
      },
    ],
    passiveChecks: [
      {
        id: 'p_kondzio_lie',
        stat: 'cwaniactwo',
        difficulty: 10,
        text: 'Spójrz na obramowanie jego hologramu: nie korzysta z żadnego „starego backdoora z 2022”. Wpiął się prosto przez sieć sąsiedzką bloku.',
        xpReward: 25,
      },
    ],
    nextNodeId: 'act2_fagatka_2',
  },
  act2_fagatka_2: {
    id: 'act2_fagatka_2',
    gestures: [{ gesture: 'question', onText: 'Co ty tu robisz' }],
    speaker: 'fagatka',
    text: 'Co ty tu robisz, Kondzio? Przecież ty jesteś teraz... no, wielki. Widziałem cię na bilbordach w Sektorze Alfa. Miliony subskrypcji. Mój sąsiad z celi obok medytuje do twoich podcastów.',
    toneVariants: [
      {
        requireFlags: { neighborState: 'awakened' },
        text: 'Co ty tu robisz, Kondzio? Przecież ty jesteś teraz... no, wielki. Widziałem cię na bilbordach w Sektorze Alfa. Mój sąsiad z celi obok medytował do twoich podcastów — dopóki go dziś nie obudziłem.',
      },
      {
        requireFlags: { neighborState: 'reprogrammed' },
        text: 'Co ty tu robisz, Kondzio? Przecież ty jesteś teraz... no, wielki. Widziałem cię na bilbordach w Sektorze Alfa. Mój sąsiad z celi obok słuchał twoich podcastów, zanim przestawiłem mu wizjer.',
      },
      {
        requireFlags: { neighborState: 'fled' },
        text: 'Co ty tu robisz, Kondzio? Przecież ty jesteś teraz... no, wielki. Widziałem cię na bilbordach w Sektorze Alfa. Mój sąsiad z celi obok medytował do twoich podcastów — dopóki nie uciekł z krzykiem na klatkę.',
      },
    ],
    nextNodeId: 'act2_kondzio_2',
  },
  act2_kondzio_2: {
    id: 'act2_kondzio_2',
    gestures: [{ gesture: 'fold_arms', onText: 'Moje zasięgi' }],
    speaker: 'kondzio',
    stageNote: 'Opiera się o niewidzialne biurko',
    text: 'I to jest właśnie problem. Moje zasięgi to bańka. Mówiłem ludziom: „Zrozum swoje wnętrze, a zhakujesz system”. W 2026 to działało. W 2031, kiedy żrą syntetyczne nuggetsy z przydziału, ta miękka gadka to przyklejanie plastra na odciętą rękę. Są zbyt otępiali od cyber-marazmu.',
    nextNodeId: 'act2_flager_2',
  },
  act2_flager_2: {
    id: 'act2_flager_2',
    speaker: 'flager',
    text: 'No i prawidłowo. Ludzie to debile. Jak ich nie kopniesz w dupę, to będą leżeć w kałuży i narzekać, że mokro. Do czego zmierzasz, Kondzio? Czas to kredyty.',
    passiveChecks: [
      {
        id: 'passive_flager_debile_antyjulek',
        stat: 'antyJulek',
        difficulty: 9,
        text: '„Ludzie to debile” — brutalne, ale znasz to z autopsji. Kiedyś leżałeś w kałuży i narzekałeś, że mokro, aż ktoś cię kopnął w dupę. Różnica między Julkiem a tobą to nie wrażliwość, tylko to, że wstałeś.',
        xpReward: 10,
      },
    ],
    nextNodeId: 'act2_kondzio_3',
  },
  act2_kondzio_3: {
    id: 'act2_kondzio_3',
    speaker: 'kondzio',
    text: 'Zostawiłem w kodzie Fagatki małego backdoora jeszcze za czasów Twierdzy. Śledzę was. Flager, twój styl to czysty, nieprzefiltrowany terror. Zero empatii, sto procent skuteczności. Jesteś jak cyfrowy wycior do lufy.',
    choices: [
      {
        id: 'a2_expose_backdoor',
        label: '„Gówno prawda z tym backdoorem z 2022. Podpiąłeś się przez sieć naszego korytarza — i dobrze wiem, jak handlowałeś ruchem z Sektorem Alfa!”',
        sublabel: 'Czerwony Test CWANIACTWO · Zdemaskuj kłamstwo Kondzia (+1 AUTONOMIA, +1 ANTY-JULEK)',
        skillCheck: {
          id: 'cwaniactwo:kondzio_expose',
          stat: 'cwaniactwo',
          difficulty: 11,
          kind: 'red',
          modifiers: [
            {
              flag: 'flagerSecretKnown',
              bonus: 2,
              label: 'Znasz tajemnicę Flagera z 2023',
            },
            {
              flag: 'neighborState',
              equals: 'awakened',
              bonus: 2,
              label: 'Obudziłeś Sąsiada 4B',
            },
          ],
          successNodeId: 'act2_kondzio_exposed_win',
          failureNodeId: 'act2_flager_3',
          successEffects: {
            flags: { kondzioExposed: true },
            stats: { autonomia: 1, antyJulek: 1 },
            xp: 65,
            toast: 'Zdemaskowano Kondzia! Hologram 3D niestabilny · +1 AUTONOMIA',
          },
          failureEffects: {
            xp: 20,
          },
        },
      },
      {
        id: 'a2_sniff_holo',
        label: '[Wszczep cichy sniffer pakietów] Podrzuć mikro-skrypt do jego wiązki holograficznej w trakcie rozmowy.',
        sublabel: 'Czerwony Test SKRYPTY (ST 11) · +1 SKRYPTY · +1 do renegocjacji kontraktu',
        skillCheck: {
          id: 'skrypty:kondzio_sniffer',
          stat: 'skrypty',
          difficulty: 11,
          kind: 'red',
          successNodeId: 'act2_kondzio_sniff_win',
          failureNodeId: 'act2_flager_3',
          successEffects: {
            flags: { kondzioSniffed: true },
            stats: { skrypty: 1 },
            xp: 60,
            toast: 'Sniffer aktywny na hologramie Kondzia! +1 SKRYPTY',
          },
          failureEffects: {
            xp: 20,
          },
        },
      },
      {
        id: 'a2_listen_quiet',
        label: 'Słuchaj dalej, co ma do zaoferowania.',
        sublabel: 'Kontynuuj rozmowę',
        nextNodeId: 'act2_flager_3',
      },
    ],
  },
  act2_kondzio_exposed_win: {
    id: 'act2_kondzio_exposed_win',
    gestures: [{ gesture: 'agree', onText: 'Masz rację' }],
    speaker: 'kondzio',
    stageNote: 'Sylwetka hologramu pęka na pomarańczowo-fioletowe paski zakłóceń. Jego gładki uśmiech znika.',
    text: 'Ostrożnie, Fagatka... Nie doceniłem, jak mocno wyostrzył ci się instynkt na tym Poziomie -2. Masz rację — użyłem przekaźników Sektora Alfa. Ale to tylko dowodzi, że potrafisz myśleć samodzielnie.',
    nextNodeId: 'act2_flager_3',
  },
  act2_kondzio_sniff_win: {
    id: 'act2_kondzio_sniff_win',
    speaker: 'system',
    stageNote: 'Cienki cyjanowy pierścień diagnostyczny zapala się cicho u podstawy hologramu Kondzia',
    text: 'SNIFFER PODPIĘTY // Przechwycono klucze szyfrujące transmisji Kondzia (+1 SKRYPTY). Hologram na ułamek sekundy łapie zakłócenie — Kondzio mruga, ale udaje, że nic się nie stało.',
    nextNodeId: 'act2_flager_3',
  },
  act2_flager_3: {
    id: 'act2_flager_3',
    speaker: 'flager',
    text: 'Bo to mój cwel, Kondzio. Słucha, zanim kupi. Gadaj, z czym przychodzisz.',
    toneVariants: [
      {
        tiers: ['warm', 'trusted'],
        stageNote: 'W głosie Flagera słychać rzadką nutę dumy',
        text: 'Bo to mój człowiek, Kondzio. Łeb ma na karku i nie łyka już pierwszego lepszego korpo-kitu.',
      },
      {
        tiers: ['hostile', 'tense'],
        requireFlags: { kondzioExposed: true },
        text: 'Pysk ma niewyparzony, fakt, ale przynajmniej nie śpi. Zostaw go i przejdź do konkretu.',
      },
      {
        requireFlags: { kondzioExposed: true },
        text: 'Bo to cwel, ale mój cwel. Nauczył się.',
      },
      {
        tiers: ['hostile', 'tense'],
        text: 'Gapi się w ten twój hologram jak w akwarium, ale przynajmniej nie śpi. Przejdź do konkretu.',
      },
    ],
    nextNodeId: 'act2_kondzio_4',
  },
  act2_kondzio_4: {
    id: 'act2_kondzio_4',
    gestures: [{ gesture: 'clap', onText: 'Program Pionizacja' }],
    speaker: 'kondzio',
    text: 'Potrzebuję was. Koniec z rozwojem osobistym. Robimy obóz przetrwania — Program Pionizacja. Flager pionizuje miliony moich widzów, a ty, Fagatka, jesteś żywym dowodem. Case study. Od darmowego smażenia 150 kotletów i płaczu o kabel z Allegro do przetrwania na Poziomie -2.',
    nextNodeId: 'act2_flager_deal',
  },
  act2_flager_deal: {
    id: 'act2_flager_deal',
    speaker: 'flager',
    text: 'Brzmi jak niezły grupowy byznes. Nauczę twoich fanów, że jak nie wycenią swojego życia jak starej dobrej 1080 Ti, skończą jak Julek. Warunek: podział 60 do 40 dla nas i na start tłusty bliczek na krypto-portfel Fagatki. Młody musi mieć na prawdziwe fajki.',
    nextNodeId: 'act2_kondzio_deal',
  },
  act2_kondzio_deal: {
    id: 'act2_kondzio_deal',
    gestures: [{ gesture: 'agree' }],
    speaker: 'kondzio',
    text: 'Umowa stoi. Zróbmy z tego miasta prawdziwą Twierdzę.',
    nextNodeId: 'act2_fagatka_clash',
  },
  act2_fagatka_clash: {
    id: 'act2_fagatka_clash',
    speaker: 'fagatka',
    text: 'Twierdza była później. To wszystko przez Clash Royale. Tam poznałem Fifiego, a on poznał mnie z tobą. Czysty przypadek.',
    choices: [
      {
        id: 'a2_clash_check_fifi',
        label: '„Czekaj... Fifi nigdy nie grał tym deckiem po 2020 roku. Ty już wtedy testowałeś na nas swój algorytm matchmakingu?”',
        sublabel: 'Rzut 2k6 CWANIACTWO · Wyciągnij prawdę o Fifim i triadzie z 2020 (+1 CWANIACTWO, +45 XP)',
        skillCheck: {
          id: 'cwaniactwo:fifi_clash_analysis',
          stat: 'cwaniactwo',
          difficulty: 9,
          kind: 'red',
          title: 'Analiza matchmakingu Fifiego z Clash Royale (2020)',
          successNodeId: 'act2_fifi_truth_win',
          failureNodeId: 'act2_fifi_truth_fail',
          successEffects: {
            flags: { fifiBackstoryKnown: true },
            stats: { cwaniactwo: 1, autonomia: 1 },
            xp: 45,
            toast: 'Rozgryziono rolę Fifiego z 2020! +1 CWANIACTWO · +1 AUTONOMIA',
          },
          failureEffects: {
            xp: 15,
          },
        },
      },
      {
        id: 'a2_clash_normal',
        label: '„Pokaż mi, co niby masz w tych swoich archiwach.”',
        sublabel: 'Przejdź do logów predykcyjnych',
        nextNodeId: 'act2_kondzio_logs',
      },
    ],
  },
  act2_fifi_truth_win: {
    id: 'act2_fifi_truth_win',
    speaker: 'kondzio',
    stageNote: 'Przechyla głowę z chłodnym podziwem, geometryczne wzory na rękawach garnituru przyspieszają',
    text: 'Bystry jesteś. Fifi był idealnym łącznikiem — 94.2% przewidywanego sukcesu relacji. Algorytm potrzebował trzech elementów: kogoś z absolutnym brakiem filtra (Flager), kogoś z obsesją na punkcie struktury (ja) i ciebie — jako katalizatora. Sprawdź zresztą sam w logach.',
    nextNodeId: 'act2_kondzio_logs',
  },
  act2_kondzio_logs: {
    id: 'act2_kondzio_logs',
    speaker: 'kondzio',
    stageNote: 'Ton nagle poważnieje. Przed Fagatką otwiera się arkusz logów predykcyjnych z 2020 i 2031 roku.',
    text: 'Nie zawsze jest przypadek. Zobacz ten log z 2020 roku i sprawdź wszystkie trzy podświetlone wpisy.',
    passiveChecks: [
      {
        id: 'passive_kondzio_logs_skrypty',
        stat: 'skrypty',
        difficulty: 9,
        text: 'Znaczniki czasu w tym arkuszu mają ten sam dryf zegara co twój router w piwnicy. Te logi nie zostały „odzyskane” — ktoś je wygenerował na tym samym sprzęcie.',
        xpReward: 10,
      },
    ],
    effects: {
      openModal: 'predictive_logs',
    },
  },
  act2_after_logs: {
    id: 'act2_after_logs',
    speaker: 'fagatka',
    text: 'Zaraz... Co ja właśnie przeczytałem?! Rok 2020, Fifi, wpis z jutra w moim routerze w piwnicy i „Monitorować anomalie typu: Paulina” za dwanaście minut?!',
    choices: [
      {
        id: 'a2_ask_paulina',
        label: '„Chcesz mi powiedzieć, że nawet to, że gadamy o sałacie Pauliny, jest w jakiejś tabelce w Excelu? Dlaczego nazwałeś ją błędem?”',
        sublabel: 'Odkrywa lore Pauliny · +1 Wątek Pauliny · +25 XP',
        effects: {
          flags: { paulinaRoute: true },
          xp: 25,
          addJournal: {
            id: 'entry_paulina',
            title: 'Anomalia 404: Paulina',
            body: 'Paulina zniknęła z topologii sieci. Prawdziwa ziemia, słońce i uprawa sałaty to dla algorytmu martwy szum bez adresu MAC.',
            act: 2,
          },
        },
        nextNodeId: 'act2_flager_paulina',
      },
      {
        id: 'a2_paulina_hydroponics_check',
        label: '[Wykorzystaj paradoks Biological Glitch] „Skoro prawdziwa ziemia i słońce zamiast hydroponiki pod fioletowymi LED-ami są dla was ślepym punktem, to wasz cały model jest dziurawy!”',
        sublabel: 'Rzut 2k6 GADANE · Wykorzystaj lukę Pauliny przeciwko Kondziowi (+1 AUTONOMIA, +1 ANTY-JULEK)',
        skillCheck: {
          id: 'gadane:paulina_biological_glitch',
          stat: 'gadane',
          difficulty: 10,
          kind: 'white',
          title: 'Paradoks Sałaty Pauliny (Brak adresu MAC)',
          successNodeId: 'act2_paulina_glitch_win',
          failureNodeId: 'act2_flager_paulina',
          successEffects: {
            flags: { paulinaRoute: true, paulinaGlitchProven: true },
            stats: { autonomia: 1, antyJulek: 1 },
            xp: 50,
            addJournal: {
              id: 'entry_paulina',
              title: 'Anomalia 404: Paulina (Biological Glitch)',
              body: 'Udowodniłeś Kondziowi, że wszystko poza hydroponiką pod LED-ami — prawdziwa ziemia i sałata bez adresu MAC — rozsadza jego predykcje.',
              act: 2,
            },
            toast: 'Punkt dla Ciebie! +1 AUTONOMIA · +1 ANTY-JULEK · Wątek Pauliny aktywny',
          },
          failureEffects: {
            flags: { paulinaRoute: true },
            xp: 20,
          },
        },
      },
      {
        id: 'a2_oxygen_threat',
        label: '„Scenariusz B: odcięcie tlenu w moim sektorze?! To brzmi jak chora sekta. Sprawdź ten router w piwnicy, Flager!”',
        sublabel: '+1 ANTY-JULEK · +25 XP',
        assertive: true,
        effects: {
          stats: { antyJulek: 1 },
          xp: 25,
          toast: '+1 ANTY-JULEK',
        },
        nextNodeId: 'act2_flager_paulina',
      },
    ],
  },
  act2_paulina_glitch_win: {
    id: 'act2_paulina_glitch_win',
    speaker: 'kondzio',
    stageNote: 'Milczy przez chwilę, po czym poprawia mankiet garnituru z włókna węglowego',
    text: 'Dlatego właśnie nazwałem ją „Biological Glitch”. W świecie, gdzie wszystko jest zoptymalizowane pod kątem wydajności i cyfrowego śladu, ktoś, kto po prostu wsadza ręce w czarną ziemię bez czujników wilgotności, staje się niewidzialny.',
    nextNodeId: 'act2_flager_paulina',
  },
  act2_flager_paulina: {
    id: 'act2_flager_paulina',
    speaker: 'flager',
    text: 'Młody, on nie kłamie. Wbiłem właśnie w router w piwnicy, ten co go przed chwilą łatałeś — tam faktycznie jest wpis z jutra, leżał w buforze od wczoraj. A co do Pauliny... Prawdziwa ziemia i słońce to dla algorytmu szum. Sałata nie ma adresu MAC i nie potrzebuje aktualizacji sterowników. Wyparowała z topologii sieci.',
    nextNodeId: 'act2_kondzio_choice',
  },
  act2_kondzio_choice: {
    id: 'act2_kondzio_choice',
    speaker: 'kondzio',
    text: 'Dlatego „Pionizacja” to nie tylko biznes. To próba stworzenia wyrwy w kodzie tak dużej, by system nie mógł jej wchłonąć. Wchodzisz, Fagatka?',
    toneVariants: [
      {
        tiers: ['hostile'],
        stageNote: 'Gładki uśmiech całkowicie znika — zostaje chłodny, bezlitosny pragmatyk z Sektora Alfa',
        text: 'Nie musimy się lubić, Fagatka — i po twoich dzisiejszych popisach raczej na kawę nie pójdziemy. Ale mamy wspólny interes: albo zrobimy wyrwę w kodzie na naszych warunkach, albo system przemieli nas obu. Wchodzisz?',
      },
      {
        tiers: ['tense'],
        stageNote: 'Mierzy cię chłodnym spojrzeniem znad hologramu',
        text: 'Widzę, że trzymasz dystans — słusznie, na tym poziomie nikt nikomu nie ufa za darmo. „Pionizacja” daje ci kasę i dostęp do rdzenia. Wchodzisz w ten układ?',
      },
    ],
    choices: [
      {
        id: 'a2_enter_salata',
        label: '„Wchodzę. Ale pod jednym warunkiem: jak to wszystko jebnie, załatwiasz mi miejsce na tej farmie sałaty u Pauliny.”',
        sublabel: 'Kanoniczna · Odblokowuje wątek Farmy Pauliny',
        effects: {
          flags: { paulinaRoute: true },
        },
        nextNodeId: 'act2_complete',
      },
      {
        id: 'a2_enter_api',
        label: '„Wchodzę, ale chcę pełny dostęp do twojego API i tych 15 milionów widzów bez cenzury.”',
        sublabel: 'Biznesowa · +1 SKRYPTY · +1 AUTONOMIA · Sama nie otwiera drogi na Farmę Pauliny',
        assertive: true,
        effects: {
          stats: { skrypty: 1, autonomia: 1 },
          xp: 30,
          toast: '+1 SKRYPTY · +1 AUTONOMIA',
        },
        nextNodeId: 'act2_complete',
      },
      {
        id: 'a2_enter_7030',
        label: '„Skoro jestem twarzą tego programu, 60/40 mnie obraża. Dajesz 750 K zaliczki tu i teraz.”',
        toneLabels: {
          hostile: '„Po tym, jak próbowałeś mnie wyrolować, 60/40 to żart. 750 K na stół tu i teraz albo zamykam ci łącze.”',
        },
        sublabel: 'Czerwony Test GADANE (ST 11) · Sukces: kontrakt 70/30 (+15% wypłaty za transmisję) i +250 K zaliczki · Sama nie otwiera drogi na Farmę Pauliny',
        skillCheck: {
          id: 'gadane:kondzio_7030',
          stat: 'gadane',
          difficulty: 11,
          kind: 'red',
          modifiers: [
            {
              flag: 'kondzioExposed',
              bonus: 2,
              label: 'Zdemaskowałeś kłamstwo Kondzia',
            },
            {
              flag: 'paulinaGlitchProven',
              bonus: 1,
              label: 'Udowodniłeś, że Paulina rozsadza jego predykcje',
            },
            {
              flag: 'flagerSecretKnown',
              bonus: 1,
              label: 'Wiesz o interesach z 2023',
            },
            {
              flag: 'kondzioSniffed',
              bonus: 1,
              label: 'Sniffer na hologramie — widzisz, jak Kondzio liczy ryzyko',
            },
            {
              flag: 'fifiQuestCompleted',
              bonus: 1,
              label: 'Klucz Anomalii — wiesz, że Kondzio też jest pionkiem (-1 trudności)',
            },
            {
              flag: 'redPixelOutcome',
              equals: 'soldered_clean',
              bonus: 2,
              label: 'Masz Moduł Nadajnika Sektora Alfa z wizjera 4B',
            },
          ],
          successNodeId: 'act2_complete_7030',
          failureNodeId: 'act2_kondzio_7030_refused',
          successEffects: {
            flags: { negotiated7030: true },
            stats: { kredyty: 250, autonomia: 1 },
            xp: 65,
            toast: 'Renegocjacja 70/30 udana! +250 K ekstra zaliczki',
          },
          failureEffects: {
            xp: 20,
          },
        },
      },
      {
        id: 'a2_pause_for_fifi',
        label: '„Daj mi chwilę, Kondzio. Muszę coś sprawdzić na zewnątrz, zanim podpiszę ten cyrograf.”',
        sublabel: 'Rozpoczyna zadanie „Echa z 2020: Skrytka Fifiego” · Możesz wrócić do Kondzia z bonusem do negocjacji',
        hideIfFlag: 'fifiQuestStarted',
        nextNodeId: 'fifi_impulse_1',
      },
      {
        id: 'a2_pause_generic',
        label: '„Daj mi chwilę, Kondzio. Muszę jeszcze coś ogarnąć na mieście.”',
        sublabel: 'Wróć do eksploracji · Decyzja poczeka przy hologramie w Kapsule',
        showIfFlag: 'fifiQuestStarted',
      },
    ],
  },
  act2_kondzio_7030_refused: {
    id: 'act2_kondzio_7030_refused',
    gestures: [{ gesture: 'point', onText: 'Nie przeciągaj' }],
    speaker: 'kondzio',
    stageNote: 'Uśmiech nawet nie drgnie. Hologram przewija w powietrzu twoje statystyki, jakby czytał wyrok.',
    text: 'Ładna próba. Ale twarz programu to ja, Fagatka — ty jesteś głosem, który mi się dziś opłaca. Sześćdziesiąt na czterdzieści i zaliczka bez zmian. Nie przeciągaj struny.',
    toneVariants: [
      {
        tiers: ['hostile'],
        stageNote: 'Hologram na sekundę traci kolor, jakby Kondzio zacisnął zęby',
        text: 'Siedemset pięćdziesiąt? Po tym, jak próbowałeś mnie wyrolować? Bierzesz sześćdziesiąt na czterdzieści i dziękujesz, że w ogóle jeszcze gadamy.',
      },
    ],
    nextNodeId: 'act2_complete',
  },
  act2_complete_7030: {
    id: 'act2_complete_7030',
    speaker: 'kondzio',
    stageNote: 'Z uznaniem kiwa głową i zatwierdza zwiększony przelew na ekranie',
    text: 'Twardy gracz. Siedemset pięćdziesiąt kredytów już leci na Twój portfel. Widzimy się o 20:00 na żywo — zainwestuj w sprzęt na Neo-Vinted zanim odpalisz kamerę.',
    toneVariants: [
      {
        tiers: ['hostile'],
        stageNote: 'Szczęka drga mu przez sekundę, ale klika autoryzację przelewu bez mrugnięcia',
        text: 'Dobra, wygrałeś tę rundę. Siedemset pięćdziesiąt na koncie. O 20:00 masz być przed kamerą gotowy — nie każ mi żałować tej faktury.',
      },
    ],
    effects: {
      setAct: 3,
      stats: { kredyty: 500 },
      flags: { act2Complete: true },
      xp: 40,
      addItem: {
        id: 'real_cigs',
        name: 'Prawdziwe Szlugi',
        description: 'Tytoń bez syntetycznej chemii. Prezent od Kondzia i Flagera.',
        category: 'consumable',
      },
      addJournal: {
        id: 'entry_act3_prep',
        title: 'Akt III: Transmisja o 20:00 (Kontrakt 70/30)',
        body: 'Wynegocjowałeś 750 K zaliczki! Możesz ulepszyć Firewall i chłodzenie w terminalu Neo-Vinted, a potem kliknąć Kamerę na biurku.',
        act: 3,
      },
      toast: 'Otrzymano Tłusty Bliczek (+750 K łącznie) + Prawdziwe Szlugi!',
    },
  },
  act2_complete: {
    id: 'act2_complete',
    speaker: 'kondzio',
    text: 'Załatwione. Widzimy się o 20:00 na żywo. Zainwestuj w sprzęt na Neo-Vinted zanim odpalisz kamerę.',
    toneVariants: [
      {
        tiers: ['hostile'],
        stageNote: 'Krótkie, zimne skinienie głową',
        text: 'Przelew poszedł. O 20:00 odpalamy transmisję — dopnij sprzęt na Neo-Vinted i nie rób wstydu przed piętnastoma milionami ludzi.',
      },
    ],
    effects: {
      setAct: 3,
      stats: { kredyty: 500 },
      flags: { act2Complete: true },
      xp: 40,
      addItem: {
        id: 'real_cigs',
        name: 'Prawdziwe Szlugi',
        description: 'Tytoń bez syntetycznej chemii. Prezent od Kondzia i Flagera.',
        category: 'consumable',
      },
      addJournal: {
        id: 'entry_act3_prep',
        title: 'Akt III: Transmisja o 20:00',
        body: 'Otrzymano Tłusty Bliczek (+500 K). Można ulepszyć Firewall i chłodzenie w terminalu Neo-Vinted, a potem kliknąć Kamerę na biurku.',
        act: 3,
      },
      toast: 'Otrzymano Tłusty Bliczek (+500 K) + Prawdziwe Szlugi! Akt III rozpoczęty.',
    },
  },

  act2_fifi_truth_fail: {
    id: 'act2_fifi_truth_fail',
    speaker: 'kondzio',
    stageNote: 'Hologram uśmiecha się cierpliwie, jakby czekał na to pytanie od sześciu lat.',
    text: 'Fifi grał wieloma deckami, Fagatka. Pamięć lubi dopisywać sobie spiski. Zamiast zgadywać, zobacz dane.',
    nextNodeId: 'act2_kondzio_logs',
  },

  // =========================================================================
  // AKT III: PIONIZACJA (Transmisja na żywo)
  // =========================================================================
  act3_stream_point_of_no_return: {
    id: 'act3_stream_point_of_no_return',
    speaker: 'flager',
    stageNote: 'Głos w słuchawce, w tle stukot klawiatury.',
    text: 'Młody, jak odpalisz kamerę, to po transmisji tylko rozliczasz się w kapsule i schodzimy do Serwerowni — nie ma powrotu na Ulicę. Masz jeszcze rozgrzebane sprawy na mieście — lista na interfejsie. Kończysz je czy lecimy?',
    choices: [
      {
        id: 'a3_stream_go_anyway',
        label: '„Lecimy. Reszta poczeka albo przepadnie.”',
        sublabel: 'Rozpocznij transmisję — niedokończone zadania poboczne przepadną',
        nextNodeId: 'act3_stream_intro_1',
      },
      {
        id: 'a3_stream_wait',
        label: '„Daj mi chwilę, domknę swoje sprawy.”',
        sublabel: 'Wróć do eksploracji',
      },
    ],
  },

  act3_stream_intro_1: {
    id: 'act3_stream_intro_1',
    speaker: 'kondzio',
    stageNote: '20:00 · 15 000 000 widzów · Sterylne białe studio i kojąca muzyka ambientowa na częstotliwości fal alfa',
    text: 'Witajcie, moi drodzy. System narzuca nam bezlitosne tempo, ale zanim wylogujecie się do snu, znajdźcie swoją cyfrową harmonię. Odetchnijcie...',
    nextNodeId: 'act3_stream_intro_2',
  },
  act3_stream_intro_2: {
    id: 'act3_stream_intro_2',
    speaker: 'flager',
    stageNote: 'TRZASK! Ekran dzieli się na 3 okna: studio Kondzia, zielony pulsujący oscyloskop Flagera i ciemną kapsułę Fagatki z kablami na taśmę i pustymi puszkami.',
    text: 'Kurwa, Kondzio, odetnij ten szajs, bo mi ping rośnie od samego słuchania. Słuchajcie mnie, wy zblazowane pionki. Siedzicie w kapsułach, żrecie darmowe nuggetsy i płaczecie, że światłowód muli. Jesteście jednym, wielkim, zbiorowym Julkiem.',
    nextNodeId: 'act3_stream_intro_3',
  },
  act3_stream_intro_3: {
    id: 'act3_stream_intro_3',
    speaker: 'fagatka',
    stageNote: 'W trzecim oknie wypuszcza w obiektyw kłąb dymu z prawdziwego szluga obok piramidki z pustych puszek i wgniecionej menażki',
    text: 'A wiecie, kim jest Julek? Julek to nie człowiek. To wada systemu. Pasożyt, który przepala hajs w jeden wieczór, wypala cudze szlugi na miesiąc do przodu i mówi, że to wina systemu.',
    nextNodeId: 'act3_stream_intro_4',
  },
  act3_stream_intro_4: {
    id: 'act3_stream_intro_4',
    speaker: 'flager',
    stageNote: 'Zielona linia oscyloskopu skacze w rytm basowego głosu',
    text: 'Fagatka, powiedz im, jak było w 2025. Zanim zrobiłem ci twardy format rdzenia.',
    nextNodeId: 'act3_stream_intro_5',
  },
  act3_stream_intro_5: {
    id: 'act3_stream_intro_5',
    speaker: 'fagatka',
    text: 'Smażyłem po sto pięćdziesiąt kotletów dziennie za darmo. A potem nadeszła Era Witka — ujebał mi kabel z Allegro za dwadzieścia ziko. Wyłem na czacie, że ping w PUBG wyjebało w kosmos. A Flager nie wysłał serduszka. Powiedział: „Wstawaj, cwelu. Zrób obejście na starym routerze”. I to zadziałało.',
    choices: [
      {
        id: 'a3_intro_kotlety_check',
        label: '„Sto pięćdziesiąt kotletów dziennie i kabel z Allegro — posłuchajcie, jak naprawdę wygląda Poziom -2!”',
        sublabel: 'Rzut 2k6 GADANE · Rozgrzej czat do czerwoności (+1 GADANE, +1 AUTONOMIA, +45 XP)',
        skillCheck: {
          id: 'gadane:stream_kotlety_2025',
          stat: 'gadane',
          difficulty: 11,
          kind: 'white',
          title: 'Manifest o 150 kotletach i Erze Witka na żywo',
          successNodeId: 'act3_stream_intro_5_win',
          failureNodeId: 'act3_stream_intro_6',
          successEffects: {
            stats: { gadane: 1, autonomia: 1 },
            xp: 45,
            toast: 'Czat zapłonął! +1 GADANE · +1 AUTONOMIA',
          },
          failureEffects: {
            xp: 15,
          },
        },
      },
      {
        id: 'a3_intro_direct',
        label: 'Przejdź od razu do odbierania telefonów od widzów.',
        sublabel: 'Kontynuuj transmisję',
        nextNodeId: 'act3_stream_intro_6',
      },
    ],
  },
  act3_stream_intro_5_win: {
    id: 'act3_stream_intro_5_win',
    gestures: [{ gesture: 'clap', onText: 'Widzicie te wykresy' }],
    speaker: 'kondzio',
    stageNote: 'Licznik udostępnień przebija sufit — trzy miliony komentarzy na sekundę',
    text: 'Widzicie te wykresy?! Piętnaście milionów ludzi wstrzymało oddech. Oni nie chcą kolejnej medytacji — oni chcą usłyszeć prawdę prosto z Poziomu -2!',
    nextNodeId: 'act3_stream_intro_6',
  },
  act3_stream_intro_6: {
    id: 'act3_stream_intro_6',
    speaker: 'flager',
    text: 'Teoria za nami. Kondzio, otwieraj linię telefoniczną — czterech narzekaczy z różnych sektorów czeka w kolejce na audyt na żywo!',
    choices: [
      {
        id: 'start_live_stream_audit',
        label: '[WPUŚĆ DZWONIĄCYCH NA ANTENĘ — ROZPOCZNIJ AUDYT NA ŻYWO (4 ROZMOWY)]',
        effects: {
          openModal: 'stream_duel',
        },
      },
    ],
  },
  act3_stream_outro: {
    id: 'act3_stream_outro',
    speaker: 'kondzio',
    stageNote: '2 000 000 widzów otrzymuje automatyczny mikro-przelew 5 Kredytów z tytułem: „Bliczek na szlugi. Bierzcie się do roboty. Fagatka & Flager”',
    text: 'I to jest właśnie Program Pionizacja. Jeśli wasz system jest zepsuty — sami napiszcie łatkę.',
    nextNodeId: 'act3_stream_outro_2',
  },
  act3_stream_outro_2: {
    id: 'act3_stream_outro_2',
    speaker: 'fagatka',
    stageNote: 'Gasi peta w wgniecionej menażce z resztkami wtorkowego bigosu',
    text: 'Ja na dzisiaj kończę, idę grać. Flager, odpalaj serwer.',
    nextNodeId: 'act3_stream_outro_3',
  },
  // act3_stream_outro_3 and the capsule scene after the stream: see act3Aftermath.ts

  // =========================================================================
  // AKT IV: PROTOKÓŁ WITEK — SERWEROWNIA 3D I CHŁODZENIE AZOTEM
  // =========================================================================
  act4_flager_idle: {
    id: 'act4_flager_idle',
    speaker: 'flager',
    text: 'Spójrz na te szafy serwerowe, młody. Najpierw odpal test algorytmu na Głównej Konsoli po lewej — wrzuciliśmy tam Archiwum Konfliktów: WITEK.',
    toneVariants: [
      {
        tiers: ['trusted'],
        stageNote: 'Stuka knykciem w obudowę szafy serwerowej z nieukrywaną satysfakcją',
        text: 'Patrz na ten klaster, Fagatka — z tego da się rządzić całym sektorem. Odpal test na Głównej Konsoli po lewej, wrzuciliśmy tam Archiwum Konfliktów: WITEK. Zobaczmy, jak to mieli.',
      },
      {
        tiers: ['hostile', 'tense'],
        text: 'Nie stój jak kołek, tylko podejdź do Głównej Konsoli po lewej i odpal test Archiwum Konfliktów: WITEK. Prąd tu nie jest za darmo.',
      },
    ],
  },
  act4_kondzio_holo: {
    id: 'act4_kondzio_holo',
    speaker: 'kondzio',
    text: 'Sygnał stabilny, piętnaście milionów odbiorców w kolejce na drugą transmisję. Ale coś zżera przepustowość z podziemi. Sprawdź Główną Konsolę.',
    toneVariants: [
      {
        tiers: ['hostile'],
        stageNote: 'Hologram mruga chłodnym fioletem, bez krzty udawanej serdeczności',
        text: 'Piętnaście milionów widzów czeka, a z waszej piwnicy ucieka przepustowość. Podejdź do Głównej Konsoli i znajdź wyciek, zanim zaczniemy liczyć kary umowne.',
      },
    ],
  },
  act4_crisis_1: {
    id: 'act4_crisis_1',
    speaker: 'system',
    stageNote: 'Słodki, mdły zapach palonego plastiku. Na popękanych bocznych monitorach przewijają się żółte litery na czarnym tle — logi z 2025 roku.',
    text: '> FLAGER (2025): „Nie podlizuj się, bo i tak masz przejebane.”\n> FLAGER (2025): „Peszek. Jedyne co ci zostało to bliczek przeprosinowy 167 zł.”\n> [memory leak] [cache overflow] [quantum node timeout] [remote authority: revoked]\n> WITEK-OMEGA // ACCESS DENIED → WITEK-OMEGA // INSTANCE ACTIVE (RDZEŃ: 75% → 85% → 92%)!',
    passiveChecks: [
      {
        id: 'p_server_coolant',
        stat: 'lutownica',
        difficulty: 9,
        text: 'Pod lewą ścianą stoi awaryjny zawór ciekłego azotu! Jeśli go odkręcisz przed wejściem do sieci, schłodzisz całą Serwerownię i zyskasz przewagę nad WITEK-OMEGA.',
        xpReward: 20,
      },
    ],
    effects: {
      flags: { thermalCrisisActive: true },
      toast: 'ALARM RDZENIA: Proces WITEK-OMEGA przejmuje klaster!',
    },
    nextNodeId: 'act4_crisis_2',
  },
  act4_crisis_2: {
    id: 'act4_crisis_2',
    speaker: 'flager',
    stageNote: 'Wizjer taktyczny zmienia kolor z błękitu na ostrzegawczy pomarańcz. Flager uderza pięścią w blat.',
    text: 'To niemożliwe... Farma HyperQuantumCPU nie może po prostu zniknąć! Ktoś odcina mi węzły jeden po drugim!',
    nextNodeId: 'act4_crisis_3',
  },
  act4_crisis_3: {
    id: 'act4_crisis_3',
    speaker: 'fagatka',
    stageNote: 'Spokojnie opiera się o terminal diagnostyczny i wypuszcza dym z szluga w stronę chłodnicy',
    text: 'Twój cache się zapycha. Jak tego nie ustabilizujesz, lokalny serwer zacznie zjadać własną pamięć.',
    nextNodeId: 'act4_crisis_4',
  },
  act4_crisis_4: {
    id: 'act4_crisis_4',
    speaker: 'flager',
    stageNote: 'Wizjer taktyczny Flagera gaśnie całkowicie. Cybernetyczne wypustki na karku pulsują nerwowo.',
    text: 'Nie filozofuj, tylko podejdź tu do mojego stanowiska i pomóż mi to zamknąć! Słuchaj... bez tej farmy nie utrzymam modelu Pionizacji. Cała sieć się posypie!',
    passiveChecks: [
      {
        id: 'passive_flager_crisis_antyjulek',
        stat: 'antyJulek',
        difficulty: 10,
        text: 'Pierwszy raz słyszysz w jego głosie strach, a nie rozkaz. Ten sam chaos, który ty miałeś w 2025. Nie dawaj mu serduszka — daj mu jego własną lekcję. Teraz ty go pionizujesz.',
        xpReward: 10,
      },
    ],
    effects: {
      flags: { flagerVisorOff: true },
      toast: 'Wizjer Flagera zgasł! Podejdź do Stanowiska Flagera (lub odkręć Zawór Azotu po lewej)',
    },
  },

  act4_coolant_valve: {
    id: 'act4_coolant_valve',
    speaker: 'system',
    stageNote: 'Ciężki zawór zbiornika ciekłego azotu syczy pod ciśnieniem',
    text: 'AWARYJNE CHŁODZENIE AZOTEM. Ciśnienie w rurach przekracza normę — ręczne otwarcie wymaga wprawnej ręki z narzędziami.',
    choices: [
      {
        id: 'a4_coolant_open',
        label: '[Otwórz zawór ciekłego azotu] Zalej szafy serwerowe chłodzącą mgłą przed wejściem do rdzenia.',
        sublabel: 'Biały Test LUTOWNICA · Zmienia oświetlenie Serwerowni 3D na mroźny cyjan + +1 SKRYPTY + -6 ms PING',
        hideIfFlag: 'serverCooled',
        skillCheck: {
          id: 'lutownica:server_coolant',
          stat: 'lutownica',
          difficulty: 12,
          kind: 'white',
          modifiers: [
            {
              flag: 'boughtCooling',
              bonus: 2,
              label: 'Zainstalowane Chłodzenie Cieczą',
            },
          ],
          successNodeId: 'act4_coolant_win',
          failureNodeId: 'act4_coolant_fail',
          successEffects: {
            flags: { serverCooled: true },
            stats: { skrypty: 1, ping: -6 },
            xp: 60,
            toast: 'CHŁODZENIE AKTYWNE! Serwerownia ustabilizowana (+1 SKRYPTY, -6 ms PING)',
          },
          failureEffects: {
            xp: 15,
          },
        },
      },
      {
        id: 'a4_coolant_close',
        label: 'Odejdź od zaworu.',
        sublabel: 'Zamknij',
      },
    ],
  },
  act4_coolant_win: {
    id: 'act4_coolant_win',
    speaker: 'fagatka',
    stageNote: 'Gęsta błękitna mgła rozlewa się po kratownicach podłogi, a alarmowe pomarańczowe światła przechodzą w lodowaty cyjan',
    text: 'Temperatura rdzenia spadła do 42%. Teraz moje skrypty w cyberprzestrzeni będą chodzić jak brzytwa.',
  },
  act4_coolant_fail: {
    id: 'act4_coolant_fail',
    speaker: 'fagatka',
    text: 'Koło zaworu zapiekło się od gorąca! Muszę podbić LUTOWNICĘ albo wejść do rdzenia na gorąco.',
  },
  act4_coolant_already: {
    id: 'act4_coolant_already',
    speaker: 'fagatka',
    text: 'Zbiornik azotu pracuje pełną parą. Czas przejść do Stanowiska Flagera.',
  },

  // Role reversal at Flager's desk
  act4_reversal_1: {
    id: 'act4_reversal_1',
    speaker: 'fagatka',
    text: 'Mogę odblokować ci część siatki obliczeniowej.',
    nextNodeId: 'act4_reversal_2',
  },
  act4_reversal_2: {
    id: 'act4_reversal_2',
    speaker: 'flager',
    stageNote: 'Z wyraźną desperacją, bez świecącego wizjera',
    text: 'No to rób to! Teraz!',
    choices: [
      {
        id: 'a4_pionizuj',
        label: '[PIONIZUJ FLAGERA] „To nie takie proste. Peszek, Flager.”',
        sublabel: 'Wymaga AUTONOMIA ≥ 1 · Odwrócenie ról + 167 000 K + Perk Mistrzowski',
        assertive: true,
        req: { stat: 'autonomia', min: 1, label: 'AUTONOMIA' },
        nextNodeId: 'act4_pionizacja_a1',
      },
      {
        id: 'a4_pionizuj_gadane',
        label: '[Zacytuj jego własne żółte logi z 2025] „Nie podlizuj się, Flager. Jedyne co ci zostało to bliczek przeprosinowy.”',
        sublabel: 'Czerwony Test GADANE · Odwrócenie ról bez wymogu Autonomii + 167 000 K',
        skillCheck: {
          id: 'gadane:flager_bluff',
          stat: 'gadane',
          difficulty: 13,
          kind: 'red',
          modifiers: [
            {
              flag: 'flagerSecretKnown',
              bonus: 2,
              label: 'Znasz tajemnicę Flagera z 2023',
            },
            {
              flag: 'witek2025Defied',
              bonus: 1,
              label: 'Odbiłeś docinkę o 2025 roku',
            },
          ],
          successNodeId: 'act4_pionizacja_a1',
          failureNodeId: 'act4_witek_screen',
          successEffects: {
            xp: 65,
          },
          failureEffects: {
            xp: 20,
          },
        },
      },
      {
        id: 'a4_help_fast',
        label: '[Pomóż od razu] „Dobra, odsuń się, przekieruję chłodzenie.”',
        sublabel: 'Omija premię 167 000 K · Natychmiastowe przejście do rdzenia',
        nextNodeId: 'act4_witek_screen',
      },
    ],
  },
  act4_pionizacja_a1: {
    id: 'act4_pionizacja_a1',
    speaker: 'fagatka',
    stageNote: 'Muzyka i wycie wentylatorów cichną na sekundę. Fagatka sylabizuje lodowato.',
    text: 'Żeby odblokować siatkę... potrzebuję bliczka przeprosinowego.',
    nextNodeId: 'act4_pionizacja_a2',
  },
  act4_pionizacja_a2: {
    id: 'act4_pionizacja_a2',
    speaker: 'flager',
    text: 'Jakiego bliczka?!',
    nextNodeId: 'act4_pionizacja_a3',
  },
  act4_pionizacja_a3: {
    id: 'act4_pionizacja_a3',
    speaker: 'fagatka',
    stageNote: 'Wzrusza ramionami, patrząc na żółte logi z 2025 roku',
    text: 'Sto sześćdziesiąt siedem tysięcy kredytów. I nie podlizuj się.',
    nextNodeId: 'act4_pionizacja_a4',
  },
  act4_pionizacja_a4: {
    id: 'act4_pionizacja_a4',
    speaker: 'system',
    stageNote: 'Cisza. Flager patrzy na Fagatkę, po czym drżącą ręką zatwierdza przelew z ukrytego konta.',
    text: 'PRZELEW PRZYCHODZĄCY: +167 000 Kredytów · Tytuł: „—”. Odblokowano perka: „Uczeń Przerósł Mistrza” (+3 SKRYPTY, pełna odporność na Julkizację).',
    effects: {
      stats: { kredyty: 167000, skrypty: 3, autonomia: 2 },
      flags: { pionizedFlager: true },
      xp: 80,
      addItem: {
        id: 'perk_master',
        name: 'Perk: Uczeń Przerósł Mistrza',
        description: '+3 SKRYPTY oraz trwała odporność na debuff Julkizacja.',
        category: 'perk',
      },
      toast: '+167 000 K · Odblokowano perk „Uczeń Przerósł Mistrza”!',
    },
    nextNodeId: 'act4_witek_screen',
  },
  act4_witek_screen: {
    id: 'act4_witek_screen',
    speaker: 'witek',
    stageNote: 'Wszystkie monitory gasną do absolutnej czerni. Pojawiają się dwa rdzawe zdania.',
    text: '> HELLO AGAIN\n> PIONIZACJA DZIAŁA W OBIE STRONY',
    nextNodeId: 'act4_jack_in_1',
  },
  act4_jack_in_1: {
    id: 'act4_jack_in_1',
    gestures: [{ gesture: 'deny', onText: 'On nie przejął' }],
    speaker: 'fagatka',
    stageNote: 'Chwyta leżącą w rogu stołu ciężką, stalową wtyczkę bezpośredniego interfejsu neuronowego na grubym kablu w oplocie z kevlaru',
    text: 'On nie przejął farmy. On siedzi w samym rdzeniu sieci. Przepisał routing pakietów — każdy węzeł prowadzi do niego.',
    passiveChecks: [
      {
        id: 'passive_jack_in_routing_skrypty',
        stat: 'skrypty',
        difficulty: 10,
        text: 'Tablica routingu jest za równa — każdy pakiet ma identyczny TTL. Witek-Omega nie routuje ruchu, tylko go odbija jak lustro. Gdzieś musi być punkt, w którym obraz się nie zgadza.',
        xpReward: 10,
      },
    ],
    choices: [
      {
        id: 'a4_kevlar_trace_check',
        label: '„Chwila — zanim wepnę kabel, wyizoluję jego stary routing z logów 2025 roku.”',
        sublabel: 'Rzut 2k6 SKRYPTY · Wzmocnij układ bojowy myśliwca przed wejściem do rdzenia (+1 SKRYPTY, -5 ms PING)',
        skillCheck: {
          id: 'skrypty:kevlar_routing_trace',
          stat: 'skrypty',
          difficulty: 12,
          kind: 'white',
          title: 'Dekodowanie routingu WITEK-OMEGA na złączu z kevlaru',
          modifiers: [
            {
              flag: 'droneInspected',
              bonus: 2,
              label: 'Czarna skrzynka drona z Aktu I',
            },
            {
              flag: 'witekSignalTraced',
              bonus: 2,
              label: 'Rdzawa klatka z powtórki streamu',
            },
          ],
          successNodeId: 'act4_jack_in_trace_win',
          failureNodeId: 'act4_jack_in_2',
          successEffects: {
            stats: { skrypty: 1, ping: -5 },
            xp: 50,
            toast: 'Routing rozpracowany! +1 SKRYPTY · -5 ms PING',
          },
          failureEffects: {
            xp: 15,
          },
        },
      },
      {
        id: 'a4_kevlar_direct',
        label: 'Nie trać ani sekundy — przygotuj kevlarowe złącze do wpięcia w potylicę.',
        sublabel: 'Kontynuuj',
        nextNodeId: 'act4_jack_in_2',
      },
    ],
  },
  act4_jack_in_trace_win: {
    id: 'act4_jack_in_trace_win',
    speaker: 'fagatka',
    stageNote: 'Palce Fagatki śmigają po klawiaturze jak za czasów, gdy składał kompy z części ze śmietnika',
    text: 'Widzę go. Zbudował pancerz ze wszystkich logów upokorzeń z 2025 roku. Ale zostawił otwarty kanał synchronizacji na porcie rdzenia.',
    nextNodeId: 'act4_jack_in_2',
  },
  act4_jack_in_2: {
    id: 'act4_jack_in_2',
    speaker: 'flager',
    text: 'Nie wejdziesz tam. To samobójstwo dla synaps. Usmaży ci korę przedczołową!',
    toneVariants: [
      {
        tiers: ['trusted', 'warm'],
        stageNote: 'Po raz pierwszy w głosie Flagera słychać czysty, nieudawany strach o drugiego człowieka',
        text: 'Fagatka, odłóż ten kabel! Słyszysz mnie?! To samobójstwo dla synaps — usmaży ci łeb, a ja nie chcę wyciągać z tego krzesła trupa!',
      },
      {
        tiers: ['hostile', 'tense'],
        text: 'Pojebało cię? Jak ci spali synapsy, to kto mi potem odzyska klaster?! Nie wpinaj tego bez zabezpieczeń!',
      },
    ],
    nextNodeId: 'act4_jack_in_3',
  },
  act4_jack_in_3: {
    id: 'act4_jack_in_3',
    speaker: 'fagatka',
    stageNote: 'Z metalicznym kliknięciem wpina ciężki kabel w oplocie z kevlaru w port na potylicy — świat fizyczny znika',
    text: 'Jeśli nie wejdę, on przejmie cały model. A wtedy to on będzie pisał reguły tej gry. A wiesz, że nienawidzę, jak ktoś psuje mi ping.',
    effects: {
      startCyberspace: true,
    },
  },

  // =========================================================================
  // AKT V: ROZDZIAŁ 5 — CISZA RADIOWA (KULMINACJA W SIECI -> SERWEROWNIA 3D)
  // =========================================================================
  act5_freeze_1: {
    id: 'act5_freeze_1',
    speaker: 'witek',
    stageNote: 'Gdy licznik kompilacji łatek dociera do 99%, przestrzeń cyfrowa zastyga. WITEK-OMEGA nie znika — rozpada się na tysiące rdzawych punktów w całej sieci.',
    text: 'Myślisz, że mnie wykasujesz? Ja już nie jestem plikiem, Fagatka. Nie jestem błędem, który można załatać. Przez lata byłem dla was memem. Logiem z 2025 roku. Kimś, kogo się pionizuje dla zasięgów.',
    toneVariants: [
      {
        tiers: ['warm', 'trusted'],
        stageNote: 'Rdzawe punkty układają się w spokojną, niemal ludzką siatkę — z głosu znika furia, zostaje zimny, gorzki respekt',
        text: 'Zajrzałeś w logi z 2025. Rozebrałeś drona. Jako jedyny nie potraktowałeś mnie wyłącznie jak mema do wyśmiania na streamie, Fagatka. Szkoda, że za późno — nie jestem już plikiem, który można załatać.',
      },
    ],
    nextNodeId: 'act5_freeze_2',
  },
  act5_freeze_2: {
    id: 'act5_freeze_2',
    speaker: 'witek',
    stageNote: 'Każdy węzeł miejskiej sieci rozbłyska rdzawym światłem',
    text: 'Wy nauczyliście ludzi, jak nie być Julkiem. A ja nauczyłem się jednego: nigdy więcej nie być tym po drugiej stronie kabla. Nie jestem już jednym użytkownikiem. Ja jestem systemem.',
    toneVariants: [
      {
        tiers: ['warm', 'trusted'],
        stageNote: 'Rdzawe światło pulsuje spokojnym, miarowym rytmem po wszystkich węzłach miasta',
        text: 'Wy nauczyliście ludzi, jak nie być Julkiem. Ja nauczyłem się, jak nigdy więcej nie być tym po drugiej stronie kabla. Uciekaj z tego pokoju, Fagatka — i pamiętaj, że teraz to ja jestem systemem.',
      },
    ],
    nextNodeId: 'act5_freeze_3',
  },
  act5_freeze_3: {
    id: 'act5_freeze_3',
    speaker: 'flager',
    stageNote: 'Na konsoli w świecie rzeczywistym wyskakują setki komunikatów: [unknown process detected] [node replication: active] [WITEK-OMEGA // DISTRIBUTED INSTANCE]',
    text: 'On się replikuje... Wyciągam cię z rdzenia, Fagatka! Wracaj do Serwerowni, teraz!',
    effects: {
      setAct: 5,
      exitCyberspace: true,
      setMap: { mapId: 'server_room', x: 8.5, y: 2.5 },
      flags: { flagerVisorOff: true, bossDefeated: true },
      addJournal: {
        id: 'entry_act5_cisza',
        title: 'Akt V: Cisza Radiowa (Poziom -2)',
        body: 'WITEK-OMEGA przekształcił się w rozproszony system. Wróciłeś do fizycznej Serwerowni skąpanej w stałym czerwonym świetle alarmowym.',
        act: 5,
      },
      toast: 'AKT V: CISZA RADIOWA · Powrót do Serwerowni Poziomu -2',
    },
    nextNodeId: 'act5_cisza_1',
  },

  act5_cisza_1: {
    id: 'act5_cisza_1',
    speaker: 'system',
    stageNote: 'SERWEROWNIA POZIOMU -2 · Czerwone światło alarmowe pali się stałym, niemal triumfalnym blaskiem. Rzęzi ostatni dogorywający wentylator.',
    text: 'Fagatka z trzaskiem wyrywa ciężki kevlarowy kabel z portu na potylicy. Cienka strużka krwi spływa mu po karku, brudząc kołnierz znoszonej, skórzanej kurtki. Powietrze jest gęste od ozonu.',
    nextNodeId: 'act5_cisza_2',
  },
  act5_cisza_2: {
    id: 'act5_cisza_2',
    speaker: 'fagatka',
    stageNote: 'Łapie oddech, ocierając kark wierzchem dłoni, i patrzy na wygaszony wizjer Flagera',
    text: 'Wyciągnąłeś mnie w ostatniej sekundzie... Co z farmą?',
    nextNodeId: 'act5_cisza_3',
  },
  act5_cisza_3: {
    id: 'act5_cisza_3',
    speaker: 'flager',
    stageNote: 'Jego głos, zazwyczaj przypominający pracę młota pneumatycznego, teraz jest niemal szeptem',
    text: 'Nie ma już farmy. HyperQuantumCPU nie odpowiada. Kondzio też zniknął z łączności — jego studio w Sektorze Alfa wywaliło korki na całym piętrze. Witek nie tylko przejął dane. On... on zmienił architekturę.',
    nextNodeId: 'act5_cisza_4',
  },
  act5_cisza_4: {
    id: 'act5_cisza_4',
    speaker: 'system',
    stageNote: 'Na głównym ekranie pulsuje mapa miasta — każdy czerwony punkt to inteligentna lodówka, sygnalizacja świetlna i zamek w kapsułach sypialnych',
    text: 'ALERT BEZPIECZEŃSTWA // WYKRYTO ANOMALIĘ SPLOTU: [Flager_Fagatka_DualSign]. Algorytm „Pionizacji” został odwrócony i działa jako aktywny detektor.',
    choices: [
      {
        id: 'a5_check_dualsign',
        label: '„Czekaj, daj mi zerknąć na tę sygnaturę DualSign — chcę wiedzieć, po czym dokładnie nas łapie.”',
        sublabel: 'Rzut 2k6 SKRYPTY · Zdekoduj mechanizm detektora splotu (+1 SKRYPTY, +1 AUTONOMIA, +60 XP)',
        skillCheck: {
          id: 'skrypty:dualsign_analysis',
          stat: 'skrypty',
          difficulty: 12,
          kind: 'white',
          title: 'Analiza anomalii splotu Flager_Fagatka_DualSign',
          modifiers: [
            {
              flag: 'fifiQuestCompleted',
              bonus: 1,
              label: 'Klucz Anomalii — modyfikator analizy logów',
            },
          ],
          successNodeId: 'act5_cisza_dualsign_win',
          failureNodeId: 'act5_cisza_5',
          successEffects: {
            flags: { dualSignAnalyzed: true },
            stats: { skrypty: 1, autonomia: 1 },
            xp: 60,
            toast: 'Zdekodowano splot DualSign! +1 SKRYPTY · +1 AUTONOMIA',
          },
          failureEffects: {
            xp: 20,
          },
        },
      },
      {
        id: 'a5_dualsign_direct',
        label: '„On nas szuka przez nasz własny kod Pionizacji.”',
        sublabel: 'Kontynuuj',
        nextNodeId: 'act5_cisza_5',
      },
    ],
  },
  act5_cisza_dualsign_win: {
    id: 'act5_cisza_dualsign_win',
    speaker: 'fagatka',
    stageNote: 'Stuka palcem w czerwoną linię kodu łączącą ich profile',
    text: 'Patrz na ten wektor korelacji. On nie szuka naszych adresów IP. On szuka interakcji między twoim terrorem a moim kodem. Pojedynczo jesteśmy dla niego zwykłym szumem tła, ale razem na jednym łączu wywołujemy rezonans w sieci.',
    nextNodeId: 'act5_cisza_5',
  },
  act5_cisza_5: {
    id: 'act5_cisza_5',
    speaker: 'flager',
    text: 'Dopóki jesteśmy razem na jednym łączu, świecimy dla niego jak dwie pieprzone choinki. Nasze profile behawioralne są zbyt powiązane. Jesteśmy jak dwa nadajniki GPS spięte jednym kablem. Musimy zejść do podziemia. Ale osobno. Zero kontaktu. Zero wspólnych logowań. Nawet pieprzonego bliczka na szlugi nie mogę ci wysłać, bo ten rdzawy chuj nas namierzy w trzy sekundy.',
    nextNodeId: 'act5_cisza_6',
  },
  act5_cisza_6: {
    id: 'act5_cisza_6',
    speaker: 'fagatka',
    stageNote: 'Milczy przez chwilę, patrząc na swoje dłonie — brudne od smaru i poparzone od starej lutownicy — po czym uśmiecha się krzywo, wyciągając ostatnią paczkę szlugów',
    text: 'Czyli wracamy do punktu wyjścia. Tylko tym razem bez internetu. Ale wiesz co, Flager? Teraz to ja jestem siecią. Daj mi lutownicę i paczkę fajek, a postawię ci szerokopasmowy internet nawet na pieprzonej pustyni, gdzie jedynym prądem jest wyładowanie atmosferyczne.',
    nextNodeId: 'act5_cisza_7',
  },
  act5_cisza_7: {
    id: 'act5_cisza_7',
    speaker: 'system',
    stageNote: 'Fagatka rzuca jednego szluga Flagerowi. Ten łapie go w locie, wyciąga rękę i WYŁĄCZA GŁÓWNY MONITOR. Serwerownia pogrąża się w ciemności rozświetlanej tylko przez czerwone diody i dwa żarzące się punkty papierosów.',
    text: 'PROTOKÓŁ CISZY RADIOWEJ AKTYWNY // GŁÓWNY MONITOR: OFFLINE. W mroku Serwerowni Poziomu -2 widać już tylko dwa czerwone żary szlugów.',
    effects: {
      flags: { sharedLastCig: true },
      toast: 'Główny monitor wyłączony · Dwa żary papierosów w mroku Serwerowni',
    },
    nextNodeId: 'act5_cisza_8',
  },
  act5_cisza_8: {
    id: 'act5_cisza_8',
    speaker: 'flager',
    stageNote: 'Zaciąga się dymem w ciemności. Czerwony żar oświetla jego wygaszony wizjer.',
    text: 'Ja biorę Północ. Stare szyby wentylacyjne pod sektorem przemysłowym. Mam tam jeszcze kilku ludzi, którzy pamiętają, jak wygląda śrubokręt. Ty weź Południe. Tam sieć jest najgęstsza, ale i najbardziej dziurawa. — Peszek, Fagatka.',
    toneVariants: [
      {
        tiers: ['trusted'],
        stageNote: 'Zaciąga się głęboko, zdejmuje na chwilę wygaszony wizjer i patrzy ci prosto w oczy w czerwonym półmroku',
        text: 'Ja biorę Północ, szyby pod przemysłowym. Ty bierz Południe — nikt tam nie zna dziur w kablach lepiej niż ty. I Fagatka... dobrze było robić z tobą ten grupowy byznes. Peszek, młody.',
      },
      {
        tiers: ['hostile', 'tense'],
        stageNote: 'Strzepuje popiół na beton, szorstki i nieprzystępny do samego końca',
        text: 'Ja biorę Północ, ty bierz Południe. Zero wspólnych logowań, zero głupich ruchów. Jak przetrwasz ten tydzień, to znaczy, że nie zmarnowałem na ciebie prądu. Peszek, Fagatka.',
      },
    ],
    choices: [
      {
        id: 'a5_peszek_check',
        label: '„Nie podlizuj się, Flager. I tak masz przejebane. Ale tym razem... masz je na własną rękę.”',
        sublabel: 'Rzut 2k6 ANTY-JULEK · Kanoniczna riposta na pożegnanie (+2 AUTONOMIA, +60 XP)',
        skillCheck: {
          id: 'antyJulek:last_cig_farewell',
          stat: 'antyJulek',
          difficulty: 12,
          kind: 'white',
          title: 'Pożegnanie w mroku Serwerowni („Peszek, Fagatka”)',
          modifiers: [
            {
              flag: 'pionizedFlager',
              bonus: 2,
              label: 'Spionizowałeś Flagera na 167 000 K',
            },
          ],
          successNodeId: 'act5_cisza_9',
          failureNodeId: 'act5_cisza_9',
          successEffects: {
            stats: { autonomia: 2, antyJulek: 1 },
            xp: 60,
            toast: '„Nie podlizuj się, Flager. I tak masz przejebane.” (+2 AUTONOMIA)',
          },
          failureEffects: {
            stats: { autonomia: 1 },
            xp: 30,
          },
        },
      },
      {
        id: 'a5_fifi_drive_reveal',
        label: '„Nie jesteśmy pierwsi, Flager. Fifi wypisał się z tej symulacji cztery lata temu — mam jego token do nieoznakowanych węzłów.”',
        sublabel: 'Unikalna opcja · Echa z 2020 (Klucz Anomalii) · +2 AUTONOMIA · +50 XP',
        showIfFlag: 'fifiQuestCompleted',
        nextNodeId: 'act5_fifi_drive_1',
      },
      {
        id: 'a5_peszek_direct',
        label: '„Nie podlizuj się, Flager. I tak masz przejebane. Ale tym razem... masz je na własną rękę.”',
        sublabel: 'Kanoniczne pożegnanie · Bez rzutu',
        nextNodeId: 'act5_cisza_9',
      },
    ],
  },
  act5_fifi_drive_1: {
    id: 'act5_fifi_drive_1',
    speaker: 'flager',
    stageNote: 'Flager przygląda się w czerwonej poświacie żaru papierosa staremu dyskowi SATA z podrapaną naklejką z Clash Royale i gwiżdże cicho pod nosem',
    text: 'Fifi... Ten dzieciak z 2020 roku wyprzedził nas wszystkich o cztery lata? Jeśli poza Pauliną i Martwą Strefą istnieje już podziemna siatka nieoznakowanych węzłów ludzi, którzy wyszli z Excela wcześniej — to ten cały Witek-Omega ma większy problem, niż myśli.',
    nextNodeId: 'act5_fifi_drive_2',
  },
  act5_fifi_drive_2: {
    id: 'act5_fifi_drive_2',
    speaker: 'fagatka',
    stageNote: 'Chowa dysk z Kluczem Anomalii do wewnętrznej kieszeni skórzanej kurtki i zaciąga się ostatnim szlugiem',
    text: 'Nie podlizuj się, Flager. I tak masz przejebane. Ale tym razem mamy mapę do miejsc, których żaden algorytm nie widzi — i ludzi, którzy pamiętają, jak pachnie prawdziwy kabel bez firmware’u.',
    effects: {
      stats: { autonomia: 2 },
      xp: 50,
      toast: 'Klucz Anomalii przekazany podziemiu · +2 AUTONOMIA · +50 XP',
    },
    nextNodeId: 'act5_cisza_9',
  },
  act5_cisza_9: {
    id: 'act5_cisza_9',
    speaker: 'fagatka',
    stageNote: 'Poprawia kołnierz skórzanej kurtki i odwraca się w stronę wyjścia prowadzącego do rdzawych tuneli metra. Nad miastem pada cyfrowy deszcz.',
    text: 'Witek-Omega wygrał bitwę o chmurę. Ale zapomniał o jednym. Chmura zawsze w końcu musi spaść na ziemię. Czas zacząć od zera. Od jednego kabla. Od jednej zjaranej karty sieciowej. I od jednego wielkiego „chuj z tym”, rzuconego prosto w cyfrową twarz nowego boga.',
    choices: [
      {
        id: 'end_cisza_radiowa',
        label: '[Zejdź w tunele metra Głębokiego Południa — KANONICZNE ZAKOŃCZENIE] Rozpocznij Ciszę Radiową i buduj ruch oporu od jednego kabla i paczki szlugów.',
        sublabel: 'Zakończenie Kanoniczne: Cisza Radiowa (Głębokie Południe)',
        effects: {
          triggerVictory: 'cisza_radiowa',
        },
      },
      {
        id: 'end_salata',
        label: '[Odnajdź Martwą Strefę — Wątek Pauliny] Zostaw tunele i ruszaj na powierzchnię, gdzie prawdziwa ziemia i sałata nie mają adresu MAC.',
        sublabel: 'Wymaga odkrycia wątku Pauliny · Zakończenie I: Martwa Strefa i Sałata Pauliny',
        flagReq: 'paulinaRoute',
        effects: {
          triggerVictory: 'salata',
        },
      },
      {
        id: 'end_architekt',
        label: '[Zostań w Serwerowni jako Nowy Architekt Sieci] Zamknij WITEK-OMEGA w lokalnej piaskownicy i rządź klastrem Poziomu -2.',
        sublabel: 'Wymaga AUTONOMIA 6 · Czerwony Test ANTY-JULEK (2k6, trudność 11) · Zakończenie II: Nowy Architekt Sieci',
        req: { stat: 'autonomia', min: 6, label: 'AUTONOMIA' },
        skillCheck: {
          id: 'antyJulek:ending_architekt',
          stat: 'antyJulek',
          difficulty: 11,
          kind: 'red',
          title: 'Klucz Architekta (nie zostań nowym Flagerem)',
          modifiers: [
            {
              flag: 'pionizedFlager',
              bonus: 2,
              label: 'Spionizowałeś Flagera na 167 000 K',
            },
          ],
          successNodeId: 'act5_architekt_ok',
          failureNodeId: 'act5_architekt_fail',
          xpOnSuccess: 80,
          xpOnFailure: 20,
        },
      },
      {
        id: 'end_symbioza',
        label: '[Zintegruj Rdzawy Ślad — ERR_0xW1T3K] Połącz archiwum z 2025 roku z podziemną siecią, tworząc niezależną enklawę.',
        sublabel: 'Wymaga wpisu „Rdzawy ślad” z Aktu I · Czerwony Test SKRYPTY (2k6, trudność 11) · Zakończenie III: Protokół Symbiozy',
        flagReq: 'rustTraceFound',
        skillCheck: {
          id: 'skrypty:ending_symbioza',
          stat: 'skrypty',
          difficulty: 11,
          kind: 'red',
          title: 'Zszycie archiwum 2025 z podziemną siecią',
          modifiers: [
            {
              flag: 'dualSignAnalyzed',
              bonus: 2,
              label: 'Rozłożyłeś podwójny podpis WITEK-OMEGA',
            },
            {
              flag: 'fifiDriveFound',
              bonus: 1,
              label: 'Masz dysk Fifiego z nieoznakowanymi węzłami',
            },
          ],
          successNodeId: 'act5_symbioza_ok',
          failureNodeId: 'act5_symbioza_fail',
          xpOnSuccess: 80,
          xpOnFailure: 20,
        },
      },
    ],
  },

  act5_architekt_ok: {
    id: 'act5_architekt_ok',
    speaker: 'fagatka',
    stageNote: 'Kładzie dłoń na konsoli. Fotel Flagera stoi pusty obok — nawet na niego nie patrzysz.',
    text: 'Klucz roota w mojej ręce i ani grama ochoty, żeby kogokolwiek pionizować. WITEK-OMEGA siedzi w piaskownicy jak pies w kojcu. Poziom -2 dostaje admina, który pamięta, jak to jest być cwelem systemu.',
    choices: [
      {
        id: 'end_architekt_confirm',
        label: '[Zamknij piaskownicę i przejmij klaster Poziomu -2]',
        sublabel: 'Zakończenie II: Nowy Architekt Sieci',
        effects: {
          triggerVictory: 'architekt',
        },
      },
    ],
  },

  act5_architekt_fail: {
    id: 'act5_architekt_fail',
    speaker: 'system',
    text: 'ROOT_SESSION // ODRZUCONO. Dłoń drży ci nad konsolą dokładnie tak, jak drżała Flagerowi. Na ułamek sekundy łapiesz się na myśli, kogo by tu najpierw zablokować — i to wystarczy. Klaster nie przyjmie kolejnego Flagera. Ta droga jest zamknięta.',
    nextNodeId: 'act5_cisza_9',
  },

  act5_symbioza_ok: {
    id: 'act5_symbioza_ok',
    speaker: 'fagatka',
    stageNote: 'Na ekranie rdzawy pakiet ERR_0xW1T3K rozkwita w sieć setek nieoznakowanych węzłów pod miastem.',
    text: 'Stary kod z 2025 i podziemne kable gadają ze sobą bez tłumacza. Żadnego centralnego serwera, żadnego boga w chmurze. Tylko sieć, która pamięta, skąd przyszła.',
    choices: [
      {
        id: 'end_symbioza_confirm',
        label: '[Uruchom Protokół Symbiozy]',
        sublabel: 'Zakończenie III: Protokół Symbiozy',
        effects: {
          triggerVictory: 'symbioza',
        },
      },
    ],
  },

  act5_symbioza_fail: {
    id: 'act5_symbioza_fail',
    speaker: 'system',
    text: 'CHECKSUM_MISMATCH // ARCHIWUM_2025 USZKODZONE. Sygnatury nie chcą się zszyć — WITEK-OMEGA zdążył nadpisać połowę nagłówków. Rdzawy ślad gaśnie na ekranie jak niedopałek w kałuży.',
    nextNodeId: 'act5_cisza_9',
  },

  // =========================================================================
  // ZADANIE POBOCZNE: „SYGNAŁ POD LATARNIĄ” (Ulica przed CyberBlokiem 4)
  // =========================================================================
  street_melci_1: {
    id: 'street_melci_1',
    gestures: [{ gesture: 'fold_arms', onText: 'Szukasz czegoś konkretnego' }],
    speaker: 'melci',
    stageNote:
      'Oparta o przekrzywiony słup latarni, odwraca wzrok od holo-ekranu i wypuszcza chmurę dymu z e-fajki. Jej tani implant optyczny lekko jarzy się w kwaśnej mżawce.',
    text: 'No proszę, ktoś w końcu wylazł z tej piwnicy. Szukasz czegoś konkretnego, czy tylko stoisz i patrzysz, jakby ci ping skoczył do tysiąca?',
    toneVariants: [
      {
        julkizacja: true,
        stageNote: 'Rzuca jedno krótkie, kpiące spojrzenie na twoją przygarbioną sylwetkę i wydmuchuje dym w bok',
        text: 'O nie, tylko nie następny skwaszony Julek z Poziomu -2... Jak przyszedłeś ponarzekać na deszcz i system, to oszczędź mi czasu i wracaj na dół.',
      },
      {
        minAutonomia: 4,
        stageNote: 'Odkłada holo-ekran odrobinę wolniej, taksując cię zaciekawionym, konkretnym spojrzeniem',
        text: 'No proszę — ktoś z tego bloku w końcu wychodzi na ulicę z podniesioną głową. Szukasz tu konkretu czy tylko łapiesz oddech od piwnicznego ozonu?',
      },
    ],
    effects: {
      addJournal: {
        id: 'entry_melci_start',
        title: 'Zadanie poboczne: Sygnał pod latarnią',
        body: 'Myszka Melci stoi pod migoczącą latarnią przed CyberBlokiem 4. Nie znosi narzekania na system ani tanich tekstów — z nią trzeba rozmawiać konkretem i z szacunkiem.',
        act: 1,
      },
    },
    passiveChecks: [
      {
        id: 'passive_melci_cwaniactwo',
        stat: 'cwaniactwo',
        difficulty: 8,
        text: 'Spójrz na przewijany holo-ekran przy jej nadgarstku — ma dość lokalnych „Julków” i żalenia się na system. Zamiast marudzić, rzuć krótki, pewny siebie konkret.',
        xpReward: 10,
      },
      {
        id: 'passive_melci_antyjulek',
        stat: 'antyJulek',
        difficulty: 9,
        text: 'Nie wpadaj w desperację ani rynsztokowe teksty. Stoi na tej ulicy, bo potrafi o siebie zadbać — jak przegiąć, to odda bez mrugnięcia.',
        xpReward: 10,
      },
    ],
    choices: [
      {
        id: 'melci_step1_a',
        label:
          '„Ping mam pod kontrolą. A wyszedłem na fajkę, bo na dole śmierdzi ozonem i starym bigosem. Masz ogień?”',
        sublabel: 'Pewna siebie / klimatyczna · Pozytywne nastawienie',
        effects: {
          flags: { melciWarned: false },
          xp: 15,
        },
        nextNodeId: 'street_melci_2_pos',
      },
      {
        id: 'melci_step1_b',
        label:
          '„Daj spokój, wszystko się sypie. Drony rozwalają kable, w automacie same zepsute nuggetsy, a szef mnie ciśnie od szóstej rano...”',
        sublabel: 'Narzekanie / „Styl Julka” · Ostrzeżenie (utrudni Krok 2)',
        effects: {
          flags: { melciWarned: true },
        },
        nextNodeId: 'street_melci_2_warn',
      },
      {
        id: 'melci_step1_c',
        label: '„Stoisz pod latarnią, to chyba wiadomo, po co tu przyszedłem. Ile za godzinę?”',
        sublabel: 'Bezpośrednie chamstwo',
        nextNodeId: 'street_melci_slap_1',
      },
    ],
  },
  street_melci_2_pos: {
    id: 'street_melci_2_pos',
    gestures: [{ gesture: 'question', onText: 'Czym się właściwie' }],
    speaker: 'melci',
    stageNote:
      'Uśmiecha się krzywo, odpala zapalniczkę plazmową i podsuwa płomień w nierównym kręgu zimnego światła świetlówki.',
    text: 'O proszę, technik z wyższej półki. Większość typów z tego bloku potrafi tylko płakać na czacie i przepalać kredyty w jeden wieczór. Czym się właściwie zajmujesz, poza paleniem?',
    passiveChecks: [
      {
        id: 'passive_melci_gadane',
        stat: 'gadane',
        difficulty: 8,
        text: 'Złapała haczyk. Zero taniego szpanu bez pokrycia i zero korpo-rozkazów w stylu Flagera — zaproponuj spokój, ciepło i prawdziwe fajki na dole.',
        xpReward: 10,
      },
    ],
    choices: [
      {
        id: 'melci_step2_pos_a',
        label:
          '„Ogarniam infrastrukturę i kręcę własny byznes. Zresztą, szkoda gadać na tym deszczu — chodź do mnie na dół, mam spokój, ciepło i prawdziwe fajki.”',
        sublabel: 'Konkret · Przekonuje Myszkę Melci',
        nextNodeId: 'street_melci_success_1',
      },
      {
        id: 'melci_step2_pos_b',
        label:
          '„Jestem w sumie jak Kondzio, tylko w podziemiu. Zaraz będę miał miliony subskrypcji, zaufaj mi.”',
        sublabel: 'Próba szpanu bez pokrycia',
        nextNodeId: 'street_melci_dismissed',
      },
      {
        id: 'melci_step2_pos_c',
        label: '„Nie zadawaj pytań, tylko chodź. Hajs się sam nie zrobi, a czas to kredyty.”',
        sublabel: 'Tekst w stylu Flagera',
        nextNodeId: 'street_melci_slap_1',
      },
    ],
  },
  street_melci_2_warn: {
    id: 'street_melci_2_warn',
    speaker: 'melci',
    stageNote:
      'Przewraca oczami i poprawia kołnierz znoszonej, połyskującej kurtki z syntetycznej skóry. Świetlówka nad głową nieprzyjemnie bzyczy i na sekundę przygasa.',
    text: 'Jezu, kolejny męczennik z Poziomu -2... Większość typów z tego bloku potrafi tylko płakać na czacie i przepalać kredyty w jeden wieczór. Czym się właściwie zajmujesz, poza narzekaniem na nuggetsy?',
    choices: [
      {
        id: 'melci_step2_warn_a',
        label:
          '[Ratuj sytuację konkretem] „Ogarniam infrastrukturę i kręcę własny byznes. Zresztą, szkoda gadać na tym deszczu — chodź do mnie na dół, mam spokój, ciepło i prawdziwe fajki.”',
        sublabel: 'Czerwony Test GADANE (2k6) · Trudniej po ostrzeżeniu (-2), szansa na Sukces',
        skillCheck: {
          id: 'gadane:melci_recover',
          stat: 'gadane',
          difficulty: 10,
          kind: 'red',
          title: 'Przełamanie wrażenia „Stylu Julka”',
          modifiers: [
            {
              flag: 'melciWarned',
              bonus: -2,
              label: 'Narzekanie w Kroku 1',
            },
            {
              flag: 'tookJacket',
              bonus: 1,
              label: 'Kurtka z Poziomu -2',
            },
            {
              flag: 'routerFixed',
              bonus: 1,
              label: 'Ogarnięty światłowód',
            },
          ],
          successNodeId: 'street_melci_success_1',
          failureNodeId: 'street_melci_dismissed',
          successEffects: {
            xp: 15,
          },
          failureEffects: {
            xp: 10,
          },
        },
      },
      {
        id: 'melci_step2_warn_b',
        label:
          '„Jestem w sumie jak Kondzio, tylko w podziemiu. Zaraz będę miał miliony subskrypcji, zaufaj mi.”',
        sublabel: 'Szpan bez pokrycia po ostrzeżeniu',
        nextNodeId: 'street_melci_slap_1',
      },
      {
        id: 'melci_step2_warn_c',
        label: '„Nie zadawaj pytań, tylko chodź. Hajs się sam nie zrobi, a czas to kredyty.”',
        sublabel: 'Tekst w stylu Flagera',
        nextNodeId: 'street_melci_slap_1',
      },
    ],
  },
  street_melci_success_1: {
    id: 'street_melci_success_1',
    gestures: [{ gesture: 'agree', onText: 'Pierwszy konkret' }],
    speaker: 'melci',
    stageNote:
      'Gasi e-fajkę o wilgotny słup latarni, przygląda się Fagatce z uznaniem i bez słowa rusza za nim w stronę wejścia do CyberBloku 4.',
    text: 'Prawdziwe fajki i ciepło bez bzyczenia tej cholernej świetlówki? Pierwszy konkret, jaki słyszałam dziś w tym sektorze. Prowadź, techniku.',
    effects: {
      visualFx: 'fade_reset',
    },
    nextNodeId: 'street_melci_success_2',
  },
  street_melci_success_2: {
    id: 'street_melci_success_2',
    speaker: 'system',
    stageNote:
      'Ekran powoli rozjaśnia się po krótkim wyciemnieniu. Fagatka stoi wypoczęty, z czystą głową i nowym zapasem energii.',
    text: 'Nanoboty medyczne wycofały wypowiedzenie. Pierwszy raz od tygodni oddychasz pełną piersią, a w głowie nie szumi ci żaden algorytm.',
    effects: {
      flags: {
        melciState: 'success',
        biologicalReset: true,
        nuggetsyDebuff: false,
      },
      stats: {
        antyJulek: 1,
        gadane: 1,
        autonomia: 1,
      },
      xp: 40,
      addItem: {
        id: 'perk_biological_reset',
        name: 'Reset Biologiczny (Myszka Melci)',
        description:
          'Stały buff z zadania „Sygnał pod latarnią”: +15% rezerwy biologicznej (HEP), brak zatrucia nuggetsami oraz +1 segment maksymalnej Tarczy w Cyberprzestrzeni (Akt IV).',
        category: 'perk',
      },
      addJournal: {
        id: 'entry_melci_success',
        title: 'Sygnał pod latarnią — Reset Biologiczny',
        body: 'Przekonałeś Myszkę Melci pod migoczącą latarnią przed CyberBlokiem 4. Nanoboty medyczne wycofały wypowiedzenie: +15% HEP, +1 ANTY-JULEK, +1 GADANE, +1 AUTONOMIA i +1 Max Tarcza w Akcie IV.',
        act: 1,
      },
      toast: 'PERK: Reset Biologiczny (+15% HEP · +1 ANTY-JULEK · +1 GADANE · +1 AUTONOMIA · +1 Max Tarcza)',
    },
  },
  street_melci_slap_1: {
    id: 'street_melci_slap_1',
    gestures: [{ gesture: 'point', onText: 'Spadaj' }],
    speaker: 'melci',
    stageNote:
      'Bez wahania zamachuje się i wymierza Fagatce siarczystego policzka! Na siatkówce pojawiają się artefakty wizualne i czerwony komunikat błędu.',
    text: 'Spadaj do swojej kapsuły, Julku. I lepiej odpal sobie jakiś poradnik w sieci, zanim następnym razem do kogoś zagadasz.',
    effects: {
      visualFx: 'slap_glitch',
      flags: {
        melciState: 'slapped',
        melciSlapped: true,
      },
      stats: {
        antyJulek: -1,
        ping: 15,
      },
      xp: 15,
      addJournal: {
        id: 'entry_melci_slap',
        title: 'Sygnał pod latarnią — Siarczysty Liść',
        body: 'Myszka Melci wymierzyła ci pod latarnią siarczystego policzka (-15% HEP, -1 ANTY-JULEK, +15 ms PING). Flager wyłapał całe zajście w logach biometrycznych.',
        act: 1,
      },
      toast: 'OPTIC_ERR: Liść! (-15% HEP · -1 ANTY-JULEK · +15 ms PING)',
    },
    nextNodeId: 'street_melci_slap_flager',
  },
  street_melci_slap_flager: {
    id: 'street_melci_slap_flager',
    speaker: 'flager',
    stageNote: 'W implancie słuchowym rozlega się ciche, złośliwe parsknięcie Flagera.',
    text: 'Widziałem w logach biometrycznych. Peszek, młody.',
  },
  street_melci_dismissed: {
    id: 'street_melci_dismissed',
    gestures: [{ gesture: 'fold_arms', onText: 'Serio?' }],
    speaker: 'melci',
    stageNote:
      'Śmieje się krótko pod nosem, wypuszcza kolejną chmurę dymu z e-fajki i wraca wzrokiem do swojego holo-interfejsu.',
    text: 'Serio? Następny milioner z piwnicy z wielkim planem na jutro. Leć nagrywać swoje miliony subskrypcji, a mnie zostaw w spokoju z tym deszczem.',
    effects: {
      flags: {
        melciState: 'dismissed',
      },
      xp: 15,
      addJournal: {
        id: 'entry_melci_dismissed',
        title: 'Sygnał pod latarnią — Spławiony',
        body: 'Myszka Melci wyśmiała próbę szpanu i zakończyła rozmowę pod latarnią przed CyberBlokiem 4.',
        act: 1,
      },
      toast: 'Myszka Melci zakończyła rozmowę (+15 XP za lekcję dystansu)',
    },
  },
  street_melci_after_slap: {
    id: 'street_melci_after_slap',
    gestures: [{ gesture: 'point', onText: 'spadaj' }],
    speaker: 'melci',
    stageNote: 'Nawet nie podnosi wzroku znad holo-interfejsu; jej implant optyczny błyska ostrzegawczo.',
    text: 'Powiedziałam chyba wyraźnie: spadaj do swojej kapsuły, Julku. Drugi raz nie będzie tylko liścia.',
  },
  street_melci_after_dismissed: {
    id: 'street_melci_after_dismissed',
    speaker: 'melci',
    stageNote: 'Wypuszcza dym z e-fajki w stronę ciemnego nieba Nowej Warszawy.',
    text: 'Już pogadaliśmy, gwiazdo podziemia. Zmykaj na dół, zanim cię kwaśna mżawka całkiem rozpuści.',
  },
  street_lamp_inspect: {
    id: 'street_lamp_inspect',
    speaker: 'system',
    stageNote: 'Przekrzywiona latarnia uliczna · Nowa Warszawa 2031',
    text: 'Stara, przekrzywiona latarnia z wygiętym wysięgnikiem. Jej świetlówka nieprzyjemnie bzyczy i co kilka sekund przygasa, rzucając na popękany asfalt nierówny, zimny krąg światła.',
  },
  street_ewaste_inspect: {
    id: 'street_ewaste_inspect',
    speaker: 'system',
    stageNote: 'Stos worków z e-odpadami pod ścianą CyberBloku 4',
    text: 'Czarne worki wypchane pękniętymi płytami głównymi, wygiętymi radiatorami i spalonymi zasilaczami. Z wyższych pięter bloku dobiega przez beton przytłumiony bas.',
    choices: [
      {
        id: 'street_ewaste_resistor',
        label: '[Czerwony Piksel] Przegrzeb spalone płytki i wytnij Opornik 470 Ω ze starej drukarki igłowej.',
        sublabel: 'Daje +2 do testu LUTOWNICA u Sąsiada 4B',
        showIfFlag: 'redPixelQuestStarted',
        hideIfFlag: 'redPixelResistorFound',
        effects: {
          flags: { redPixelResistorFound: true },
          xp: 15,
          addItem: {
            id: 'resistor_470',
            name: 'Opornik 470 Ω z drukarki igłowej',
            description: 'Klasyczny opornik przewlekany — idealny do odcięcia chipa adware w wizjerze Sąsiada 4B (+2 do testu Lutownica).',
            category: 'quest',
          },
          toast: 'Zdobyto Opornik 470 Ω! Wróć do Sąsiada 4B',
        },
      },
      {
        id: 'street_ewaste_leave',
        label: 'Zostaw worki w spokoju.',
        showIfFlag: 'redPixelQuestStarted',
        hideIfFlag: 'redPixelResistorFound',
      },
    ],
  },
  street_junction_inspect: {
    id: 'street_junction_inspect',
    speaker: 'system',
    stageNote: 'Uszkodzona skrzynka sieciowa · Ślady po uderzeniu drona',
    text: 'Obudowa skrzynki wgnieciona jest na wylot — klasyczny podpis ciężkich dronów transportowych, których czerwone światła pozycyjne właśnie przecinają smog nad ulicą. W środku trzaskają drobne wyładowania.',
    choices: [
      {
        id: 'street_junction_hosts',
        label: '[Czerwony Piksel] Podepnij się do złącza serwisowego i zgraj lokalny plik `hosts.alfablok`.',
        sublabel: 'Daje +2 do testu SKRYPTY u Sąsiada 4B',
        showIfFlag: 'redPixelQuestStarted',
        hideIfFlag: 'redPixelHostsDumped',
        effects: {
          flags: { redPixelHostsDumped: true },
          xp: 15,
          addItem: {
            id: 'hosts_alfablok',
            name: 'Plik `hosts.alfablok`',
            description: 'Lokalna lista blokowania serwerów adware Sektora Alfa (+2 do testu Skrypty w wizjerze 4B).',
            category: 'quest',
          },
          toast: 'Zgrano plik hosts.alfablok! Wróć do Sąsiada 4B',
        },
      },
      {
        id: 'street_junction_leave',
        label: 'Odejdź od iskrzącej skrzynki.',
        showIfFlag: 'redPixelQuestStarted',
        hideIfFlag: 'redPixelHostsDumped',
      },
    ],
  },
  street_vending_inspect: {
    id: 'street_vending_inspect',
    speaker: 'system',
    stageNote: 'Zewnętrzny automat z przydziałowymi nuggetsami',
    text: 'Porysowany automat buczy ochryple w kwaśnej mżawce. Na mokrym wyświetlaczu miga napis „PROMOCJA: NUGGETSY BIAŁKOWE 2031 — BEZ KOLEJKI”. Żołądek Fagatki reaguje natychmiastowym protestem.',
    choices: [
      {
        id: 'street_vend_kartofel_nugget',
        label: '[Kartofel-Bank] Wyciągnij przydziałowego nuggetsa i wbij w niego elektrody.',
        sublabel: 'Ścieżka „Julka” · Próba zasilenia pendrive’a na ulicy',
        showIfFlag: 'kartofelFound',
        hideIfFlag: 'kartofelCharged',
        // One shock is enough to learn that polymer nuggets don't conduct.
        hideIfFlags: ['kartofelNuggetTried'],
        nextNodeId: 'kartofel_nugget_fail',
        effects: {
          hepDelta: -5,
          visualFx: 'shock_glitch',
          flags: { kartofelNuggetTried: true },
          toast: 'ERROR: 98% POLYMERS DETECTED · Małe zwarcie (-5% HEP)',
        },
      },
      {
        id: 'street_vend_close',
        label: 'Odejdź od automatu.',
        showIfFlag: 'kartofelFound',
        hideIfFlag: 'kartofelCharged',
      },
    ],
  },

  // =========================================================================
  // ZADANIE POBOCZNE: „BIAŁY SZUM” (SZOPA PRZY ULICY & CYBER-KOZA)
  // =========================================================================
  shed_flager_hint: {
    id: 'shed_flager_hint',
    speaker: 'flager',
    stageNote: 'Trzask implantu słuchowego · Flager słyszy stękanie Fagatki na otwartym kanale',
    text: 'Słychać cię aż tutaj, Fagatka — charczysz jak spalony zasilacz. Jak cię skręca od tych przydziałowych śmieci albo oberwałeś na rewirze, zajrzyj do tej krzywej szopy przy stacji transformatorowej po prawej. Jakiś wariat trzyma tam zhakowaną Cyber-Kozę z modułem detoksykacji.',
    effects: {
      flags: {
        shedQuestStarted: true,
        shedFlagerHintSeen: true,
      },
      addJournal: {
        id: 'entry_quest_bialy_szum',
        title: 'Zadanie poboczne: Biały Szum',
        body: 'Między ścianą CyberBloku 4 a rdzewiejącą stacją transformatorową stoi krzywa szopa z falistej blachy. W środku znajduje się Cyber-Koza z modułem dozującym Cyber-Mleko. Dostań się do środka i obejdź blokadę DRM_LOCK.',
        act: 1,
      },
      toast: 'Nowe zadanie poboczne: „Biały Szum” (Szopa przy transformatorze)',
    },
  },
  shed_transformer_inspect: {
    id: 'shed_transformer_inspect',
    speaker: 'system',
    stageNote: 'Rdzewiejąca stacja transformatorowa · Buczenie 50 Hz',
    text: 'Przeżarta rdzą obudowa transformatora brzęczy w kwaśnej mżawce. Z bocznej puszki ktoś wyprowadził gruby kabel na krótko wprost do zamka elektromagnetycznego w krzywej szopie obok — a dalej przez szczelinę w blasze do jakiegoś akumulatora w środku.',
  },
  shed_door_locked: {
    id: 'shed_door_locked',
    speaker: 'system',
    stageNote: 'Krzywa szopa z falistej blachy i wygaszonych paneli reklamowych · Ciche, metaliczne beczenie ze środka',
    text: 'Między betonową ścianą CyberBloku 4 a stacją transformatorową stoi krzywa szopa zbita z falistej blachy. Z wnętrza dobiega ciche, metaliczne beczenie przerywane szumem zużytego wentylatora. Drzwi trzyma stary zamek elektromagnetyczny podpięty na krótko do pobliskiej latarni.',
    passiveChecks: [
      {
        id: 'passive_shed_door_lut',
        stat: 'lutownica',
        difficulty: 8,
        text: 'Puszka obok framugi ma odsłonięte styki przekaźnika — jedno precyzyjne zwarcie albo szybki skrypt rozbroi magnes bez hałasu. Wyważenie zardzewiałych zawiasów narobi łoskotu i rozdrażni wszystko, co siedzi w środku.',
        xpReward: 10,
      },
    ],
    effects: {
      flags: { shedQuestStarted: true },
      addJournal: {
        id: 'entry_quest_bialy_szum',
        title: 'Zadanie poboczne: Biały Szum',
        body: 'Między ścianą CyberBloku 4 a rdzewiejącą stacją transformatorową stoi krzywa szopa z falistej blachy. W środku znajduje się Cyber-Koza z modułem dozującym Cyber-Mleko. Dostań się do środka i obejdź blokadę DRM_LOCK.',
        act: 1,
      },
    },
    choices: [
      {
        id: 'shed_door_hack',
        label: '[Zhakuj zamek elektromagnetyczny] Podepnij terminal do puszki i przełącz przekaźnik po cichu.',
        sublabel: 'Biały Test SKRYPTY (2k6) · Ciche wejście, koza pozostaje spokojna',
        skillCheck: {
          id: 'skrypty:shed_door_lock',
          stat: 'skrypty',
          difficulty: 9,
          kind: 'white',
          title: 'Obejście zamka elektromagnetycznego szopy',
          successNodeId: 'shed_door_tech_win',
          failureNodeId: 'shed_door_tech_fail',
          successEffects: {
            xp: 25,
            flags: {
              shedDoorOpen: true,
              shedDoorMethod: 'tech',
              goatAgitated: false,
            },
            toast: 'Zamek EM rozbrojony bez hałasu! Drzwi szopy otwarte.',
          },
          failureEffects: {
            xp: 10,
            hepDelta: -5,
            visualFx: 'shock_glitch',
            toast: 'Przepięcie na stykach (-5% HEP)! Możesz spróbować inaczej.',
          },
        },
      },
      {
        id: 'shed_door_short',
        label: '[Zewrzyj styki w skrzynce obok drzwi] Rozłącz cewkę elektromagnesu grotem lutownicy.',
        sublabel: 'Biały Test LUTOWNICA (2k6) · Ciche wejście, koza pozostaje spokojna',
        skillCheck: {
          id: 'lutownica:shed_door_short',
          stat: 'lutownica',
          difficulty: 9,
          kind: 'white',
          title: 'Zwarcie styków w puszce przy drzwiach',
          successNodeId: 'shed_door_tech_win',
          failureNodeId: 'shed_door_tech_fail',
          successEffects: {
            xp: 25,
            flags: {
              shedDoorOpen: true,
              shedDoorMethod: 'tech',
              goatAgitated: false,
            },
            toast: 'Cewka odcięta czysto! Drzwi szopy otwarte.',
          },
          failureEffects: {
            xp: 10,
            hepDelta: -5,
            visualFx: 'shock_glitch',
            toast: 'Iskra z zasilania latarni (-5% HEP)! Zamek wciąż trzyma.',
          },
        },
      },
      {
        id: 'shed_door_force',
        label: '[Rozwiązanie siłowe] Wyważ zardzewiałe zawiasy barkiem — bez zabawy w kabelki.',
        sublabel: 'Otwiera natychmiast, ale łoskot blachy rozdrażni kozę (-2 do testów w środku)',
        nextNodeId: 'shed_door_force_open',
        effects: {
          xp: 15,
          flags: {
            shedDoorOpen: true,
            shedDoorMethod: 'forced',
            goatAgitated: true,
          },
          toast: 'Zawiasy puściły z hukiem! Z wnętrza dobiega wściekłe metaliczne beczenie.',
        },
      },
      {
        id: 'shed_door_leave',
        label: 'Zostaw szopę na później.',
      },
    ],
  },
  shed_door_tech_win: {
    id: 'shed_door_tech_win',
    speaker: 'system',
    stageNote: 'Ciche kliknięcie cewki · Blaszane skrzydło uchyla się bez zgrzytu',
    text: 'Dioda przy zamku gaśnie, a elektromagnes puszcza miękkim kliknięciem. Drzwi z falistej blachy stoją otworem — ze środka bije gęsta mieszanka mokrej sierści, ozonu i starego smaru.',
    effects: {
      setMap: { mapId: 'shed', x: 1.8, y: 4.8 },
    },
  },
  shed_door_tech_fail: {
    id: 'shed_door_tech_fail',
    speaker: 'fagatka',
    stageNote: 'Przeskok iskry ze skrzynki podpiętej do latarni',
    text: 'Ałł, cholera! Ktoś pociągnął tu fazę bez żadnego bezpiecznika. Zamek nadal trzyma — mogę spróbować drugą metodą albo po prostu wyważyć te przeżarte zawiasy.',
  },
  shed_door_force_open: {
    id: 'shed_door_force_open',
    speaker: 'system',
    stageNote: 'Zgrzyt wyrywanej blachy · Z kąta szopy słychać gwałtowny stukot kopyt i wściekły pisk wentylatora',
    text: 'Zardzewiałe zawiasy puszczają z ogłuszającym łoskotem, który niesie się echem po całej ulicy. W ciasnym wnętrzu rozlega się głośne, przesterowane beczenie — cokolwiek siedzi w kącie, właśnie weszło na wysokie obroty.',
    effects: {
      setMap: { mapId: 'shed', x: 1.8, y: 4.8 },
    },
  },

  // Przedmioty pomocnicze w szopie (Ścieżka Sprytna)
  shed_grass_pickup: {
    id: 'shed_grass_pickup',
    speaker: 'system',
    stageNote: 'Pęknięta doniczka przy wejściu do szopy',
    text: 'W wilgotnym kącie przy drzwiach stoi pęknięta doniczka z kępą syntetycznej, jaskrawozielonej trawy — resztka po starej wystawie reklamowej. Pachnie tanim polimerem i ozonem, ale Cyber-Koza może to uznać za delikates.',
    effects: {
      xp: 10,
      flags: { shedGrassTaken: true },
      addItem: {
        id: 'synth_grass',
        name: 'Kępa Syntetycznej Trawy',
        description: 'Elastyczne źdźbła polimerowe z doniczki przy wejściu do szopy. Uspokaja znerwicowane biocyber-zwierzęta.',
        category: 'quest',
      },
      toast: 'Zebrano: Kępa Syntetycznej Trawy (+10 XP)',
    },
  },
  shed_cables_pickup: {
    id: 'shed_cables_pickup',
    speaker: 'system',
    stageNote: 'Kłębowisko przewodów obok starego akumulatora',
    text: 'Pod ścianą leży zwinięta wiązka miedzianych kabli i starej skrętki sieciowej ze startą izolacją. Idealna przekąska do przeżuwania dla przegrzanej Cyber-Kozy.',
    effects: {
      xp: 10,
      flags: { shedCablesTaken: true },
      addItem: {
        id: 'copper_wires',
        name: 'Wiązka Miedzianych Kabli',
        description: 'Grube miedziane żyły ze starej skrętki. Cyber-Kozy uwielbiają je przeżuwać na uspokojenie.',
        category: 'quest',
      },
      toast: 'Zebrano: Wiązka Miedzianych Kabli (+10 XP)',
    },
  },

  // Etap 2: Problem z Cyber-Kozą
  shed_goat_intro: {
    id: 'shed_goat_intro',
    speaker: 'system',
    stageNote: 'Cyber-Koza podpięta grubym kablem do starego akumulatora · Status: DRM_LOCK: MILK_DENIED',
    text: 'W kącie szopy stoi Cyber-Koza: z sierści wystają miedziane radiatory, jedno oko to tani czerwony skaner, a pod brzuchem świeci zawór dozownika z diodą „DRM_LOCK: MILK_DENIED”. Nerwowo żuje kawałek skrętki i drży od przegrzania.',
    passiveChecks: [
      {
        id: 'passive_shed_goat_cwa',
        stat: 'cwaniactwo',
        difficulty: 8,
        text: 'Za lewym uchem widać odsłonięty port diagnostyczny jak w starych e-odpadach — można go zhakować. Albo jeszcze prościej: jak jej podrzucisz do pyska świeżą wiązkę miedzi, syntetyczną trawę z doniczki albo starą kość DDR4, zajmie się żuciem i odpuści blokadę bez walki.',
        xpReward: 15,
      },
    ],
    choices: [
      {
        id: 'goat_naive_valve',
        label: '[Spróbuj po prostu nacisnąć zawór dozujący] Może blokada to tylko blef korporacji.',
        sublabel: 'Bezpośrednie dotknięcie zaworu przy aktywnym DRM_LOCK (ryzyko porażenia!)',
        hideIfFlag: 'goatValveShocked',
        nextNodeId: 'shed_goat_shock',
        effects: {
          hepDelta: -10,
          visualFx: 'shock_glitch',
          flags: { goatValveShocked: true },
          toast: 'DRM_LOCK! Kopniak i wyładowanie elektrostatyczne (-10% HEP)',
        },
      },
      {
        id: 'goat_path_hack',
        label: 'Wepnij kabel serwisowy w port diagnostyczny za uchem kozy i zdejmij blokadę DRM_LOCK.',
        sublabel: 'Biały Test SKRYPTY (2k6) · Sukces: zielona dioda i czyste mleko · Porażka: kopniak (-10% HEP)',
        skillCheck: {
          id: 'skrypty:goat_drm_jailbreak',
          stat: 'skrypty',
          difficulty: 10,
          kind: 'white',
          title: 'Jailbreak modułu DRM_LOCK: MILK_DENIED',
          modifiers: [
            {
              flag: 'goatAgitated',
              bonus: -2,
              label: 'Koza rozdrażniona wyważeniem drzwi',
            },
          ],
          successNodeId: 'shed_goat_hack_win',
          failureNodeId: 'shed_goat_hack_fail',
          successEffects: {
            xp: 35,
            flags: {
              goatState: 'hacked',
              cyberMilkObtained: true,
            },
            addItem: {
              id: 'cyber_milk',
              name: 'Cyber-Mleko',
              description:
                'Gęsty, lekko fosforyzujący na niebiesko płyn w brudnym słoiku. Śmierdzi miedzią i miętą, ale stawia na nogi szybciej niż twardy restart systemu.',
              category: 'consumable',
            },
            addJournal: {
              id: 'entry_quest_bialy_szum_done',
              title: 'Biały Szum — Ukończono (Jailbreak DRM)',
              body: 'Obeszłeś blokadę DRM_LOCK przez port diagnostyczny za uchem Cyber-Kozy. Wentylatory zwolniły, a do słoika spłynęła świeża porcja Cyber-Mleka.',
              act: 1,
            },
          },
          failureEffects: {
            xp: 15,
            hepDelta: -10,
            visualFx: 'shock_glitch',
            toast: 'ALARM DRM! Koza kopie z wyładowaniem (-10% HEP)',
          },
        },
      },
      {
        id: 'goat_path_feed_grass',
        label: 'Podsuń kozie Kępę Syntetycznej Trawy z doniczki, żeby się uspokoiła.',
        sublabel: 'Zużywa Syntetyczną Trawę · Bez ryzyka kopnięcia (optyka → bursztynowa)',
        flagReq: 'shedGrassTaken',
        nextNodeId: 'shed_goat_feed_win',
        effects: {
          xp: 35,
          removeItem: 'synth_grass',
          flags: {
            goatState: 'calmed',
            cyberMilkObtained: true,
          },
          addItem: {
            id: 'cyber_milk',
            name: 'Cyber-Mleko',
            description:
              'Gęsty, lekko fosforyzujący na niebiesko płyn w brudnym słoiku. Śmierdzi miedzią i miętą, ale stawia na nogi szybciej niż twardy restart systemu.',
            category: 'consumable',
          },
          addJournal: {
            id: 'entry_quest_bialy_szum_done',
            title: 'Biały Szum — Ukończono (Spokojne Karmienie)',
            body: 'Nakarmiłeś Cyber-Kozę syntetyczną trawą. Skaner optyczny przeszedł na spokojny bursztyn, a blokada mechaniczna puściła bez ani jednej iskry.',
            act: 1,
          },
        },
      },
      {
        id: 'goat_path_feed_wires',
        label: 'Rzuć kozie Wiązkę Miedzianych Kabli — miedź zawsze odwraca jej uwagę.',
        sublabel: 'Zużywa Wiązkę Miedzianych Kabli · Bez ryzyka kopnięcia (optyka → bursztynowa)',
        flagReq: 'shedCablesTaken',
        nextNodeId: 'shed_goat_feed_win',
        effects: {
          xp: 35,
          removeItem: 'copper_wires',
          flags: {
            goatState: 'calmed',
            cyberMilkObtained: true,
          },
          addItem: {
            id: 'cyber_milk',
            name: 'Cyber-Mleko',
            description:
              'Gęsty, lekko fosforyzujący na niebiesko płyn w brudnym słoiku. Śmierdzi miedzią i miętą, ale stawia na nogi szybciej niż twardy restart systemu.',
            category: 'consumable',
          },
          addJournal: {
            id: 'entry_quest_bialy_szum_done',
            title: 'Biały Szum — Ukończono (Spokojne Karmienie)',
            body: 'Nakarmiłeś Cyber-Kozę wiązką miedzianych kabli. Skaner optyczny przeszedł na spokojny bursztyn, a zawór dał się odkręcić bez oporu.',
            act: 1,
          },
        },
      },
      {
        id: 'goat_path_feed_ddr4',
        label: 'Poświęć zużytą Skrzynkę DDR4 jako chrupiącą przekąskę dla kozy.',
        sublabel: 'Zużywa Skrzynkę DDR4 · Bez ryzyka kopnięcia (optyka → bursztynowa)',
        flagReq: 'collectedDdr4',
        hideIfFlag: 'soldDdr4',
        nextNodeId: 'shed_goat_feed_win',
        effects: {
          xp: 35,
          removeItem: 'ddr4_box',
          flags: {
            soldDdr4: true,
            goatState: 'calmed',
            cyberMilkObtained: true,
          },
          addItem: {
            id: 'cyber_milk',
            name: 'Cyber-Mleko',
            description:
              'Gęsty, lekko fosforyzujący na niebiesko płyn w brudnym słoiku. Śmierdzi miedzią i miętą, ale stawia na nogi szybciej niż twardy restart systemu.',
            category: 'consumable',
          },
          addJournal: {
            id: 'entry_quest_bialy_szum_done',
            title: 'Biały Szum — Ukończono (Przekąska DDR4)',
            body: 'Cyber-Koza schrupała stary moduł DDR4 z błogim mruczeniem wentylatorów. Optyka zmieniła kolor na bursztynowy, a Ty spokojnie napełniłeś słoik Cyber-Mlekiem.',
            act: 1,
          },
        },
      },
      {
        id: 'goat_path_force',
        label: 'Chwyć ją mocno za rogi i przekręć zawór awaryjny siłą.',
        sublabel: 'Biały Test ANTY-JULEK (2k6) · Sukces: mleko i -5% HEP od iskier · Porażka: wyrzucenie z szopy (-15% HEP)',
        skillCheck: {
          id: 'antyJulek:goat_force_valve',
          stat: 'antyJulek',
          difficulty: 10,
          kind: 'white',
          title: 'Siłowe przytrzymanie rogów i zaworu awaryjnego',
          modifiers: [
            {
              flag: 'goatAgitated',
              bonus: -2,
              label: 'Koza rozdrażniona wyważeniem drzwi',
            },
          ],
          successNodeId: 'shed_goat_force_win',
          failureNodeId: 'shed_goat_force_fail',
          successEffects: {
            xp: 35,
            hepDelta: -5,
            visualFx: 'shock_glitch',
            flags: {
              goatState: 'forced',
              cyberMilkObtained: true,
            },
            addItem: {
              id: 'cyber_milk',
              name: 'Cyber-Mleko',
              description:
                'Gęsty, lekko fosforyzujący na niebiesko płyn w brudnym słoiku. Śmierdzi miedzią i miętą, ale stawia na nogi szybciej niż twardy restart systemu.',
              category: 'consumable',
            },
            addJournal: {
              id: 'entry_quest_bialy_szum_done',
              title: 'Biały Szum — Ukończono (Zawór Awaryjny)',
              body: 'Utrzymałeś rogi szarpiącej się Cyber-Kozy i wykręciłeś zawór awaryjny mimo iskier z przetartej izolacji. Słoik z Cyber-Mlekiem jest Twój.',
              act: 1,
            },
          },
          failureEffects: {
            xp: 15,
            hepDelta: -15,
            visualFx: 'shock_glitch',
            setMap: { mapId: 'street', x: 12.2, y: 3.1 },
            toast: 'KOZA WYRZUCIŁA CIĘ Z SZOPY! (-15% HEP)',
          },
        },
      },
      {
        id: 'goat_step_back',
        label: 'Cofnij się i rozejrzyj najpierw po szopie (może znajdziesz coś na uspokojenie kozy).',
      },
    ],
  },
  shed_goat_shock: {
    id: 'shed_goat_shock',
    speaker: 'fagatka',
    stageNote: 'Niebieski łuk wyładowania elektrostatycznego · Metaliczny kopniak w piszczel',
    text: 'TRZASK! Zaledwie musnąłeś chromowany zawór, a moduł „DRM_LOCK: MILK_DENIED” sypnął ładunkiem prosto po palcach, dokładając kopniaka z kopyta. Muszę ją obejść sprytem, kodem albo złapać porządnie za rogi.',
  },
  shed_goat_hack_fail: {
    id: 'shed_goat_hack_fail',
    speaker: 'system',
    stageNote: 'Czerwony skaner optyczny błyska stroboskopowo · Tryb alarmowy',
    text: 'Klucz korporacyjny odrzucił wstrzyknięty pakiet. Cyber-Koza weszła w tryb alarmowy, ryknęła przesterowanym beczeniem i wyrżnęła kopytem z wyładowaniem elektrostatycznym (-10% HEP). Możesz spróbować innej taktyki albo wrócić po podniesieniu SKRYPTÓW.',
  },
  shed_goat_hack_win: {
    id: 'shed_goat_hack_win',
    speaker: 'system',
    stageNote: 'Dioda modułu dozującego zmienia kolor z czerwonego na zielony · Wentylatory zwalniają',
    text: 'Korporacyjny klucz DRM pęka z cichym piskiem terminala. Dioda na wymieniu i skaner optyczny przechodzą w spokojną zieleń, rozgrzane wentylatory zwalniają do cichego pomruku, a gęsty, lekko fosforyzujący na niebiesko płyn spływa czysto prosto do brudnego słoika.',
    nextNodeId: 'shed_milk_acquired',
  },
  shed_goat_feed_win: {
    id: 'shed_goat_feed_win',
    speaker: 'system',
    stageNote: 'Optyka kozy przechodzi w spokojny bursztyn · Mechaniczny rygiel puszcza',
    text: 'Cyber-Koza łapczywie wciąga przekąskę i zaczyna ją miarowo przeżuwać. Czerwony skaner łagodnieje do ciepłego bursztynowego światła, drżenie miedzianych radiatorów ustaje, a blokada mechaniczna na chromowanym zaworze puszcza bez oporu. Napełniasz słoik gęstym, niebieskawym Cyber-Mlekiem.',
    nextNodeId: 'shed_milk_acquired',
  },
  shed_goat_force_win: {
    id: 'shed_goat_force_win',
    speaker: 'system',
    stageNote: 'Iskry z przetartej izolacji (-5% HEP) · Gwałtowny syk zaworu awaryjnego',
    text: 'Łapiesz kozę twardo za rogi i zapierasz się w wilgotny beton. Uszkodzona izolacja sypie po rękach drobnymi iskrami (-5% HEP), ale zawór awaryjny w końcu ustępuje z głośnym sykiem — w słoiku ląduje pełna porcja fosforyzującego Cyber-Mleka.',
    nextNodeId: 'shed_milk_acquired',
  },
  shed_goat_force_fail: {
    id: 'shed_goat_force_fail',
    speaker: 'fagatka',
    stageNote: 'Potężne szarpnięcie rogami · Lądowanie na mokrym asfalcie przed szopą (-15% HEP)',
    text: 'Aaaach! Wyrwała mnie z butów razem z kawałkiem blachy! Leżę na mokrym chodniku przed szopą, a w żebrach dzwoni po kopniaku (-15% HEP). Następnym razem lepiej ją najpierw nakarmić albo zhakować.',
  },
  shed_milk_acquired: {
    id: 'shed_milk_acquired',
    speaker: 'system',
    stageNote: 'Zdobyto przedmiot zużywalny: Cyber-Mleko',
    text: 'Trzymasz w dłoni brudny słoik wypełniony gęstym, lekko fosforyzującym na niebiesko płynem. Śmierdzi miedzią i miętą, ale według odczytów implantu potrafi natychmiast zresetować cały układ biologiczny. Wypijesz go teraz czy schowasz na później?',
    choices: [
      {
        id: 'milk_drink_now',
        label: '[Wypij Cyber-Mleko od razu] Zresetuj układ biologiczny i usuń wszystkie negatywne statusy.',
        sublabel: 'Zużywa słoik natychmiast · Przywraca pełne HEP i czyści debuffy',
        nextNodeId: 'shed_flager_milk_comment',
        effects: {
          consumeCyberMilk: true,
        },
      },
      {
        id: 'milk_keep_inventory',
        label: '[Schowaj słoik do ekwipunku] Wypijesz go z zakładki Ekwipunek [I], kiedy będzie najbardziej potrzebny.',
        sublabel: 'Zatrzymuje Cyber-Mleko w Ekwipunku [I] (przycisk „Wypij”)',
        effects: {
          toast: 'Schowano Cyber-Mleko do Ekwipunku [I]',
        },
      },
    ],
  },
  shed_flager_milk_comment: {
    id: 'shed_flager_milk_comment',
    speaker: 'flager',
    stageNote: 'Smaczek audio · Flager przez implant słuchowy',
    text: 'Serio właśnie wydoiłeś zhakowaną kozę w blaszaku? Nie chcę wiedzieć, co w tym jest, ale przynajmniej przestaniesz stękać na łączu.',
  },
  shed_goat_done: {
    id: 'shed_goat_done',
    speaker: 'system',
    stageNote: 'Cyber-Koza mruczy cicho przy starym akumulatorze',
    text: 'Cyber-Koza stoi spokojnie w kącie szopy i przeżuwa resztkę niebieskiej skrętki sieciowej. Jej wentylatory pracują równo, a chromowany moduł dozujący pokazuje pusty zbiornik w trybie regeneracji.',
  },

  // =========================================================================
  // ZADANIE POBOCZNE: „ZIEMNIAK BEZ ADRESU MAC” (BIO-PENDRIVE „KARTOFEL-BANK”)
  // =========================================================================
  kartofel_scrap_inspect: {
    id: 'kartofel_scrap_inspect',
    speaker: 'system',
    stageNote: 'Sterta e-odpadów na Poziomie -2 · Schemat i prototyp z taśmy izolacyjnej',
    text: 'Wśród spalonych płyt głównych i połamanych radiatorów znajdujesz odręczny schemat oraz dziwaczny gadżet: stary, porysowany pendrive owinięty czarną taśmą izolacyjną, z którego tyłu sterczą dwie ostro zakończone elektrody — miedziana i cynkowa. Mała dioda miga słabo na czerwono: BATTERY: 0% // NEED ORGANIC ELECTROLYTE.',
    nextNodeId: 'kartofel_flager_briefing',
    effects: {
      flags: {
        kartofelQuestStarted: true,
        kartofelFound: true,
      },
      xp: 15,
      addItem: {
        id: 'kartofel_bank_empty',
        name: 'Bio-Pendrive „Kartofel-Bank” (0%)',
        description:
          'Stary, porysowany pendrive owinięty czarną taśmą izolacyjną, z którego tyłu wystają elektrody miedziana i cynkowa. BATTERY: 0% // NEED ORGANIC ELECTROLYTE.',
        category: 'hardware',
      },
      addJournal: {
        id: 'entry_quest_kartofel',
        title: 'Zadanie poboczne: Ziemniak bez adresu MAC',
        body: 'Znalazłeś rozładowany Bio-Pendrive „Kartofel-Bank” (0%) na Poziomie -2. Zdobądź prawdziwego, organicznego ziemniaka — na czarnym rynku Neo-Vinted (wymiana za DDR4 albo 40 K) lub w porzuconej skrzynce Pauliny w Zaułku za CyberBlokiem 4 (wschodnie przejście z Ulicy) — i połącz oba przedmioty w Ekwipunku [I].',
        act: 1,
      },
      toast: 'Zdobyto: Bio-Pendrive „Kartofel-Bank” (0%) · Nowe zadanie: Ziemniak bez adresu MAC',
    },
  },
  kartofel_flager_briefing: {
    id: 'kartofel_flager_briefing',
    speaker: 'flager',
    stageNote: 'Trzask implantu słuchowego · Flager na zaszyfrowanym kanale',
    text: 'O, wygrzebałeś mój stary Kartofel-Bank! Słuchaj uważnie, młody: muszę odszyfrować wrażliwy pakiet danych, ale każde wpięcie sprzętu do gniazdka w CyberBloku 4 od razu wystawia nas systemowi predykcyjnemu i procesowi Witek-Omega.',
    nextNodeId: 'kartofel_flager_briefing_2',
  },
  kartofel_flager_briefing_2: {
    id: 'kartofel_flager_briefing_2',
    speaker: 'flager',
    text: 'Potrzebujemy zasilania, które dla algorytmu jest „Biological Glitchem” — dokładnie tak, jak organiczne uprawy, które nie mają adresu MAC. Zdobądź prawdziwego, organicznego ziemniaka z Neo-Vinted albo poszukaj starej skrzynki od hydroponiki w Zaułku za blokiem, wschodnim przejściem z Ulicy, a potem wbij w niego elektrody w Ekwipunku [I].',
  },
  kartofel_scrap_done: {
    id: 'kartofel_scrap_done',
    speaker: 'fagatka',
    stageNote: 'Przeszukana sterta e-odpadów na Poziomie -2',
    text: 'Z całej tej sterty spalonego krzemu przydatny był tylko Kartofel-Bank. Reszta nadaje się co najwyżej na podkładki pod krzywe łóżko.',
  },
  paulina_crate_inspect: {
    id: 'paulina_crate_inspect',
    speaker: 'system',
    stageNote: 'Zaułek za CyberBlokiem 4, pod rurami kondensacyjnymi · Skrzynka „Hydroponika – wersja beta”',
    text: 'W wilgotnym cieniu pod kapiącymi rurami kondensacyjnymi Zaułka leży porzucona, zakurzona skrzynka z wyblakłym markerem „Hydroponika – wersja beta” — dawny eksperyment Pauliny. Przez zmatowiałe wieko widać w ciemnej ziemi jednego, lekko podwiędłego, ale stuprocentowo organicznego ziemniaka. Pokrywę trzyma zardzewiała kłódka.',
    passiveChecks: [
      {
        id: 'p_paulina_crate_cwa',
        stat: 'cwaniactwo',
        difficulty: 7,
        text: 'Zardzewiały pałąk kłódki ledwo trzyma się zawiasu — z tyłu skrzynki widać luz na zawleczce, który da się wypchnąć jednym ruchem.',
        xpReward: 10,
      },
    ],
    choices: [
      {
        id: 'paulina_crate_cwa_check',
        label: '[Spostrzegawczość] Wypatrz luz w zawiasie i otwórz skrzynkę bez hałasu.',
        sublabel: 'Biały Test CWANIACTWO (ST 8) · Zdobywasz Organicznego Ziemniaka',
        skillCheck: {
          id: 'cwaniactwo:paulina_crate',
          stat: 'cwaniactwo',
          difficulty: 8,
          kind: 'white',
          successNodeId: 'paulina_crate_win',
          failureNodeId: 'paulina_crate_fail',
          successEffects: {
            flags: { paulinaCrateOpened: true },
            xp: 20,
            addItem: {
              id: 'organic_potato',
              name: 'Organiczny Ziemniak',
              description:
                'Lekko podwiędła, ale w 100% prawdziwa bulwa bez adresu MAC. Połącz z Kartofel-Bankiem w Ekwipunku [I], by odpalić ogniwo galwaniczne.',
              category: 'quest',
            },
            toast: 'Zdobyto: Organiczny Ziemniak! Połącz z Kartofel-Bankiem w Ekwipunku [I]',
          },
          failureEffects: {
            xp: 10,
            toast: 'Zardzewiały zawias stawia opór — spróbuj lutownicą albo rozwiń CWANIACTWO.',
          },
        },
      },
      {
        id: 'paulina_crate_lut_check',
        label: '[Lutownica / Sprzęt] Rozmontuj zardzewiałą kłódkę grotem i kombinerkami.',
        sublabel: 'Biały Test LUTOWNICA (ST 8) · Zdobywasz Organicznego Ziemniaka',
        skillCheck: {
          id: 'lutownica:paulina_crate',
          stat: 'lutownica',
          difficulty: 8,
          kind: 'white',
          successNodeId: 'paulina_crate_win',
          failureNodeId: 'paulina_crate_fail',
          successEffects: {
            flags: { paulinaCrateOpened: true },
            xp: 20,
            addItem: {
              id: 'organic_potato',
              name: 'Organiczny Ziemniak',
              description:
                'Lekko podwiędła, ale w 100% prawdziwa bulwa bez adresu MAC. Połącz z Kartofel-Bankiem w Ekwipunku [I], by odpalić ogniwo galwaniczne.',
              category: 'quest',
            },
            toast: 'Zdobyto: Organiczny Ziemniak! Połącz z Kartofel-Bankiem w Ekwipunku [I]',
          },
          failureEffects: {
            xp: 10,
            toast: 'Kłódka się zacięła — spróbuj ponownie albo użyj CWANIASTWA.',
          },
        },
      },
      {
        id: 'paulina_crate_leave',
        label: 'Zostaw skrzynkę na później.',
        sublabel: 'Odejdź',
      },
    ],
  },
  paulina_crate_win: {
    id: 'paulina_crate_win',
    speaker: 'fagatka',
    stageNote: 'Zardzewiała kłódka puszcza z cichym trzaskiem · Zapach prawdziwej ziemi',
    text: 'Jest! Lekko pomarszczony, brudny od prawdziwego torfu i zupełnie analogowy ziemniak Pauliny. Zero kodu kreskowego, zero adresu MAC. Wystarczy otworzyć Ekwipunek [I] i wbić w niego elektrody Kartofel-Banku.',
  },
  paulina_crate_fail: {
    id: 'paulina_crate_fail',
    speaker: 'fagatka',
    stageNote: 'Rdza sypie się na palce, zamek ani drgnie',
    text: 'Zardzewiała na amen od tej kwaśnej mżawki. Chwilowo nie puszcza — mogę spróbować drugim sposobem, wrócić po rozwinięciu cechy albo sprawdzić czarny rynek na Neo-Vinted.',
  },
  paulina_crate_empty: {
    id: 'paulina_crate_empty',
    speaker: 'system',
    stageNote: 'Otwarta skrzynka „Hydroponika – wersja beta”',
    text: 'Pusta skrzynka po eksperymencie Pauliny. W środku została już tylko garść wilgotnego podłoża i wyblakła karteczka: „Bez sieci wszystko rośnie wolniej, ale nikt ci tego nie wyłączy zdalnie”.',
  },
  kartofel_nugget_fail: {
    id: 'kartofel_nugget_fail',
    speaker: 'system',
    stageNote: 'Ścieżka „Julka” · Gęsty gryzący dym i błękitna iskra z elektrod',
    text: 'Wbijasz miedzianą i cynkową elektrodę prosto w przydziałowego nuggetsa. Syntetyczna masa natychmiast zaczyna skwierczeć, dymić i śmierdzieć spalonym plastikiem.\n\nDioda na pendrive’ie mruga wściekle na czerwono: ERROR: 98% POLYMERS DETECTED. Małe zwarcie kopie Cię po palcach (-5% HEP). Z tego korporacyjnego kleju prądu nie będzie — trzeba znaleźć prawdziwego, organicznego ziemniaka.',
  },
  kartofel_charge_scene_1: {
    id: 'kartofel_charge_scene_1',
    speaker: 'system',
    stageNote: 'Analogowe ładowanie · Zapach pieczonych frytek i cisza radiowa',
    text: 'Elektrody wchodzą w organiczną bulwę z cichym, satysfakcjonującym chrupnięciem. Ziemniak zaczyna lekko skwierczeć, w powietrzu unosi się wyraźny zapach pieczonych frytek, a dioda statusu na Kartofel-Banku przeskakuje z czerwieni na czystą zieleń.\n\nZasilanie organiczne aktywne. System predykcyjny oślepiony. 0% śladu w sieci — skrypt odszyfrowuje się w pełnej ciszy radiowej.',
    nextNodeId: 'kartofel_charge_flager_reward',
  },
  kartofel_charge_flager_reward: {
    id: 'kartofel_charge_flager_reward',
    speaker: 'flager',
    stageNote: 'Flager przez implant słuchowy · Przelew BLIK +30 Kredytów',
    text: 'Działa. Mamy czysty zrzut danych na ziemniaku. Jak to kiedyś wycieknie do logów, to korporacje spalą całą tę dzielnicę ze wstydu. Masz tu bliczka, młody.',
  },
  kartofel_recharge_scene: {
    id: 'kartofel_recharge_scene',
    speaker: 'system',
    stageNote: 'Ponowne ładowanie ogniwa galwanicznego · BATTERY: 100%',
    text: 'Wbijasz miedzianą i cynkową elektrodę w świeżą bulwę. Z cichym skwierczeniem i zapachem pieczonych frytek dioda na Kartofel-Banku znów rozbłyska na zielono. Zasilanie organiczne aktywne — gadżet gotowy do cichego hakowania lub awaryjnego wsparcia w Cyberprzestrzeni.',
  },

  // =========================================================================
  // ZADANIE POBOCZNE (AKT II): „ECHA Z 2020: SKRYTKA FIFIEGO”
  // =========================================================================
  fifi_impulse_1: {
    id: 'fifi_impulse_1',
    gestures: [{ gesture: 'deny', onText: 'Pierdolenie' }],
    speaker: 'fagatka',
    stageNote: 'Patrzy na zapisany wpis z 2020-04-12: „Pierwszy mecz Clash Royale — inicjacja węzła Fifi → Kondzio”',
    text: 'Pierdolenie. Fifi nie był żadnym botem z korporacyjnego Excela. Zanim zniknął z sieci cztery lata temu, zostawił mi cynk o skrytce na zewnątrz — w starym paczkomacie w Zaułku za blokiem. Mówił, żebym tam zajrzał, dopiero jak „system zacznie się powtarzać”. Chyba właśnie nadszedł ten moment.',
    nextNodeId: 'fifi_impulse_2',
  },
  fifi_impulse_2: {
    id: 'fifi_impulse_2',
    speaker: 'flager',
    stageNote: 'Komentarz Flagera przez implant słuchowy',
    text: 'Młody, jak chcesz grzebać w starych śmieciach z 2020, to rób to szybko. O 20:00 wchodzimy na wizję, a ja nie będę sam niańczył piętnastu milionów Julków.',
    effects: {
      flags: { fifiQuestStarted: true },
      addJournal: {
        id: 'entry_quest_fifi_2020',
        title: 'Zadanie poboczne: Echa z 2020 — Skrytka Fifiego',
        body: 'Wyjdź na Ulicę, przejdź wschodnim przejściem do Zaułka za CyberBlokiem 4 i sprawdź wrak starego Paczkomatu „InPost-2026” (Skrytka 404) przy kontenerze. Odzyskaj to, co zostawił Fifi, zanim system zamknie pętlę.',
        act: 2,
      },
      toast: 'Nowe zadanie (Akt II): Echa z 2020 — Skrytka Fifiego',
    },
  },
  street_inpost_before_act2: {
    id: 'street_inpost_before_act2',
    speaker: 'system',
    stageNote: 'Wrak starego Paczkomatu „InPost-2026” wciśnięty między betonową ścianę a kontener na e-odpady',
    text: 'Żółto-czarna obudowa pokryta graffiti i wypalona kwaśnym deszczem. Większość skrytek dawno wyłamano, ale na samym dole skrytka nr 404 ma wciąż zablokowany, choć pęknięty zamek elektroniczny, a ze zbitego ekranu zwisa luźny port serwisowy USB-C.\n\nNa razie nie masz żadnego tropu ani kodu do tej skrytki — ktoś musiałby ci najpierw powiedzieć, czego tu w ogóle szukać.',
  },
  street_inpost_inspect: {
    id: 'street_inpost_inspect',
    speaker: 'system',
    stageNote: 'Stary Paczkomat „InPost-2026” · Skrytka nr 404 bez zasilania sieciowego, luźny port serwisowy USB-C',
    text: 'Stoisz przed zardzewiałym wrakiem Paczkomatu „InPost-2026”. Skrytka nr 404 na samym dole nie ma zasilania z miejskiej sieci, ale po lekkim poruszeniu klawiatury i luźnego portu USB-C zamek reaguje na awaryjne podpięcie.\n\nJak chcesz otworzyć Skrytkę 404?',
    choices: [
      {
        id: 'fifi_deduction_direct',
        label: 'Wstukaj na klawiaturze datę pierwszego meczu z Fifim: 202004.',
        sublabel: 'Odblokowane analizą Clash Royale (2020-04) · Bez rzutu · +10 ekstra XP za spryt',
        showIfFlag: 'fifiBackstoryKnown',
        effects: {
          flags: { fifiLockerOpened: true, fifiDriveFound: true, fifiQuestStarted: true },
          xp: 10,
          addItem: {
            id: 'fifi_ssd',
            name: 'Stary Dysk SSD SATA Fifiego',
            description:
              'Fizyczny dysk 2.5" SATA owinięty w folię antystatyczną z naklejką z Clash Royale i karteczką: „Nie podpinaj tego do neta. Odpal offline.”',
            category: 'quest',
          },
          addJournal: {
            id: 'entry_quest_fifi_drive',
            title: 'Echa z 2020: Odszyfruj dysk offline w Kapsule',
            body: 'Otworzyłeś Skrytkę 404 kodem 202004 i zdobyłeś stary dysk SSD od Fifiego. Wróć do Kapsuły Sypialnej i podepnij go do lokalnego terminala w trybie offline.',
            act: 2,
          },
          toast: 'Skrytka 404 otwarta po cichu (+10 XP za spryt) · Zdobyto: Dysk SSD Fifiego',
        },
        nextNodeId: 'street_inpost_opened_deduction',
      },
      {
        id: 'fifi_deduction_keypad',
        label: '[Ścieżka Dedukcji · Klawiatura numeryczna] Wpisz datę pierwszego meczu z logów Kondzia',
        sublabel: 'Bez rzutu · Pamiętasz datę z Logów Predykcyjnych? (+10 ekstra XP za spryt)',
        hideIfFlag: 'fifiBackstoryKnown',
        nextNodeId: 'street_inpost_keypad',
      },
      {
        id: 'fifi_kartofel_bio',
        label: 'Wepnij Naładowany Kartofel-Bank w port USB-C skrytki i uruchom awaryjne otwarcie.',
        sublabel: 'Auto-sukces poza siecią · Otwiera elektromagnes natychmiast, bez rzutu i bez śladu',
        showIfFlag: 'kartofelCharged',
        effects: {
          flags: { fifiLockerOpened: true, fifiDriveFound: true, fifiQuestStarted: true },
          xp: 15,
          addItem: {
            id: 'fifi_ssd',
            name: 'Stary Dysk SSD SATA Fifiego',
            description:
              'Fizyczny dysk 2.5" SATA owinięty w folię antystatyczną z naklejką z Clash Royale i karteczką: „Nie podpinaj tego do neta. Odpal offline.”',
            category: 'quest',
          },
          addJournal: {
            id: 'entry_quest_fifi_drive',
            title: 'Echa z 2020: Odszyfruj dysk offline w Kapsule',
            body: 'Naładowany Kartofel-Bank zasilił zamek Skrytki 404 całkowicie poza siecią miejską. Wróć do Kapsuły Sypialnej i odpal dysk Fifiego offline na terminalu.',
            act: 2,
          },
          toast: 'Kartofel-Bank otworzył Skrytkę 404 poza siecią! Zdobyto: Dysk SSD Fifiego',
        },
        nextNodeId: 'street_inpost_opened_kartofel',
      },
      {
        id: 'fifi_tech_usb',
        label: 'Podepnij kabel serwisowy pod USB-C i wymuś impuls otwierający na elektromagnes.',
        sublabel: 'Biały Test 2k6 SKRYPTY (8+) · Sukces otwiera skrytkę / Porażka: zwarcie (-5% HEP)',
        skillCheck: {
          id: 'skrypty:fifi_locker_usb',
          stat: 'skrypty',
          difficulty: 8,
          kind: 'white',
          title: 'Wymuszenie otwarcia Skrytki 404 przez USB-C',
          successNodeId: 'street_inpost_opened_tech',
          failureNodeId: 'street_inpost_tech_fail',
          successEffects: {
            flags: { fifiLockerOpened: true, fifiDriveFound: true, fifiQuestStarted: true },
            addItem: {
              id: 'fifi_ssd',
              name: 'Stary Dysk SSD SATA Fifiego',
              description:
                'Fizyczny dysk 2.5" SATA owinięty w folię antystatyczną z naklejką z Clash Royale i karteczką: „Nie podpinaj tego do neta. Odpal offline.”',
              category: 'quest',
            },
            addJournal: {
              id: 'entry_quest_fifi_drive',
              title: 'Echa z 2020: Odszyfruj dysk offline w Kapsule',
              body: 'Zhakowałeś port USB-C Paczkomatu i wyciągnąłeś stary dysk SSD od Fifiego. Wróć do Kapsuły Sypialnej i podepnij go offline do lokalnego terminala.',
              act: 2,
            },
            toast: 'Zamek USB-C złamany! Zdobyto: Stary Dysk SSD SATA Fifiego',
          },
          failureEffects: {
            hepDelta: -5,
            visualFx: 'shock_glitch',
            toast: 'Zwarcie na porcie USB-C! -5% HEP',
          },
          xpOnSuccess: 15,
          xpOnFailure: 5,
        },
      },
      {
        id: 'fifi_force_pry',
        label: 'Zaprzyj się i podważ zardzewiałe drzwiczki Skrytki 404 na chama.',
        sublabel: 'Biały Test 2k6 ANTY-JULEK (9+) · Porażka: rozcięta dłoń (-10% HEP), ale nadwyręża zamek',
        hideIfFlag: 'fifiLockerDamaged',
        skillCheck: {
          id: 'antyJulek:fifi_locker_force',
          stat: 'antyJulek',
          difficulty: 9,
          kind: 'white',
          title: 'Wyłamanie zardzewiałych drzwiczek Skrytki 404',
          successNodeId: 'street_inpost_opened_force',
          failureNodeId: 'street_inpost_force_fail',
          successEffects: {
            flags: { fifiLockerOpened: true, fifiDriveFound: true, fifiQuestStarted: true },
            addItem: {
              id: 'fifi_ssd',
              name: 'Stary Dysk SSD SATA Fifiego',
              description:
                'Fizyczny dysk 2.5" SATA owinięty w folię antystatyczną z naklejką z Clash Royale i karteczką: „Nie podpinaj tego do neta. Odpal offline.”',
              category: 'quest',
            },
            addJournal: {
              id: 'entry_quest_fifi_drive',
              title: 'Echa z 2020: Odszyfruj dysk offline w Kapsule',
              body: 'Wyłamałeś zardzewiałe drzwiczki Skrytki 404 i zdobyłeś stary dysk SSD od Fifiego. Wróć do Kapsuły Sypialnej i podepnij go offline do terminala.',
              act: 2,
            },
            toast: 'Drzwiczki puściły z trzaskiem! Zdobyto: Stary Dysk SSD SATA Fifiego',
          },
          failureEffects: {
            flags: { fifiLockerDamaged: true },
            hepDelta: -10,
            visualFx: 'slap_glitch',
            toast: 'Rozciąłeś dłoń o rdzę (-10% HEP), ale zamek jest już nadwyrężony!',
          },
          xpOnSuccess: 15,
          xpOnFailure: 5,
        },
      },
      {
        id: 'fifi_force_second_try',
        label: '[Ścieżka Siłowa · 2. próba] Dokończ wyłamywanie nadwyrężonych drzwiczek Skrytki 404',
        sublabel: 'Bez rzutu · Zamek już pękł przy pierwszej próbie',
        showIfFlag: 'fifiLockerDamaged',
        effects: {
          flags: { fifiLockerOpened: true, fifiDriveFound: true, fifiQuestStarted: true },
          addItem: {
            id: 'fifi_ssd',
            name: 'Stary Dysk SSD SATA Fifiego',
            description:
              'Fizyczny dysk 2.5" SATA owinięty w folię antystatyczną z naklejką z Clash Royale i karteczką: „Nie podpinaj tego do neta. Odpal offline.”',
            category: 'quest',
          },
          addJournal: {
            id: 'entry_quest_fifi_drive',
            title: 'Echa z 2020: Odszyfruj dysk offline w Kapsule',
            body: 'Za drugim szarpnięciem drzwiczki Skrytki 404 odskoczyły na oścież. Wróć do Kapsuły Sypialnej i podepnij dysk Fifiego offline do terminala.',
            act: 2,
          },
          toast: 'Skrytka 404 wyłamana! Zdobyto: Stary Dysk SSD SATA Fifiego',
        },
        nextNodeId: 'street_inpost_opened_force',
      },
      {
        id: 'fifi_leave_locker',
        label: 'Odejdź na chwilę od Paczkomatu',
        sublabel: 'Wrócisz później',
      },
    ],
  },
  street_inpost_keypad: {
    id: 'street_inpost_keypad',
    speaker: 'system',
    stageNote: 'Klawiatura numeryczna awaryjnego zamka · Oczekiwanie na 6-cyfrowy kod (RRRRMM)',
    text: 'Wciśnięcie awaryjnego podtrzymania budzi na moment bladą klawiaturę numeryczną. Jaka data widniała w logach Kondzia przy wpisie „CLASH_ROYALE_MATCH_01 // FIFI_BRIDGE”?',
    choices: [
      {
        id: 'fifi_code_202004',
        label: 'Wpisz: 202004 (kwiecień 2020 — pierwszy mecz Clash Royale)',
        sublabel: 'Zatwierdź kod',
        effects: {
          flags: { fifiLockerOpened: true, fifiDriveFound: true, fifiQuestStarted: true },
          xp: 10,
          addItem: {
            id: 'fifi_ssd',
            name: 'Stary Dysk SSD SATA Fifiego',
            description:
              'Fizyczny dysk 2.5" SATA owinięty w folię antystatyczną z naklejką z Clash Royale i karteczką: „Nie podpinaj tego do neta. Odpal offline.”',
            category: 'quest',
          },
          addJournal: {
            id: 'entry_quest_fifi_drive',
            title: 'Echa z 2020: Odszyfruj dysk offline w Kapsule',
            body: 'Otworzyłeś Skrytkę 404 kodem 202004 i zdobyłeś stary dysk SSD od Fifiego. Wróć do Kapsuły Sypialnej i podepnij go do lokalnego terminala w trybie offline.',
            act: 2,
          },
          toast: 'Kod 202004 przyjęty! (+10 XP za spryt) · Zdobyto: Dysk SSD Fifiego',
        },
        nextNodeId: 'street_inpost_opened_deduction',
      },
      {
        id: 'fifi_code_202202',
        label: 'Wpisz: 202202 (montaż Twierdzy Krzyżowiec)',
        sublabel: 'Zatwierdź kod',
        nextNodeId: 'street_inpost_wrong_code',
      },
      {
        id: 'fifi_code_202604',
        label: 'Wpisz: 202604 (rok produkcji Paczkomatu)',
        sublabel: 'Zatwierdź kod',
        nextNodeId: 'street_inpost_wrong_code',
      },
      {
        id: 'fifi_code_back',
        label: 'Wróć do innych metod otwarcia',
        nextNodeId: 'street_inpost_inspect',
      },
    ],
  },
  street_inpost_wrong_code: {
    id: 'street_inpost_wrong_code',
    speaker: 'system',
    stageNote: 'Cichy czerwony błysk diody pod klawiaturą · ERR_PIN_MISMATCH',
    text: 'Zamek pika krótko błędem — to nie ta data. Podpowiedź tkwi w logach z pierwszego meczu Clash Royale (kwiecień 2020). Możesz spróbować ponownie albo użyć innej metody.',
    nextNodeId: 'street_inpost_inspect',
  },
  street_inpost_opened_deduction: {
    id: 'street_inpost_opened_deduction',
    speaker: 'system',
    stageNote: 'Ciche kliknięcie zapadki bez alarmu · Wewnątrz paczka w folii antystatycznej',
    text: 'Wpisujesz 202004. Zamek klika cicho i drzwiczki Skrytki 404 uchylają się bez żadnego alarmu.\n\nW środku leży owinięty w folię antystatyczną, stary, fizyczny dysk SSD na złączu SATA z podrapaną naklejką z Clash Royale oraz przyklejoną żółtą karteczką: „Nie podpinaj tego do neta. Odpal offline.”\n\nWróć do Kapsuły Sypialnej i podepnij dysk do lokalnego terminala.',
  },
  street_inpost_opened_kartofel: {
    id: 'street_inpost_opened_kartofel',
    speaker: 'system',
    stageNote: 'Bio-ogniwo Kartofel-Banku zasila elektromagnes poza miejską siecią energetyczną',
    text: 'Podpinasz Naładowany Kartofel-Bank do luźnego portu USB-C. Zielona dioda mruga w ciszy radiowej, zamek odskakuje natychmiast bez ani jednego pakietu w sieci miejskiej.\n\nW środku leży owinięty w folię antystatyczną, stary, fizyczny dysk SSD SATA z naklejką z Clash Royale oraz karteczką: „Nie podpinaj tego do neta. Odpal offline.”\n\nWróć do Kapsuły Sypialnej i odpal go offline na terminalu.',
  },
  street_inpost_opened_tech: {
    id: 'street_inpost_opened_tech',
    speaker: 'system',
    stageNote: 'Krótki impuls serwisowy otwiera rygiel elektromagnesu',
    text: 'Łączysz się z portem USB-C i posyłasz ręczny impuls 12V na cewkę zamka. Rygiel puszcza z głuchym stuknięciem.\n\nW środku leży owinięty w folię antystatyczną, stary, fizyczny dysk SSD SATA z naklejką z Clash Royale oraz karteczką: „Nie podpinaj tego do neta. Odpal offline.”\n\nWróć do Kapsuły Sypialnej i podepnij dysk do lokalnego terminala.',
  },
  street_inpost_tech_fail: {
    id: 'street_inpost_tech_fail',
    speaker: 'fagatka',
    stageNote: 'Błękitna iskra na luźnym złączu USB-C (-5% HEP)',
    text: 'Ałć, szlag by to... Zamek zaiskrzył prosto po palcach (-5% HEP). Skorodowane styki robią zwarcie — mogę wpisać kod z logów, spróbować siłowo albo wrócić tu z Naładowanym Kartofel-Bankiem.',
  },
  street_inpost_opened_force: {
    id: 'street_inpost_opened_force',
    speaker: 'system',
    stageNote: 'Głośny trzask rozrywanej rdzy · Drzwiczki Skrytki 404 puszczają',
    text: 'Zardzewiałe drzwiczki puszczają z głośnym trzaskiem wyginanej blachy.\n\nW środku leży nietknięty, owinięty w folię antystatyczną stary dysk SSD SATA z naklejką z Clash Royale oraz przyklejoną karteczką: „Nie podpinaj tego do neta. Odpal offline.”\n\nWróć do Kapsuły Sypialnej i podepnij go do lokalnego terminala.',
  },
  street_inpost_force_fail: {
    id: 'street_inpost_force_fail',
    speaker: 'fagatka',
    stageNote: 'Ostra zardzewiała krawędź rozcina dłoń (-10% HEP), ale rygiel jest już przekrzywiony',
    text: 'Kurwa mać, rozciąłem dłoń o tę blachę (-10% HEP)! Ale dobrze — zamek już puścił do połowy. Za drugim szarpnięciem wyleci razem z zawiasami.',
  },
  street_inpost_done: {
    id: 'street_inpost_done',
    speaker: 'system',
    stageNote: 'Otwarta Skrytka nr 404 w zardzewiałym Paczkomacie „InPost-2026”',
    text: 'Skrytka 404 stoi już otworem — na dnie została tylko podarta folia antystatyczna i zapach ozonu po kwaśnym deszczu.',
  },
  fifi_decrypt_1: {
    id: 'fifi_decrypt_1',
    speaker: 'system',
    stageNote: 'Kapsuła Sypialna · Kabel sieciowy odpięty · Odczyt lokalny: FIFI_BACKUP_2027.LOG',
    text: 'Wyciągasz kabel sieciowy z terminala i wpinasz dysk Fifiego przez przejściówkę SATA. Na czarnym ekranie otwiera się pojedynczy plik tekstowo-dźwiękowy: FIFI_BACKUP_2027.LOG.\n\n„Elo Fagatka. Jeśli to czytasz, to znaczy, że Kondzio już do ciebie przyszedł ze swoją gadką o wielkim planie i tabelkach w Excelu. Nie wierz mu w ani jedno słowo. To nie system nas poznał w 2020. System nas tylko wykrył, jak już zaczęliśmy robić za duży szum.”',
    passiveChecks: [
      {
        id: 'passive_fifi_decrypt_skrypty',
        stat: 'skrypty',
        difficulty: 9,
        text: 'Plik ma nagłówek z 2027, ale suma kontrolna liczona jest starym algorytmem z 2020. Fifi celowo zostawił ślad, który przeczyta tylko ktoś, kto pisał skrypty „przed Witkiem”.',
        xpReward: 10,
      },
    ],
    nextNodeId: 'fifi_decrypt_2',
  },
  fifi_decrypt_2: {
    id: 'fifi_decrypt_2',
    speaker: 'system',
    stageNote: 'FIFI_BACKUP_2027.LOG (ciąg dalszy) · Eksport kryptograficznego tokena dostępowego',
    text: '„Zorientowałem się w 2027, kiedy w logach mojego routera pojawiły się wpisy z przyszłości. Chcieli z nas zrobić zamknięty obieg — Kondzio miał zbierać zasięgi, Flager miał trzymać wszystkich za mordę, a ty miałeś być twarzą buntu, który nigdzie nie prowadzi. Wypisałem się z tego przed Pauliną. Zostawiam ci stary token dostępowy do nieoznakowanych węzłów serwisowych. Nie ma go na żadnej mapie. Jak wszystko jebnie — szukaj stref bez zasięgu. Trzymaj ping nisko, mordo.”',
    nextNodeId: 'fifi_decrypt_3',
  },
  fifi_decrypt_3: {
    id: 'fifi_decrypt_3',
    speaker: 'fagatka',
    stageNote: 'Klucz Anomalii zapisany w pamięci podręcznej · Dysk z naklejką Clash Royale wraca do kieszeni kurtki',
    text: 'Więc to tak... Kondzio myśli, że pociąga za sznurki, a sam jest tylko trybikiem w cudzej tabelce. Z tym Kluczem Anomalii od Fifiego dużo trudniej będzie mu mną manipulować — a jeśli wszystko faktycznie runie, mamy adresy poza mapą.',
    effects: {
      flags: { fifiQuestCompleted: true, fifiQuestStarted: true, fifiDriveFound: true },
      removeItem: 'fifi_ssd',
      addItem: {
        id: 'klucz_anomalii',
        name: 'Klucz Anomalii (Dysk Fifiego)',
        description:
          'Token dostępowy z 2027 roku do nieoznakowanych węzłów serwisowych + fizyczny dysk SATA z naklejką z Clash Royale. Pomaga w negocjacjach z Kondziem, jeśli jeszcze trwają (+1), wzmacnia analizę logów i odblokowuje unikalny dialog w Akcie V.',
        category: 'quest',
      },
      stats: { autonomia: 2 },
      xp: 120,
      addJournal: {
        id: 'entry_quest_fifi_done',
        title: 'Ukończono: Echa z 2020 — Skrytka Fifiego',
        body: 'Odszyfrowałeś FIFI_BACKUP_2027.LOG offline i zdobyłeś Klucz Anomalii (+2 Autonomii, +120 XP). Wiesz już, że Kondzio sam jest pionkiem systemu: +1 w negocjacjach z nim, jeśli jeszcze trwają, i premia do analizy logów.',
        act: 2,
      },
      toast: 'Ukończono „Echa z 2020”! Zdobyto: Klucz Anomalii · +2 AUTONOMII · +120 XP',
    },
  },

  // =========================================================================
  // ZADANIE POBOCZNE (AKT II): „RELIKT 1080 Ti” (Kram „BGA” · Zaułek za CyberBlokiem 4)
  // =========================================================================
  gpu_alert_flager: {
    id: 'gpu_alert_flager',
    speaker: 'flager',
    stageNote:
      'Na terminalu Fagatki wyskakuje czerwony alert Neo-Vinted: „ZABYTEK 2017 — GTX 1080 Ti 11GB, TRZY WENTYLATORY. PŁACZĘ JAK SPRZEDAJĘ. Odbiór osobisty w zaułku za CyberBlokiem 4. 150 Kredytów. Bez marudzenia.”',
    text: 'Młody, rusz dupę. Ta karta powstała przed erą korporacyjnych blokad sprzętowych. Zero telemetrii, zero zaszytego DRM, czysta moc obliczeniowa. Jak ją wstawimy w układ, nasz system nawet nie pierdnie przy transmisji. Tylko patrz mu na ręce, bo Rysiek z zaułka potrafi sprzedać cegłę owiniętą w radiator.',
    effects: {
      flags: { gpuQuestStarted: true },
      addJournal: {
        id: 'entry_quest_1080ti_start',
        title: 'Zadanie poboczne: Relikt 1080 Ti (Zaułek za CyberBlokiem 4)',
        body: 'Na Neo-Vinted pojawiło się ogłoszenie: autentyczna GTX 1080 Ti 11GB z 2017 roku u Ryśka „BGA” w Zaułku za CyberBlokiem 4 (150 K). Zbadaj kartę przed zakupem, zanim zgarną ją drony ze skupu e-odpadów.',
        act: 2,
      },
      toast: 'Nowe zadanie poboczne: „Relikt 1080 Ti” — Zaułek za CyberBlokiem 4 (Poziom 0)',
    },
  },
  gpu_alert_flager_replay: {
    id: 'gpu_alert_flager_replay',
    speaker: 'flager',
    stageNote: 'Odtwarzasz zapisaną wiadomość głosową z alertu Neo-Vinted.',
    text: 'Młody, rusz dupę. Ta karta powstała przed erą korporacyjnych blokad sprzętowych. Zero telemetrii, zero zaszytego DRM, czysta moc obliczeniowa. Tylko patrz mu na ręce, bo Rysiek z zaułka potrafi sprzedać cegłę owiniętą w radiator. Kram stoi w Zaułku za CyberBlokiem 4.',
  },
  street_rysiek_before_act2: {
    id: 'street_rysiek_before_act2',
    speaker: 'rysiek',
    stageNote:
      'Przysadzisty handlarz w upaćkanej topnikiem kurtce roboczej przekłada stare zasilacze w skrzynkach po piwie. Pęknięta soczewka przemysłowego monoklu odbija fioletowy blask uszkodzonego bilbordu.',
    text: 'Jeszcze moment, młody — dopiero wykładam skrzynki na matę i czekam na cynk z giełdy. Jak się na dole u was uspokoi ten dziwny szum z Sektora Alfa, to zajrzyj z powrotem. Będę miał na stoliku prawdziwą perełkę z 2017 roku.',
  },
  street_rysiek_closed: {
    id: 'street_rysiek_closed',
    speaker: 'system',
    stageNote: 'Pusty zaułek za CyberBlokiem 4 · Została tylko porzucona skrzynka po piwie i skrawek maty antystatycznej',
    text: 'Kram „BGA” zniknął bez śladu. Po twoim lewym potwierdzeniu bliczka z Kartofel-Banku Rysiek zwinął stolik w trzy minuty i więcej się w tym sektorze nie pokaże.',
  },
  street_rysiek_done: {
    id: 'street_rysiek_done',
    speaker: 'rysiek',
    stageNote: 'Obraca w palcach śrubokręt gwiazdkowy i zerka na ciebie spod pękniętego monoklu',
    text: 'O, kierownik od Pascala! Więcej takich perełek z 2017 już nie mam, same spalone zasilacze i kable SATA. Jak ci się ta 1080 Ti dobrze sprawuje, to nie gadaj nikomu skąd ją masz, bo mi drony ze skupu wjadą na kram.',
    toneVariants: [
      {
        requireFlags: { gpuBoughtBlind: true },
        stageNote: 'Uśmiecha się szeroko i aż zaciera upaćkane topnikiem dłonie',
        text: 'O, mój ulubiony klient! Jak tam karta, nie grzeje za mocno w kapsule? Pamiętaj, gwarancja była do bramy — ale jak będziesz chciał kiedyś stary zasilacz bez naklejki, wpadaj śmiało!',
      },
      {
        tiers: ['trusted'],
        stageNote: 'Kiwa głową z wyraźnym szacunkiem starego giełdziarza',
        text: 'Jak leci, kolego po fachu? Tej 1080 Ti nikt by lepiej nie ogarnął. Jak mi wpadnie w łapy coś jeszcze ze złotej ery krzemu, to odłożę pod stolik specjalnie dla ciebie.',
      },
    ],
  },
  street_rysiek_intro: {
    id: 'street_rysiek_intro',
    speaker: 'rysiek',
    stageNote:
      'Zaułek za CyberBlokiem 4 · Kram „BGA”. Spod plastikowego stolika Rysiek wyciąga na zużytą matę antystatyczną ciężką, trzywentylatorową GTX 1080 Ti. Z okolic radiatora zalatuje kurzem i przypaloną pastą.',
    text: '150 Kredytów, panie kierowniku. Prawdziwa 1080 Ti z 2017 roku — niekopana, tylko pasjans w niedzielę i archiwum rodzinnych zdjęć. Bierz pan, bo za pięć minut wlatuje dron ze skupu e-odpadów i ją przetopią na kondensatory.',
    toneVariants: [
      {
        requireFlags: { gpuBluffFailed: true },
        stageNote: 'Trzyma obie łapy na karcie i łypie na ciebie spode łba spod pękniętego monoklu',
        text: 'A, to znowu ty, spryciarzu od fałszywego skanera. Stawka bez zmian — 180 Kredytów na stół albo zawijaj się z zaułka, bo mi klientów płoszysz.',
      },
      {
        requireFlags: { potatoTradedForDdr4: true },
        stageNote: 'Rozjaśnia mu się twarz, gdy cię poznaje, i zdmuchuje kurz z radiatora',
        text: 'O, kierownik od tych kości DDR4! Dla stałego gościa trzymam spod lady prawdziwą 1080 Ti z 2017. Sto pięćdziesiąt wywoławczo — jak na moje oko prawie nówka, tylko pasjans w niedzielę… no chyba że chcesz sam rzucić okiem.',
      },
    ],
    passiveChecks: [
      {
        id: 'passive_rysiek_lutownica',
        stat: 'lutownica',
        difficulty: 8,
        text: 'Czujesz ten słodkawy swąd przegrzanego laminatu i wyrobione łożysko pod środkowym wentylatorem? Ta karta nie widziała pasjansa — tyrała w koparce.',
        xpReward: 10,
      },
      {
        id: 'passive_rysiek_cwaniactwo',
        stat: 'cwaniactwo',
        difficulty: 9,
        text: 'Rysiek co trzy sekundy zerka w górę na linię dachów. Panicznie boi się dronów skupowych i skanera korporacyjnego.',
        xpReward: 10,
      },
    ],
    choices: [
      {
        id: 'gpu_inspect_miner_auto',
        label: '„Nie rób ze mnie wariata, Rysiek — te żółte ślady na sekcji VRM znam z koparki w naszej piwnicy. Pięć dych i biorę.”',
        sublabel: 'Bez rzutu (odkryłeś koparkę w Piwnicy w Akcie I) · Zbija cenę do 50 K i ujawnia usterkę termopadów',
        showIfFlag: 'minerDiscovered',
        hideIfFlag: 'gpuDefectFound',
        // A failed bluff burns the haggling: Rysiek won't drop the price for anything after that.
        hideIfFlags: ['gpuBluffFailed'],
        effects: {
          flags: { gpuQuestStarted: true, gpuDefectFound: true, gpuNegotiatedPrice: 50 },
          xp: 25,
          toast: 'Rozpoznałeś ślady koparki z Piwnicy! Cena zbita do 50 K (+25 XP)',
        },
        nextNodeId: 'street_rysiek_miner_discount',
      },
      {
        id: 'gpu_inspect_tech',
        label: '„Daj tu ją na chwilę, zakręcę wentylatorem i zerknę między żeberka radiatora.”',
        sublabel: 'Biały Test 2k6 LUTOWNICA (8+) · Sukces: 60 K lub wymiana za DDR4 / Porażka: zostaje 150 K',
        hideIfFlag: 'minerDiscovered',
        hideIfFlags: ['gpuBluffFailed'],
        skillCheck: {
          id: 'lutownica:rysiek_inspect_gpu',
          stat: 'lutownica',
          difficulty: 8,
          kind: 'white',
          title: 'Diagnostyka łożysk i termopadów GTX 1080 Ti',
          successNodeId: 'street_rysiek_tech_discount',
          failureNodeId: 'street_rysiek_inspect_fail',
          successEffects: {
            flags: { gpuQuestStarted: true, gpuDefectFound: true, gpuNegotiatedPrice: 60 },
            toast: 'Wykryto wyrobione łożysko i brak termopadów! Cena zbita do 60 K',
          },
          failureEffects: {
            flags: { gpuQuestStarted: true },
          },
          xpOnSuccess: 25,
          xpOnFailure: 5,
        },
      },
      {
        id: 'gpu_bluff_drone',
        label: '„Słyszysz ten pik? Dron ze skanerem Sektora Alfa właśnie wszedł w alejkę — spuszczaj cenę, zanim cię spiszą.”',
        sublabel: 'Czerwony Test 2k6 CWANIACTWO (9+) · Sukces: 70 K / Porażka: Rysiek podbija cenę do 180 K',
        hideIfFlag: 'gpuBluffFailed',
        skillCheck: {
          id: 'cwaniactwo:rysiek_drone_bluff',
          stat: 'cwaniactwo',
          difficulty: 9,
          kind: 'red',
          title: 'Blef z fałszywym skanerem dronów skupowych',
          successNodeId: 'street_rysiek_bluff_discount',
          failureNodeId: 'street_rysiek_bluff_fail',
          successEffects: {
            flags: { gpuQuestStarted: true, gpuNegotiatedPrice: 70 },
            toast: 'Rysiek łyknął blef! Cena spadła do 70 K',
          },
          failureEffects: {
            flags: { gpuQuestStarted: true, gpuBluffFailed: true, gpuNegotiatedPrice: 180 },
            toast: 'Blef spalony! Rysiek podbił cenę do 180 K',
          },
          xpOnSuccess: 25,
          xpOnFailure: 5,
        },
      },
      {
        id: 'gpu_kartofel_spoof',
        label: '„Dobra, biorę — przyłożę tylko swój czytnik do twojego terminala…” (Puść lewego bliczka z Kartofel-Banku)',
        sublabel: 'Auto-sukces poza siecią (0 K) · Zużywa ładunek Kartofel-Banku · Rysiek zamyka kram na stałe',
        showIfFlag: 'kartofelCharged',
        effects: {
          flags: {
            gpuQuestStarted: true,
            gpuAcquired: true,
            gpuServiced: false,
            gpuBoughtBlind: false,
            rysiekClosed: true,
          },
          xp: 20,
          addItem: {
            id: 'gtx_1080_ti',
            name: 'GTX 1080 Ti 11GB (2017 · Pascal GP102)',
            description:
              'Ciężka, trzywentylatorowa legenda z 2017 roku — 3584 CUDA, 11 GB GDDR5X na szynie 352-bit. Wróć do terminala w Kapsule, by ją przeserwisować i zdecydować o jej losie.',
            category: 'hardware',
          },
          addJournal: {
            id: 'entry_quest_1080ti_acquired',
            title: 'Relikt 1080 Ti: Serwis i decyzja w Kapsule',
            body: 'Przejąłeś GTX 1080 Ti od Ryśka przez fałszywy komunikat z Kartofel-Banku (0 K). Rysiek zwinął kram. Wróć do terminala w Kapsule Sypialnej.',
            act: 2,
          },
        },
        nextNodeId: 'street_rysiek_kartofel_win',
      },
      {
        id: 'gpu_buy_blind_150',
        label: '„Biorę bez gadania — masz sto pięćdziesiąt i dawaj tego potwora.”',
        sublabel: 'Koszt: 150 K · Ryzyko ukrytej wady (przegrzewanie wymaga serwisu w kapsule)',
        hideIfFlag: 'gpuBluffFailed',
        req: { stat: 'kredyty', min: 150, label: 'KREDYTY' },
        effects: {
          stats: { kredyty: -150 },
          flags: {
            gpuQuestStarted: true,
            gpuAcquired: true,
            gpuBoughtBlind: true,
            gpuServiced: false,
          },
          addItem: {
            id: 'gtx_1080_ti',
            name: 'GTX 1080 Ti 11GB (Niesprawdzona)',
            description:
              'Kupiona w ciemno od Ryśka za 150 K. Śmierdzi przypaloną pastą — wymaga pilnego sprawdzenia i serwisu przy terminalu w Kapsule!',
            category: 'hardware',
          },
          addJournal: {
            id: 'entry_quest_1080ti_acquired',
            title: 'Relikt 1080 Ti: Serwis i decyzja w Kapsule',
            body: 'Kupiłeś GTX 1080 Ti w ciemno za 150 K. Wróć do terminala w Kapsule Sypialnej, żeby ją sprawdzić — czuć przypaloną pastę.',
            act: 2,
          },
          toast: 'Kupiono GTX 1080 Ti w ciemno (-150 K). Sprawdź ją przy terminalu w Kapsule!',
        },
        nextNodeId: 'street_rysiek_buy_blind',
      },
      {
        id: 'gpu_buy_inflated_180',
        label: '„Dobra, nie marudź już — masz te 180 Kredytów i dawaj kartę.”',
        sublabel: 'Koszt: 180 K (kara za spalony blef) · Karta niesprawdzona — wymaga serwisu w kapsule',
        showIfFlag: 'gpuBluffFailed',
        req: { stat: 'kredyty', min: 180, label: 'KREDYTY' },
        effects: {
          stats: { kredyty: -180 },
          flags: {
            gpuQuestStarted: true,
            gpuAcquired: true,
            gpuBoughtBlind: true,
            gpuServiced: false,
          },
          addItem: {
            id: 'gtx_1080_ti',
            name: 'GTX 1080 Ti 11GB (Niesprawdzona)',
            description:
              'Kupiona po zawyżonej cenie 180 K od wściekłego Ryśka. Wymaga pilnego sprawdzenia i wymiany pasty przy terminalu w Kapsule!',
            category: 'hardware',
          },
          addJournal: {
            id: 'entry_quest_1080ti_acquired',
            title: 'Relikt 1080 Ti: Serwis i decyzja w Kapsule',
            body: 'Kupiłeś GTX 1080 Ti za podbitą stawkę 180 K. Wróć do terminala w Kapsule Sypialnej, żeby ją przeserwisować.',
            act: 2,
          },
          toast: 'Kupiono GTX 1080 Ti (-180 K). Sprawdź ją przy terminalu w Kapsule!',
        },
        nextNodeId: 'street_rysiek_buy_blind',
      },
      {
        id: 'gpu_leave_stall',
        label: 'Odejdź na chwilę (wrócisz później z kredytami lub sprzętem)',
        sublabel: 'Zamyka rozmowę bez utraty postępu',
      },
    ],
  },
  street_rysiek_miner_discount: {
    id: 'street_rysiek_miner_discount',
    speaker: 'rysiek',
    stageNote: 'Monokl Ryśka zsuwa się z nosa, gdy bezbłędnie pokazujesz palcem żółtawe przebarwienia sekcji VRM na laminacie',
    text: 'O kurde... trafiony, zatopiony. Dobra, młody, widać że znasz się na koparkach z tego bloku. Faktycznie tyrała pod sufitem na lewym prądzie, łożysko wyje, a termopady poszły z dymem. Ale rdzeń GP102 jest zdrowy jak dzwon! Bierz ją za 50 Kredytów i zapomnijmy o sprawie.',
    choices: [
      {
        id: 'gpu_pay_50',
        label: 'Zapłać 50 Kredytów i zabierz GTX 1080 Ti do kapsuły',
        sublabel: 'Koszt: 50 K · Znasz usterkę — szybki, bezproblemowy serwis w kapsule',
        req: { stat: 'kredyty', min: 50, label: 'KREDYTY' },
        effects: {
          stats: { kredyty: -50 },
          flags: { gpuAcquired: true, gpuBoughtBlind: false, gpuDefectFound: true },
          addItem: {
            id: 'gtx_1080_ti',
            name: 'GTX 1080 Ti 11GB (2017 · Zdiagnozowana)',
            description:
              'Kupiona okazyjnie za 50 K dzięki rozpoznaniu śladów koparki z Piwnicy. Wróć do terminala w Kapsule na szybkie czyszczenie i undervolting.',
            category: 'hardware',
          },
          addJournal: {
            id: 'entry_quest_1080ti_acquired',
            title: 'Relikt 1080 Ti: Serwis i decyzja w Kapsule',
            body: 'Zbiłeś cenę GTX 1080 Ti do 50 K i zabrałeś kartę od Ryśka. Wróć do terminala w Kapsule Sypialnej na szybki serwis i decyzję o jej losie.',
            act: 2,
          },
          toast: 'Kupiono GTX 1080 Ti za 50 K! Wróć do terminala w Kapsule.',
        },
        nextNodeId: 'street_rysiek_buy_success',
      },
      {
        id: 'gpu_pay_50_later',
        label: '„Trzymaj ją pod stolikiem, zaraz wrócę z pięćdziesiątką.”',
        sublabel: 'Zapisuje wynegocjowaną cenę 50 K — możesz dozbierać kredyty',
      },
    ],
  },
  street_rysiek_tech_discount: {
    id: 'street_rysiek_tech_discount',
    speaker: 'rysiek',
    stageNote: 'Kwaśno wykrzywia usta, gdy kręcisz środkowym wentylatorem i słychać suche rzężenie zatartego łożyska',
    text: 'Dobra, dobra, nie drzyj się na cały zaułek! Środkowy wentylator rzęzi, a na pamięciach GDDR5X trzeba dorzucić termopady, bo chodziła w koparce. Ale sam układ GP102 to żyleta. Zrobię ci promocję po znajomości: 60 Kredytów albo stara skrzynka pamięci DDR4 z kapsuły i dobijamy targu.',
    choices: [
      {
        id: 'gpu_pay_60',
        label: 'Zapłać 60 Kredytów i zabierz GTX 1080 Ti',
        sublabel: 'Koszt: 60 K · Znasz usterkę — szybki serwis w kapsule',
        req: { stat: 'kredyty', min: 60, label: 'KREDYTY' },
        effects: {
          stats: { kredyty: -60 },
          flags: { gpuAcquired: true, gpuBoughtBlind: false, gpuDefectFound: true },
          addItem: {
            id: 'gtx_1080_ti',
            name: 'GTX 1080 Ti 11GB (2017 · Zdiagnozowana)',
            description:
              'Kupiona za 60 K po wykryciu zatartego łożyska i braku termopadów. Wróć do terminala w Kapsule na serwis i decyzję.',
            category: 'hardware',
          },
          addJournal: {
            id: 'entry_quest_1080ti_acquired',
            title: 'Relikt 1080 Ti: Serwis i decyzja w Kapsule',
            body: 'Zbiłeś cenę GTX 1080 Ti do 60 K. Wróć do terminala w Kapsule Sypialnej na szybkie czyszczenie, undervolting i decyzję.',
            act: 2,
          },
          toast: 'Kupiono GTX 1080 Ti za 60 K! Wróć do terminala w Kapsule.',
        },
        nextNodeId: 'street_rysiek_buy_success',
      },
      {
        id: 'gpu_trade_ddr4',
        label: '„Stoi — bierz moją skrzynkę DDR4 w rozliczeniu i kwita.”',
        sublabel: 'Zużywa Skrzynkę DDR4 · Znasz usterkę — szybki serwis w kapsule',
        showIfFlag: 'collectedDdr4',
        hideIfFlag: 'soldDdr4',
        effects: {
          removeItem: 'ddr4_box',
          flags: {
            soldDdr4: true,
            gpuAcquired: true,
            gpuBoughtBlind: false,
            gpuDefectFound: true,
          },
          addItem: {
            id: 'gtx_1080_ti',
            name: 'GTX 1080 Ti 11GB (2017 · Zdiagnozowana)',
            description:
              'Wymieniona u Ryśka za kości DDR4. Wróć do terminala w Kapsule na szybkie czyszczenie, undervolting i wybór jej losu.',
            category: 'hardware',
          },
          addJournal: {
            id: 'entry_quest_1080ti_acquired',
            title: 'Relikt 1080 Ti: Serwis i decyzja w Kapsule',
            body: 'Wymieniłeś skrzynkę DDR4 na GTX 1080 Ti u Ryśka „BGA”. Wróć do terminala w Kapsule Sypialnej.',
            act: 2,
          },
          toast: 'Wymieniono DDR4 na GTX 1080 Ti! Wróć do terminala w Kapsule.',
        },
        nextNodeId: 'street_rysiek_buy_success',
      },
      {
        id: 'gpu_pay_60_later',
        label: '„Trzymaj ją dla mnie — zaraz przyniosę 60 Kredytów.”',
        sublabel: 'Zapisuje wynegocjowaną cenę 60 K',
      },
    ],
  },
  street_rysiek_inspect_fail: {
    id: 'street_rysiek_inspect_fail',
    gestures: [{ gesture: 'deny', onText: 'Żadnych wad' }],
    speaker: 'rysiek',
    stageNote: 'Śmieje się chrapliwie pod nosem i z powrotem kładzie łapę na masywnym radiatorze',
    text: 'I co, fachowcu? Lśni jak nowa, co nie? Żadnych wad nie ma, to nie jakiś plastik z 2030. Cena bez zmian — 150 Kredytów na stół albo szukaj sobie dalej w śmietnikach.',
    nextNodeId: 'street_rysiek_intro',
  },
  street_rysiek_bluff_discount: {
    id: 'street_rysiek_bluff_discount',
    gestures: [{ gesture: 'angry', onText: 'skaner z Sektora' }],
    speaker: 'rysiek',
    stageNote: 'Na dźwięk fałszywego pingu skanera korporacyjnego z twojego implantu Rysiek blednie i zaczyna w panice wrzucać zasilacze do skrzynki',
    text: 'Kurwa, skaner z Sektora Alfa?! Już tu lecą?! Bierz tę kartę za 70 Kredytów, tylko szybko, daj mi się zwinąć zanim mi naliczą domiar za nielegalny obrót krzemem!',
    choices: [
      {
        id: 'gpu_pay_70',
        label: 'Rzuć mu 70 Kredytów i zgarnij GTX 1080 Ti',
        sublabel: 'Koszt: 70 K · Pasta do wymiany — ogarniesz ją na biurku w kapsule',
        req: { stat: 'kredyty', min: 70, label: 'KREDYTY' },
        effects: {
          stats: { kredyty: -70 },
          flags: { gpuAcquired: true, gpuBoughtBlind: false, gpuDefectFound: true },
          addItem: {
            id: 'gtx_1080_ti',
            name: 'GTX 1080 Ti 11GB (2017 · Pascal GP102)',
            description:
              'Wyrwana spanikowanemu Ryśkowi za 70 K. Wróć do terminala w Kapsule, żeby ją wyczyścić, zrobić undervolting i zdecydować o jej losie.',
            category: 'hardware',
          },
          addJournal: {
            id: 'entry_quest_1080ti_acquired',
            title: 'Relikt 1080 Ti: Serwis i decyzja w Kapsule',
            body: 'Wystraszyłeś Ryśka fałszywym skanerem i zgarnąłeś GTX 1080 Ti za 70 K. Wróć do terminala w Kapsule Sypialnej.',
            act: 2,
          },
          toast: 'Zgarnięto GTX 1080 Ti za 70 K! Wróć do terminala w Kapsule.',
        },
        nextNodeId: 'street_rysiek_buy_success',
      },
      {
        id: 'gpu_pay_70_later',
        label: '„Spokojnie, dron skręcił — poczekaj minutę, zaraz przyniosę 70 K.”',
        sublabel: 'Zapisuje wynegocjowaną cenę 70 K',
      },
    ],
  },
  street_rysiek_bluff_fail: {
    id: 'street_rysiek_bluff_fail',
    speaker: 'rysiek',
    stageNote: 'Parska pogardliwym śmiechem i stuka palcem w pęknięty monokl',
    text: 'Myślisz, że ja od wczoraj w tym zaułku stoję, Julku?! Taki tani szum z implantu to mój stary oscyloskop robi na jałowym biegu. Za próbę robienia ze mnie wała stawka idzie w górę: 180 Kredytów i ani grosza mniej!',
    nextNodeId: 'street_rysiek_intro',
  },
  street_rysiek_kartofel_win: {
    id: 'street_rysiek_kartofel_win',
    speaker: 'system',
    stageNote:
      'Zielona dioda Kartofel-Banku mruga poza miejską siecią · Terminal Ryśka wyświetla fałszywe „BLIK ZAKSIĘGOWANY: 150 K”',
    text: 'Wpinasz Naładowany Kartofel-Bank na ułamek sekundy w złącze serwisowe terminala Ryśka. Ekranik mruga na zielono, handlarz uśmiecha się zadowolony i wręcza ci ciężką GTX 1080 Ti.\n\nZanim zorientuje się, że przelew nigdy nie istniał w miejskiej sieci, znikasz za rogiem — a Rysiek zwija swój kram z zaułka na dobre. Wróć do terminala w Kapsule Sypialnej.',
  },
  street_rysiek_buy_blind: {
    id: 'street_rysiek_buy_blind',
    speaker: 'rysiek',
    stageNote: 'Chowa kredyty błyskawicznie do kieszeni kurtki i wciska ci ciężką kartę owiniętą w starą folię bąbelkową',
    text: 'No, z takim klientem to ja lubię robić interesy! Tylko pamiętaj — gwarancja do bramy, a potem się nie znamy. Z fartem, kierowniku!',
  },
  street_rysiek_buy_success: {
    id: 'street_rysiek_buy_success',
    speaker: 'rysiek',
    stageNote: 'Kiwa głową z niechętnym szacunkiem, zawijając masywną kartę w antystatyczną torbę',
    text: 'Twardy z ciebie zawodnik, młody. Zadbaj o nią w tej swojej kapsule — zrób jej dobry undervolting, bo inaczej wywali korki na całym Poziomie -2. Powodzenia!',
  },

  // --- ETAP 3: SERWIS, MONOLOG FLAGERA O PASCALU GP102 I DECYZJA W KAPSULE ---
  gpu_capsule_blind_service: {
    id: 'gpu_capsule_blind_service',
    speaker: 'system',
    stageNote: 'Kapsuła Sypialna · Biurko Fagatki · ALERT TERMICZNY: 94°C NA BIEGU JAŁOWYM!',
    text: 'Kładziesz kupioną w ciemno GTX 1080 Ti na biurku obok pustych puszek i podajesz napięcie rozruchowe. Wentylatory natychmiast wchodzą na 100% obrotów, a z radiatora bucha gorący zapach spalonej pasty termoprzewodzącej!\n\nJeśli zostawisz ją w tym stanie, w Akcie III podczas transmisji na żywo wywoła spięcie i zadławi sygnał. Co robisz?',
    choices: [
      {
        id: 'gpu_service_check',
        label: '[Naprawa ręczna] Rozkręć chłodzenie, zeskrob spaloną pastę i zrób ręczny undervolting',
        sublabel: 'Biały Test 2k6 LUTOWNICA (ST 8) · Przywraca pełną sprawność bez wydawania kredytów',
        skillCheck: {
          id: 'lutownica:gpu_blind_repair',
          stat: 'lutownica',
          difficulty: 8,
          kind: 'white',
          title: 'Regeneracja radiatora i undervolting GTX 1080 Ti',
          successNodeId: 'gpu_capsule_service_win',
          failureNodeId: 'gpu_capsule_service_fail',
          successEffects: {
            flags: { gpuServiced: true, gpuOverheatingFault: false },
            toast: 'Karta wyczyszczona i ustabilizowana (58°C pod obciążeniem)!',
          },
          xpOnSuccess: 20,
          xpOnFailure: 5,
        },
      },
      {
        id: 'gpu_service_owned_paste',
        label: '[Użyj Pasty MX-31 + Termopadów] Wymień pastę i termopady na pamięciach GDDR5X',
        sublabel: 'Bez rzutu · Masz już zestaw MX-31 z Neo-Vinted',
        showIfFlag: 'boughtThermalPaste',
        effects: {
          flags: { gpuServiced: true, gpuOverheatingFault: false },
          xp: 15,
          toast: 'Świeża pasta MX-31 nałożona! GTX 1080 Ti chłodzi jak w 2017 roku.',
        },
        nextNodeId: 'gpu_capsule_monologue_1',
      },
      {
        id: 'gpu_service_buy_paste',
        label: '[Neo-Vinted · 25 K] Zamów ekspresowo Pastę MX-31 + Termopady i wymień od razu',
        sublabel: 'Koszt: 25 K · Bez rzutu · Gwarantowana pełna sprawność karty',
        hideIfFlag: 'boughtThermalPaste',
        req: { stat: 'kredyty', min: 25, label: 'KREDYTY' },
        effects: {
          stats: { kredyty: -25 },
          flags: { boughtThermalPaste: true, gpuServiced: true, gpuOverheatingFault: false },
          xp: 15,
          toast: 'Kupiono Pastę MX-31 (-25 K) · GTX 1080 Ti w pełni sprawna!',
        },
        nextNodeId: 'gpu_capsule_monologue_1',
      },
      {
        id: 'gpu_service_open_vinted',
        label: '[Otwórz Neo-Vinted] Zajrzyj najpierw na rynek (np. żeby sprzedać graty lub coś kupić)',
        sublabel: 'Otwiera terminal Neo-Vinted — wrócisz do karty w dowolnym momencie',
        effects: {
          openModal: 'neo_vinted',
        },
      },
      {
        id: 'gpu_service_ignore',
        label: '[Zignoruj przegrzewanie] „Jakoś wytrzyma — skręcę tylko obroty, żeby nie wyła.”',
        sublabel: 'UWAGA: Karta wywoła spięcie na starcie transmisji w Akcie III, jeśli ją zamontujesz!',
        effects: {
          flags: { gpuServiced: true, gpuOverheatingFault: true },
          toast: 'Ostrzeżenie: GTX 1080 Ti bez świeżej pasty — ryzyko spięcia w Akcie III!',
        },
        nextNodeId: 'gpu_capsule_monologue_1',
      },
    ],
  },
  gpu_capsule_service_win: {
    id: 'gpu_capsule_service_win',
    speaker: 'system',
    stageNote: 'Zaschnięta skorupa schodzi pod alkoholem izopropylowym · Napięcie rdzenia obniżone o 85 mV',
    text: 'Rozkręcasz masywny radiator, oczyszczasz rdzeń GP102 i zbijasz napięcie robocze, żeby nie wywaliła bezpieczników na całym Poziomie -2. Trzy wentylatory schodzą do cichego, równego pomruku — temperatura spada poniżej 60°C.',
    nextNodeId: 'gpu_capsule_monologue_1',
  },
  gpu_capsule_service_fail: {
    id: 'gpu_capsule_service_fail',
    speaker: 'fagatka',
    stageNote: 'Stara pasta kruszy się jak beton, a śrubka przy sekcji VRM ani drgnie',
    text: 'Cholera, stara pasta skamieniała na wiór — bez świeżej tubki MX-31 z Neo-Vinted (25 K) albo pewniejszej ręki z lutownicą nie ruszę tego termopadu. Zawsze mogę też zaryzykować bez serwisu...',
    nextNodeId: 'gpu_capsule_blind_service',
  },
  gpu_capsule_clean_service: {
    id: 'gpu_capsule_clean_service',
    speaker: 'system',
    stageNote: 'Kapsuła Sypialna · Biurko Fagatki obok pustych puszek · Szybki serwis, czyszczenie i undervolting',
    text: 'Kładziesz masywną GTX 1080 Ti na biurku. Ponieważ od razu wiedziałeś, czego szukać, szybkie czyszczenie radiatora, poprawa termopadów i lekki undervolting (żeby nie wywaliła bezpieczników na całym Poziomie -2) przywracają jej pełną sprawność z 2017 roku.',
    effects: {
      flags: { gpuServiced: true, gpuOverheatingFault: false },
    },
    nextNodeId: 'gpu_capsule_monologue_1',
  },
  gpu_capsule_monologue_1: {
    id: 'gpu_capsule_monologue_1',
    speaker: 'flager',
    stageNote:
      'W słuchawce rozlega się ciche, pełne szacunku gwizdnięcie, a po chwili chłodny głos Flagera nabiera rzadkiej u niego, niemal fanatycznej pasji.',
    text: 'Patrz na to, młody. Dotykasz historii. Prawdziwy, nieokrojony Pascal. Rdzeń GP102, trzy tysiące pięćset osiemdziesiąt cztery jednostki CUDA i jedenaście gigabajtów pamięci GDDR5X na szerokiej, trzysta pięćdziesięciodwubitowej szynie. Prawie pięćset gigabajtów na sekundę czystej przepustowości. Zero plastikowych bajerów, dwieście pięćdziesiąt watów uczciwego poboru prądu, który idzie prosto w obliczenia, a nie w korporacyjne bajki.',
    nextNodeId: 'gpu_capsule_monologue_2',
  },
  gpu_capsule_monologue_2: {
    id: 'gpu_capsule_monologue_2',
    speaker: 'flager',
    stageNote: 'Przez chwilę słychać tylko ciche klikanie klawiatury po drugiej stronie łącza.',
    text: 'Wiesz, dlaczego dzisiaj w 2031 roku ten kawałek krzemu z 2017 jest wart więcej niż połowa tego sektora? Bo to była ostatnia prawdziwa karta z surową mocą. Ostatnia generacja, zanim korporacje wmówiły ludziom, że nie potrzebują wydajności, bo wszystko im „domaluje” jakiś pieprzony Neural Rendering. Fałszywe klatki, halucynacje z sieci neuronowych, mydło skalowane przez algorytmy z chmury... Cały ten współczesny sprzęt to jedna wielka proteza dla Julków, którzy nawet nie widzą, że połowa obrazu na ich monitorze jest zmyślona przez system predykcyjny.',
    nextNodeId: 'gpu_capsule_monologue_3',
  },
  gpu_capsule_monologue_3: {
    id: 'gpu_capsule_monologue_3',
    speaker: 'flager',
    stageNote: 'Flager na moment przestaje stukać w klawiaturę.',
    text: 'A 1080 Ti? Ona nie zgaduje. Ona nie ma rdzeni Tensor, nie ma zaszytej telemetrii, nie pyta serwera w Sektorze Alfa o pozwolenie na wyrenderowanie piksela. Jak jej każesz policzyć geometrię albo przepchnąć pakiet, to bierze to na klatę czystą, brutalną rasteryzacją. Surowy krzem, zero ściemy. Wpinaj ją w układ, zrób lekki undervolting, żeby nie wyjebało korków na całym Poziomie -2, i pokażmy tym korporacyjnym algorytmom, jak wygląda prawdziwa moc obliczeniowa.',
    choices: [
      {
        id: 'gpu_react_tech',
        label: '„Szyna 352-bitowa w 2031 roku... Nic dziwnego, że korpo chce to wycofać z obiegu. Podpinam.”',
        sublabel: '+1 Autonomii · Testujesz kartę na biurku i wybierasz jej ostateczne przeznaczenie',
        effects: {
          stats: { autonomia: 1 },
          toast: '+1 AUTONOMII · Czysty krzem GP102 przemawia do rozsądku',
        },
        nextNodeId: 'gpu_capsule_decision',
      },
      {
        id: 'gpu_react_sarcastic',
        label: '„Flager, ty mówisz o tej karcie z większą czułością niż o jakimkolwiek człowieku.”',
        sublabel: 'Krótka riposta Flagera przed ostateczną decyzją',
        nextNodeId: 'gpu_capsule_monologue_sarcasm',
      },
    ],
  },
  gpu_capsule_monologue_sarcasm: {
    id: 'gpu_capsule_monologue_sarcasm',
    speaker: 'flager',
    stageNote: 'Przez łącze implantowe przelatuje suche parsknięcie.',
    text: 'Bo karta nie płacze na czacie, jak jej kabel przetną. Lutuj i nie gadaj.',
    nextNodeId: 'gpu_capsule_decision',
  },
  gpu_capsule_decision: {
    id: 'gpu_capsule_decision',
    speaker: 'system',
    stageNote: 'GTX 1080 Ti leży gotowa na biurku w Kapsule Sypialnej · Wybierz jej ostateczne przeznaczenie',
    text: 'Trzy wentylatory Pascala wirują równo na testowym zasilaczu. Zanim przykręcisz ją na stałe, zdecyduj, co zrobić z tym reliktem z 2017 roku:',
    choices: [
      {
        id: 'gpu_decide_mount',
        label: '„Zostaje u mnie — wpinam ją na riserze PCIe prosto pod mój terminal.”',
        sublabel: 'Stały perk „Złota Era Krzemu” (+1 do testów 2k6 w Akcie III, -15% przegrzania w Akcie IV) · +2 Autonomii · +100 EXP',
        effects: {
          removeItem: 'gtx_1080_ti',
          flags: {
            gpuOutcome: 'mounted',
            gpuQuestCompleted: true,
          },
          stats: { autonomia: 2 },
          xp: 100,
          addItem: {
            id: 'perk_zlota_era_krzemu',
            name: 'Złota Era Krzemu (GTX 1080 Ti)',
            description:
              'Zamontowana na zewnętrznym riserze PCIe przy terminalu. Daje +1 do testów 2k6 obrony w Transmisji (Akt III) i -15% narastania przegrzania / czasu chłodzenia broni w walce z WITEK-OMEGA (Akt IV).',
            category: 'perk',
          },
          addJournal: {
            id: 'entry_quest_1080ti_done',
            title: 'Ukończono: Relikt 1080 Ti — Złota Era Krzemu',
            body: 'Zamontowałeś GTX 1080 Ti na zewnętrznym riserze PCIe (+2 Autonomii, +100 EXP). Stały perk „Złota Era Krzemu” wspiera cię w Akcie III (+1 do testów 2k6) i Akcie IV (-15% przegrzania broni).',
            act: 2,
          },
          toast: 'PERK: Złota Era Krzemu! +2 AUTONOMII · +100 EXP',
        },
        nextNodeId: 'gpu_outcome_mount',
      },
      {
        id: 'gpu_decide_sell',
        label: '„Po takim serwisie kolekcjonerzy na Neo-Vinted się o nią pozabijają — idzie na aukcję.”',
        sublabel: 'Ogromny zastrzyk gotówki przed Aktem III: +300 Kredytów · +80 EXP',
        effects: {
          removeItem: 'gtx_1080_ti',
          flags: {
            gpuOutcome: 'sold',
            gpuOverheatingFault: false,
            gpuQuestCompleted: true,
          },
          stats: { kredyty: 300 },
          xp: 80,
          addJournal: {
            id: 'entry_quest_1080ti_done',
            title: 'Ukończono: Relikt 1080 Ti — Aukcja na Neo-Vinted',
            body: 'Wystawiłeś odrestaurowaną GTX 1080 Ti jako „KOLEKCJONERSKI RELIKT 2017” — zeszła w trzy minuty za +300 Kredytów (+80 EXP).',
            act: 2,
          },
          toast: 'Sprzedano GTX 1080 Ti na Neo-Vinted! +300 Kredytów · +80 EXP',
        },
        nextNodeId: 'gpu_outcome_sell',
      },
      {
        id: 'gpu_decide_flager',
        label: '„Flager, u ciebie w centrum dowodzenia zrobi większą robotę niż u mnie. Wysyłam ją kurierem.”',
        sublabel: '+1 Autonomii · +90 EXP · W Akcie IV Flager daje darmową tarczę pochłaniającą pierwszy atak roju',
        effects: {
          removeItem: 'gtx_1080_ti',
          flags: {
            gpuOutcome: 'gifted_flager',
            gpuOverheatingFault: false,
            gpuQuestCompleted: true,
          },
          stats: { autonomia: 1 },
          xp: 90,
          addItem: {
            id: 'perk_flager_1080ti_uplink',
            name: 'Wsparcie 1080 Ti Flagera (Uplink)',
            description:
              'Flager wpiął podarowaną GTX 1080 Ti w swoje centrum dowodzenia. W Akcie IV utrzymuje stabilność łącza dłużej, dając jednorazową darmową tarczę pochłaniającą pierwszy atak roju WITEK-OMEGA.',
            category: 'perk',
          },
          addJournal: {
            id: 'entry_quest_1080ti_done',
            title: 'Ukończono: Relikt 1080 Ti — Prezent dla Flagera',
            body: 'Wysłałeś GTX 1080 Ti do centrum dowodzenia Flagera (+1 Autonomii, +90 EXP). W Akcie IV zapewni ci to jednorazową, darmową tarczę pochłaniającą pierwszy atak roju.',
            act: 2,
          },
          toast: 'Wysłano 1080 Ti Flagerowi! +1 AUTONOMII · +90 EXP · Bonusowa Tarcza w Akcie IV',
        },
        nextNodeId: 'gpu_outcome_flager',
      },
    ],
  },
  gpu_outcome_mount: {
    id: 'gpu_outcome_mount',
    speaker: 'flager',
    stageNote: 'Potężna karta na zewnętrznym riserze PCIe mruczy cicho obok terminala, a zielona dioda Pascala odbija się na biurku',
    text: 'Piękna sprawa. 11 giga czystego krzemu bez korporacyjnego kagańca. W końcu wyglądasz jak profesjonalista, młody.',
  },
  gpu_outcome_sell: {
    id: 'gpu_outcome_sell',
    speaker: 'flager',
    stageNote: 'Aukcja „KOLEKCJONERSKI RELIKT 2017 — SPRAWDZONA, PO SERWISIE” zamyka się po trzech minutach · +300 Kredytów',
    text: 'Szkoda takiego sprzętu, ale marża ładna. Tylko nie przepal tego w jeden wieczór jak Julek.',
  },
  gpu_outcome_flager: {
    id: 'gpu_outcome_flager',
    speaker: 'flager',
    stageNote: 'Po drugiej stronie implantu zapada zaskoczona cisza, po czym słychać cichy, autentyczny śmiech mentora',
    text: 'Kurwa, młody... serio oddajesz mi swojego Pascala? Wiesz co, wstawię ją prosto w główny węzeł stabilizacji. Jak wejdziesz do rdzenia Witek-Omegi w Akcie IV, ta bestia weźmie pierwsze uderzenie roju na swoją klatę. Masz moje słowo.',
  },
};

// Act III after the stream: the capsule scene before the descent to Level -2.
Object.assign(DIALOGUES, ACT3_AFTERMATH_DIALOGUES);

// Minority Control (Danek „Jasnowidz”): own nodes plus choices injected into existing ones.
Object.assign(DIALOGUES, DANEK_DIALOGUES);
injectDanekChoices(DIALOGUES);
