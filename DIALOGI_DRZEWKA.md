# CyberBlok 4: Protokół Pionizacja — Wszystkie Dialogi (Drzewka Odpowiedzi i Reakcji)

> Plik wygenerowany ze scenariusza gry (`src/game/script.ts`, `STREAM_CALLERS`, `EPILOGUE_BEATS`) do ręcznej redakcji i przepisania.
> Legenda: `[ID_WĘZŁA]` · `✔ SUKCES` / `✘ PORAŻKA` · `↪ [patrz: ID]` oznacza powrót lub odwołanie do już opisanego węzła.

## Spis treści
- 1. AKT I: STAN UMYSŁU (10 węzłów)
- 2. KAPSUŁA 3D — EKSPLORACJA, UKRYTA SKRYTKA I PRZETAKTOWANIE (13 węzłów)
- 3. KORYTARZ POZIOMU -2 (3D) — AUTOMAT Z NUGGETSAMI (LOKALNE ZDARZENIA) (6 węzłów)
- 4. KORYTARZ POZIOMU -2 (3D) — SĄSIAD Z CELI 4B (ROZGAŁĘZIONA SCENA) (10 węzłów)
- 5. ZADANIE POBOCZNE (AKT I/II): „CZERWONY PIKSEL SĄSIADA 4B” (12 węzłów)
- 6. PIWNICA CYBERBLOKU 4 (3D) — ROUTER + NIELEGALNA KOPARKA KRYPTO (19 węzłów)
- 7. AKT II: NIEPROSZONY GOŚĆ (23 węzłów)
- 8. AKT III: PIONIZACJA (Transmisja na żywo) (10 węzłów)
- 9. AKT IV: PROTOKÓŁ WITEK — SERWEROWNIA 3D I CHŁODZENIE AZOTEM (21 węzłów)
- 10. AKT V: ROZDZIAŁ 5 — CISZA RADIOWA (KULMINACJA W SIECI -> SERWEROWNIA 3D) (15 węzłów)
- 11. ZADANIE POBOCZNE: „SYGNAŁ POD LATARNIĄ” (Ulica przed CyberBlokiem 4) (14 węzłów)
- 12. ZADANIE POBOCZNE: „BIAŁY SZUM” (SZOPA PRZY ULICY & CYBER-KOZA) (18 węzłów)
- 13. ZADANIE POBOCZNE: „ZIEMNIAK BEZ ADRESU MAC” (BIO-PENDRIVE „KARTOFEL-BANK”) (11 węzłów)
- 14. ZADANIE POBOCZNE (AKT II): „ECHA Z 2020: SKRYTKA FIFIEGO” (16 węzłów)
- 15. ZADANIE POBOCZNE (AKT II): „RELIKT 1080 Ti” (Kram „BGA” · Zaułek za CyberBlokiem 4) (24 węzłów)
- 16. AKT III — TELEFONY NA ANTENIE (STREAM_CALLERS)
- 17. EPILOG — CUTSCENKA KOŃCOWA (EPILOGUE_BEATS)
- 18. ZADANIE POBOCZNE (AKT I–III): „MINORITY CONTROL” (Dziupla Danka · Piwnica) (75 węzłów)

---
## 1. AKT I: STAN UMYSŁU

**[act1_intro_1] SYSTEM IMPLANTU**
*Didaskalia: 06:30 · Przymusowa aktualizacja siatkówki (nieopłacona od 3 miesięcy) · Kapsuła na Poziomie -2*
> Zimny, błękitny impuls przebiega przez nerw wzrokowy. Nad głową, wśród plątaniny kabli izolowanych szarą taśmą klejącą, mruga czerwona dioda awaryjna. Otrzymano debuff „Przydziałowe Nuggetsy” (-20% prędkości, skurcz żołądka).
- **Głos pasywny** [`CWANIACTWO` ST 9]: _Pod kratką wentylacyjną obok koi coś delikatnie zabrzęczało przy wibracji alarmu. Śruby od pokrywy są luźne — ktoś tu wcześniej coś schował._
└─ → **[act1_intro_2] FLAGER**
│   *Didaskalia: Łącze implantowe z trzaskiem zakłóceń*
│   > Wstawaj, Misio, robota jest. Hajs się sam nie zrobi.
│   - **Głos pasywny** [`GADANE` ST 9]: _Dzwoni o 6:30 z takim pośpiechem, bo sam nie ma zapasowego łącza. Jeśli dobrze to rozegrasz, podbijesz stawkę za zlecenie._
│   - **Głos pasywny** [`ANTYJULEK` ST 9]: _Znowu testuje, jak nisko się schylisz. Nie musisz być potulny z samego rana._
│   **Opcje odpowiedzi:**
│   ├─ **[1]** „Kurwa, Flager... Jest środek nocy. Wciągnąłem wczoraj przydziałowe nuggetsy i mam taką srakę, że nawet nanoboty medyczne złożyły wypowiedzenie.”
│   │     _Kanoniczna · Bez ryzyka_
│   │   └─ → **[act1_flager_a] FLAGER**
│   │   │   > Zajebiście. Cieszę się, że u ciebie wszystko stabilnie. Dobra, słuchaj, mamy problem. Główny światłowód w twoim sektorze leży. Jakiś dron transportowy wjebał się prosto w węzeł komunikacyjny.
│   │   │   └─ → **[act1_fagatka_witek] FAGATKA**
│   │   │   │   *Didaskalia: Wstaje z koi, zahaczając głową o niski sufit kapsuły*
│   │   │   │   > Znowu?! Przysięgam, te drony mają wgrany algorytm Witka. Pamiętasz, jak w 2025 roku Witek rozwalił krzesłem ten kabel z Allegro za 25 zeta?
│   │   │   │   └─ → **[act1_flager_cry] FLAGER**
│   │   │   │   │   *Didaskalia: Ton suchy jak stary laminat*
│   │   │   │   │   > Pamiętam. I pamiętam, jak wtedy płakałeś.
│   │   │   │   │   **Opcje odpowiedzi:**
│   │   │   │   │   ├─ **[1]** „Nie płakałem! Tylko mi się wtedy interfejs zbugował!”
│   │   │   │   │   │     _Kanoniczna wymówka · ANTY-JULEK bez zmian_
│   │   │   │   │   │   └─ → **[act1_flager_quest] FLAGER**
│   │   │   │   │   │   │   > Płakałeś. A teraz słuchaj: musisz zejść do piwnicy i zresetować obejście na starym routerze. Tylko ostrożnie. Jak zewrzesz styki, to zjarasz kartę sieciową całego bloku.
│   │   │   │   │   │   │   *(koniec rozmowy)*
│   │   │   │   │   ├─ **[2]** „Chuj z tym kablem, mów, co mam robić.”
│   │   │   │   │   │     _+1 AUTONOMIA · +15 XP_
│   │   │   │   │   │   └─ → ↪ **[patrz: `act1_flager_quest`]**
│   │   │   │   │   └─ **[3]** „Płakałem? Chłopie, ten kabel za 25 zeta z Allegro trzymał wtedy cały nasz serwer, zanim w ogóle kupiłeś swój wizjer!”
│   │   │   │   │         _Rzut 2k6 ANTY-JULEK · Odbij docinkę o 2025 (+1 ANTY-JULEK, +1 AUTONOMIA)_
│   │   │   │   │         🎲 **Rzut 2k6 ANTYJULEK** (Czerwony, ST 9)
│   │   │   │   │       ├─ ✔ SUKCES → **[act1_flager_cry_win] FLAGER**
│   │   │   │   │       │   *Didaskalia: Krótkie chrząknięcie po drugiej stronie łącza*
│   │   │   │   │       │   > Dobra, dobra, pamięć to ty masz lepszą niż te twoje kości DDR4. Słuchaj uważnie: musisz zejść do piwnicy i zresetować obejście na starym routerze. Jak zewrzesz styki, to zjarasz kartę sieciową całego bloku.
│   │   │   │   │       │   *(koniec rozmowy)*
│   │   │   │   │       └─ ✘ PORAŻKA → ↪ **[patrz: `act1_flager_quest`]**
│   ├─ **[2]** „Sam sobie wstawaj o 6:30. Wyłącz ten czerwony alarm z siatkówki, bo mi zaraz oczy wypali.” *(wymaga ANTY-JULEK >= 2)*
│   │     _Wymaga ANTY-JULEK 2 · +1 AUTONOMIA · +25 XP (-10 K z nagrody)_
│   │   └─ → **[act1_flager_b] FLAGER**
│   │   │   > Nie pyskuj, młody, bo ci zdalnie zablokuję kibel. Główny światłowód w twoim sektorze leży. Jakiś dron transportowy wjebał się prosto w węzeł komunikacyjny.
│   │   │   └─ → ↪ **[patrz: `act1_fagatka_witek`]**
│   └─ **[3]** „6:30 to taryfa nocna, szefie. Dorzucasz trzydzieści kredytów premii albo śpię dalej, a ty sam lecisz do piwnicy.”
│         _Rzut 2k6 · Negocjacja wyższego bliczka (+30 K)_
│         🎲 **Rzut 2k6 GADANE** (Czerwony, ST 10)
│       ├─ ✔ SUKCES → **[act1_flager_haggle_win] FLAGER**
│       │   *Didaskalia: Krótka cisza na łączu, słychać zirytowane prychnięcie*
│       │   > Bezczelny się robisz na tych starych pamięciach... Dobra, dorzucę trzydzieści ziko do bliczka, ale ma działać przed siódmą. Główny światłowód w twoim sektorze leży — dron transportowy wjebał się w węzeł.
│       │   └─ → ↪ **[patrz: `act1_fagatka_witek`]**
│       └─ ✘ PORAŻKA → **[act1_flager_haggle_fail] FLAGER**
│       │   *Didaskalia: Śmiech suchy jak rdza*
│       │   > Taryfa nocna? Chłopie, ty śpisz w kapsule na mój koszt. Zrób to bez dyskusji, zanim ci podetnę przydział prądu. Główny światłowód leży, bo dron wjebał się w węzeł komunikacyjny.
│       │   └─ → ↪ **[patrz: `act1_fagatka_witek`]**

---
## 2. KAPSUŁA 3D — EKSPLORACJA, UKRYTA SKRYTKA I PRZETAKTOWANIE

**[act1_bigos] FAGATKA**
> Zimny bigos z wtorku w wgniecionej menażce. Obok leży kawałek tłustego papieru z zapisanym starym kuponem i stara grzałka oporowa.
- **Głos pasywny** [`LUTOWNICA` ST 9]: _Ten zasilacz przy terminalu ciągnie lewy prąd — jeśli podkręcisz napięcie na kondensatorach, Neo-Vinted policzy Ci 15% taniej za prowizję węzła._
**Opcje odpowiedzi:**
├─ **[1]** [Przetaktuj zasilacz terminala] Użyj lutownicy, żeby obejść prowizję węzła Neo-Vinted. *(ukryj gdy terminalOverclocked)*
│     _Biały Test LUTOWNICA · Stała zniżka -15% w Neo-Vinted_
│     🎲 **Rzut 2k6 LUTOWNICA** (Biały, ST 9)
│   ├─ ✔ SUKCES → **[act1_overclock_win] FAGATKA**
│   │   *Didaskalia: Wentylator terminala wchodzi na wyższe obroty, ekran CRT świeci ostrzej*
│   │   > Czysty lut. Zmostkowałem dzielnik napięcia — terminal przestał doliczać marżę Sektora Alfa na Neo-Vinted, a przy okazji ping spadł o 4 ms.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[act1_overclock_fail] FAGATKA**
│   │   *Didaskalia: Błękitna iskra strzela z obudowy*
│   │   > Auć! Ręce mi jeszcze drżą po tych nuggetsach. Lepiej podbić LUTOWNICĘ zanim spalę jedyny komputer w tej klitce.
│   │   *(koniec rozmowy)*
└─ **[2]** Zjedz łyżkę zimnego bigosu na zagryzkę po nuggetsach.
      _Klasyk z 2031 roku_
    └─ → **[act1_bigos_taste] FAGATKA**
    │   > Kapusta kiszona i kiełbasa syntetyczna drugiej kategorii. Wciąż bije na głowę przydziałowe nuggetsy z automatu.
    │   *(koniec rozmowy)*

**[act1_bed] FAGATKA**
> Koja sypialna. Jeśli teraz się położę, Flager odpali mi zdalny budzik prosto w nerw wzrokowy. Ale kratka wentylacyjna obok łóżka wygląda podejrzanie krzywo.
**Opcje odpowiedzi:**
├─ **[1]** [Zbadaj kratkę wentylacyjną pod podłogą] Sprawdź, czy ktoś nie schował tam fantów. *(ukryj gdy ventStashDiscovered)*
│     _Biały Test CWANIASTWO · Odkrywa ukryty obiekt 3D w kapsule_
│     🎲 **Rzut 2k6 CWANIACTWO** (Biały, ST 9)
│   ├─ ✔ SUKCES → **[act1_vent_found] FAGATKA**
│   │   *Didaskalia: Podważasz róg metalowej kratki — na podłodze kapsuły pojawia się ukryta kaseta techniczna*
│   │   > Ha! Poprzedni lokator zostawił pod kratką zaplombowaną kasetkę serwisową. Leży na wierzchu pośrodku podłogi — muszę ją tylko otworzyć.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[act1_vent_miss] FAGATKA**
│   │   > Tylko kurz i stara folia po fajkach. Może coś mi się przywidziało — wrócę tu, jak wyostrzę CWANIASTWO.
│   │   *(koniec rozmowy)*
└─ **[2]** Zostaw koję w spokoju. Czas działać.
      _Zamknij_
    └─ *(koniec / zamknięcie dialogu)*

**[act1_vent_stash] SYSTEM IMPLANTU**
*Didaskalia: Zaplombowana metalowa kasetka wyciągnięta spod kratki wentylacyjnej*
> Zardzewiała kasetka z magnetycznym zamkiem szyfrowym. W środku coś ciężkiego brzęczy.
**Opcje odpowiedzi:**
├─ **[1]** [Wypal zamek lutownicą] Roztop elektromagnes bez uszkodzenia środka.
│     _Biały Test LUTOWNICA · +60 K + Chip (+1 SKRYPTY)_
│     🎲 **Rzut 2k6 LUTOWNICA** (Biały, ST 10)
│   ├─ ✔ SUKCES → **[act1_stash_open] FAGATKA**
│   │   > Pękło jak suchy opłatek! W środku leżało 60 kredytów w fizycznych tokenach i stary chip akceleratora kodu. Poziom -2 jednak potrafi oddać.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[act1_stash_fail] FAGATKA**
│   │   > Cholerstwo się zacięło. Nie będę szarpał na siłę — podbiję statystykę i wrócę po ten łup.
│   │   *(koniec rozmowy)*
├─ **[2]** [Zbadaj ślady palców na pokrętle] Odgadnij stary kod z wytartych cyfr.
│     _Biały Test CWANIASTWO · +60 K + Chip (+1 SKRYPTY)_
│     🎲 **Rzut 2k6 CWANIACTWO** (Biały, ST 10)
│   ├─ ✔ SUKCES → ↪ **[patrz: `act1_stash_open`]**
│   └─ ✘ PORAŻKA → ↪ **[patrz: `act1_stash_fail`]**
└─ **[3]** Odłóż na później.
      _Zamknij_
    └─ *(koniec / zamknięcie dialogu)*

**[act1_ddr4_pickup] SYSTEM IMPLANTU**
> Zebrano: Skrzynka starych pamięci DDR4. Kości z epoki sprzed wielkiego krachu — kolekcjonerzy na Neo-Vinted płacą za to żywą gotówką.
- **Głos pasywny** [`GADANE` ST 10]: _Jak dodasz w opisie aukcji „niekopane, trzymane pod kocem”, zgarniesz ekstra 15 K powyżej ceny rynkowej._
*(koniec rozmowy)*

**[act1_jacket_pickup] FAGATKA**
> Kurtka z kapturem i stara lutownica w kieszeni. Można schodzić na korytarz Poziomu -2 i do piwnicy.
*(koniec rozmowy)*

**[act1_need_jacket] FAGATKA**
> Nie wyjdę na korytarz w samych gaciach i bez lutownicy. Najpierw zgarnę kurtkę spod prawej ściany.
*(koniec rozmowy)*

---
## 3. KORYTARZ POZIOMU -2 (3D) — AUTOMAT Z NUGGETSAMI (LOKALNE ZDARZENIA)

**[act1_vending] FAGATKA**
*Didaskalia: Czerwony automat „NUGGETS 2031” buczy głośno, rzucając krwawą poświatę na mokry beton*
> Automat z przydziałowymi nuggetsami. To przez niego umieram od 6:30. Pod dolną klapką widać serwisowy port diagnostyczny oraz kasetę z tokenami i tabletkami Gastro-Fix.
- **Głos pasywny** [`SKRYPTY` ST 9]: _Ten sterownik działa na niezabezpieczonym jądrze z 2027 roku. Możesz przełączyć cały automat w tryb darmowego rozdawnictwa (FREE MODE) i zrobić sąsiadom święto._
- **Głos pasywny** [`LUTOWNICA` ST 9]: _Boczna blacha wisi na dwóch zmęczonych nitach. Jedno precyzyjne podważenie i wyciągniesz z wrzutnika zarówno gotówkę, jak i zapas Gastro-Fix._
**Opcje odpowiedzi:**
├─ **[1]** [Przeprogramuj firmware na FREE MODE] Zhakuj terminal automatu i uwolnij zapasy dla bloku.
│     _Biały Test SKRYPTY · Zmienia wygląd automatu 3D na zielony · Darmowy Gastro-Fix + +1 AUTONOMIA_
│     🎲 **Rzut 2k6 SKRYPTY** (Biały, ST 10)
│   ├─ ✔ SUKCES → **[act1_vending_hack_win] SYSTEM IMPLANTU**
│   │   *Didaskalia: Czerwony ekran automatu gaśnie i rozbłyska czystą szmaragdową zielenią: [PRZYDZIAŁ OTWARTY]*
│   │   > Z klapki wypada blister tabletek „Gastro-Fix 31”. Łykasz jedną na miejscu — skurcze żołądka ustępują natychmiast, a zielona łuna zalewa korytarz.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[act1_vending_fail] SYSTEM IMPLANTU**
│   │   *Didaskalia: Krótki pisk syreny, czerwony stroboskop na obudowie i przeskok ładunku po palcach*
│   │   > WYKRYTO INGERENCJĘ // BLOKADA MECHANIZMU. Prąd lekko wyprostował Ci fryzurę (-1 ANTY-JULEK). Możesz spróbować ponownie po rozwinięciu statystyki.
│   │   *(koniec rozmowy)*
├─ **[2]** [Rozbrój obudowę lutownicą] Wybebesz kasetkę serwisową po leki i kredyty.
│     _Biały Test LUTOWNICA · Automat 3D zaczyna iskrzyć · Darmowy Gastro-Fix + +45 K_
│     🎲 **Rzut 2k6 LUTOWNICA** (Biały, ST 10)
│   ├─ ✔ SUKCES → **[act1_vending_smash_win] FAGATKA**
│   │   *Didaskalia: Z wnętrza sypią się pomarańczowe iskry, garść tokenów i zapasowy blister Gastro-Fix*
│   │   > Czterdzieści pięć kredytów i lek na żołądek bez płacenia złodziejom z Sektora Alfa. Automat trochę dymi, ale przynajmniej przestał buczeć.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → ↪ **[patrz: `act1_vending_fail`]**
├─ **[3]** [Kartofel-Bank] Wbij elektrody w przydziałowego nuggetsa z automatu. *(pokaż gdy kartofelFound, ukryj gdy kartofelCharged)*
│     _Ścieżka „Julka” · Próba zasilenia pendrive’a syntetycznym mięsem_
│   └─ → **[kartofel_nugget_fail] SYSTEM IMPLANTU**
│   │   *Didaskalia: Ścieżka „Julka” · Gęsty gryzący dym i błękitna iskra z elektrod*
│   │   > Wbijasz miedzianą i cynkową elektrodę prosto w przydziałowego nuggetsa. Syntetyczna masa natychmiast zaczyna skwierczeć, dymić i śmierdzieć spalonym plastikiem.
│   │   > 
│   │   > Dioda na pendrive’ie mruga wściekle na czerwono: ERROR: 98% POLYMERS DETECTED. Małe zwarcie kopie Cię po palcach (-5% HEP). Z tego korporacyjnego kleju prądu nie będzie — trzeba znaleźć prawdziwego, organicznego ziemniaka.
│   │   *(koniec rozmowy)*
└─ **[4]** Zostaw ten złom w spokoju. Nigdy więcej nuggetsów.
      _Odejdź_
    └─ *(koniec / zamknięcie dialogu)*

**[act1_vending_after_free] FAGATKA**
> Automat świeci kojącą zielenią w trybie FREE MODE. Żołądek już jak nowy, a cały Poziom -2 nie musi dzisiaj głodować.
**Opcje odpowiedzi:**
├─ **[1]** [Kartofel-Bank] Wbij elektrody w darmowego przydziałowego nuggetsa. *(pokaż gdy kartofelFound, ukryj gdy kartofelCharged)*
│     _Ścieżka „Julka” · Próba zasilenia pendrive’a nuggetsem z automatu_
│   └─ → ↪ **[patrz: `kartofel_nugget_fail`]**
└─ **[2]** Odejdź od automatu. *(pokaż gdy kartofelFound, ukryj gdy kartofelCharged)*
    └─ *(koniec / zamknięcie dialogu)*

**[act1_vending_after_smashed] FAGATKA**
> Wypatroszony wrak automatu posypuje korytarz pomarańczowymi iskrami. Swoje już z niego wyciągnąłem.
**Opcje odpowiedzi:**
├─ **[1]** [Kartofel-Bank] Wbij elektrody w leżącego na podłodze przydziałowego nuggetsa. *(pokaż gdy kartofelFound, ukryj gdy kartofelCharged)*
│     _Ścieżka „Julka” · Próba zasilenia pendrive’a syntetycznym nuggetsem_
│   └─ → ↪ **[patrz: `kartofel_nugget_fail`]**
└─ **[2]** Zostaw wrak w spokoju. *(pokaż gdy kartofelFound, ukryj gdy kartofelCharged)*
    └─ *(koniec / zamknięcie dialogu)*

---
## 4. KORYTARZ POZIOMU -2 (3D) — SĄSIAD Z CELI 4B (ROZGAŁĘZIONA SCENA)

**[act1_neighbor] SĄSIAD Z CELI 4B**
*Didaskalia: Stoi pod drzwiami 4B w czarnej skórzanej kurtce, z czerwonym wizjerem na oku i papierosem w ustach*
> Zrozum swoje wnętrze, a zhakujesz system... Oddech... Harmonia... Sektor Alfa uczy nas spokoju...
- **Głos pasywny** [`CWANIACTWO` ST 9]: _Przyjrzyj się modułowi przy czerwonym wizjerze — ma dolutowany mikronadajnik podprogowy Sektora Alfa. A z kieszeni jego czarnej skórzanej kurtki wystaje żółta karta z kodem serwisowym piwnicy._
**Opcje odpowiedzi:**
├─ **[1]** [Wyrwij go z transu] „Stary, tynk leci ci na łeb, a Kondzio trzepie na tobie kasę. Zdejmij te słuchawki i pogadaj jak człowiek.”
│     _Biały Test GADANE · Zdejmuje słuchawki w 3D + daje hasło do piwnicy (+2 do testów routera)_
│     🎲 **Rzut 2k6 GADANE** (Biały, ST 10)
│   ├─ ✔ SUKCES → **[act1_neighbor_wake_win] SĄSIAD Z CELI 4B**
│   │   *Didaskalia: Mruga oczami, powoli zdejmuje świecące słuchawki i kładzie je obok maty*
│   │   > Czekaj... jak długo ja tu siedziałem? Głowa mnie pęka. Słuchaj, pracowałem kiedyś przy kablach w piwnicy. Masz moją kartę serwisową ze schematem — i powiedz temu całemu Kondziowi, jeśli go kiedyś spotkasz, że kończę z jego sektą.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[act1_neighbor_wake_fail] SĄSIAD Z CELI 4B**
│   │   *Didaskalia: Uśmiecha się nieobecnie, pogłaśniając słuchawki*
│   │   > Twoja złość to tylko wysoki ping duszy, bracie... Oddychaj z Sektorem Alfa...
│   │   *(koniec rozmowy)*
├─ **[2]** [Przeprogramuj częstotliwość słuchawek] Podmień podcast Kondzia na surowe archiwum Flagera.
│     _Czerwony Test CWANIASTWO · Zmienia kolor słuchawek 3D na cyjan + +30 K_
│     🎲 **Rzut 2k6 CWANIACTWO** (Czerwony, ST 10)
│   ├─ ✔ SUKCES → **[act1_neighbor_reprog_win] SĄSIAD Z CELI 4B**
│   │   *Didaskalia: Diody na słuchawkach przeskakują z fioletu na ostry cyjan. Sąsiad prostuje plecy jak struna.*
│   │   > „Nie bądź jak Julek... Julek to stan umysłu...” Kurde, ale mocny przekaz! Masz tu trzydzieści kredytów za kalibrację kanału i mój stary schemat routera z piwnicy!
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[act1_neighbor_reprog_fail] FAGATKA**
│   │   > Zabezpieczone parowaniem Bluetooth 9. Nie udało się podmienić strumienia zanim odwrócił głowę.
│   │   *(koniec rozmowy)*
├─ **[3]** [Spionizuj go jak Flager] „Wstawaj, brudasie! Zaraz ci odetnę tlen w celi jak nie oddasz klucza!”
│     _Czerwony Test ANTY-JULEK · Sąsiad ucieka ze sceny 3D + +1 AUTONOMIA_
│     🎲 **Rzut 2k6 ANTYJULEK** (Czerwony, ST 9)
│   ├─ ✔ SUKCES → **[act1_neighbor_fled_win] SĄSIAD Z CELI 4B**
│   │   *Didaskalia: Zrywa się z krzykiem i zamyka za sobą pancerne drzwi celi 4B. Na pustej macie zostaje żółta karta.*
│   │   > Jezu, tylko nie odcinaj tlenu!! Bierz kartę serwisową i daj mi spokój!!
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → ↪ **[patrz: `act1_neighbor_wake_fail`]**
└─ **[4]** Omiń go szerokim łukiem.
      _Bez zmian_
    └─ → **[act1_neighbor_fagatka] FAGATKA**
    │   > Znowu medytuje do podcastów Kondzia. Sektor -2 się sypie, tynk leci na głowę, a typ szuka czakry między rurami od ścieków.
    │   *(koniec rozmowy)*

**[act1_neighbor_after_awake] SĄSIAD Z CELI 4B**
*Didaskalia: Mruga nerwowo lewym okiem — w jego czerwonym wizjerze co chwilę miga jaskrawy baner reklamowy*
> Dzięki za kubeł zimnej wody, Fagatka. Słuchawki leżą wyłączone, ale ten cholerny wizjer dalej mi sypie prosto w oko chwilówkami z Sektora Alfa! I jeszcze jeden martwy piksel mruga dokładnie na środku.
- **Wariant tonu** (`flagi: vendingState=hacked_free`):
  *Didaskalia: Uśmiecha się z ulgą, zerkając w stronę automatu, choć lewe oko wciąż mu drga od banerów*
  > Widziałem, co zrobiłeś z automatem — w końcu normalny chłop na tym piętrze! Tylko ten pieprzony wizjer dalej mi pcha w oko chwilówki z Sektora Alfa i jakiś martwy piksel mi mruga centralnie przed nosem.
- **Wariant tonu** (`flagi: vendingState=smashed`):
  *Didaskalia: Zerka nerwowo w stronę rozbitego automatu i cofa się pół kroku pod drzwi 4B*
  > Słuchawki wyłączyłem, ale po tym, jak rozwaliłeś automat, to się trochę boję ciebie o coś prosić... Ten wizjer dalej mi sypie w oko chwilówkami Sektora Alfa, a czerwony piksel nie daje nawet zasnąć.
**Opcje odpowiedzi:**
├─ **[1]** „Pokaż ten wizjer. Wytnę ci ten adware bez resetowania pamięci.”
│     _Zadanie poboczne: Czerwony Piksel · Korytarz / Ulica / Piwnica_
│   └─ → **[redpixel_intro] SĄSIAD Z CELI 4B**
│   │   *Didaskalia: Zsuwa na sekundę krawędź wizjera — na bocznej obudowie widać dolutowany miniaturowy chip Sektora Alfa*
│   │   > Byle tylko nie skasować mi kalibracji z 2024 roku, bo znowu będę widział korytarz w 240p. Jak wyciągniesz czysty filtr `hosts.alfablok` z routera w piwnicy albo ze skrzynki na ulicy, to wgrasz mi łatkę bez cięcia. Albo znajdź opornik 470 Ω w tych workach z elektrośmieciami na górze i utnij temu cholerstwu prąd.
│   │   └─ → **[redpixel_hub] SĄSIAD Z CELI 4B**
│   │   │   *Didaskalia: Czerwona dioda wizjera mruga nerwowo w rytmie korporacyjnego dżingla „KREDYT-TLEN 0%”*
│   │   │   > I jak, Fagatka? Znalazłeś coś na ten czerwony piksel i reklamy Sektora Alfa, czy robimy to na żywioł?
│   │   │   - **Wariant tonu** (`relacja: hostile/tense`):
│   │   │     *Didaskalia: Trzyma rękę blisko oprawki wizjera, jakby obawiał się, że zaraz mu go wyrwiesz*
│   │   │     > Tylko ostrożnie z łapami, dobra? Masz w ogóle jakiś konkret na ten adware, czy chcesz mi to załatwić tak jak ten automat?
│   │   │   - **Wariant tonu** (`relacja: warm/trusted`):
│   │   │     *Didaskalia: Wyciąga z kieszeni paczkę szlugów i patrzy na ciebie z wyraźną nadzieją*
│   │   │     > No, nareszcie! Masz już ten filtr albo opornik, czy lecimy na żywioł? W twoich rękach to chociaż wiem, że nie oślepnę.
│   │   │   **Opcje odpowiedzi:**
│   │   │   ├─ **[1]** „Dawaj port diagnostyczny — wrzucę ci czysty filtr DNS i wytnę domenę Sektora Alfa.”
│   │   │   │     _Biały Test SKRYPTY (DT 10) · +2 z plikiem hosts.alfablok_
│   │   │   │     🎲 **Rzut 2k6 SKRYPTY** (Biały, ST 10)
│   │   │   │   ├─ ✔ SUKCES → **[redpixel_dns_win] SĄSIAD Z CELI 4B**
│   │   │   │   │   *Didaskalia: Czerwona poświata wizjera przechodzi w kojącą, czystą zieleń. Sąsiad wypuszcza długi obłok dymu.*
│   │   │   │   │   > O kurczę... Cisza! Zero banerów, zero chwilówek, nawet martwy piksel zgasł! Jesteś magik, Fagatka. Łap czterdzieści pięć kredytów i ostatnią paczkę analogowych „Mocnych 2031” — jeszcze ci się przydadzą.
│   │   │   │   │   *(koniec rozmowy)*
│   │   │   │   └─ ✘ PORAŻKA → **[redpixel_dns_fail] SĄSIAD Z CELI 4B**
│   │   │   │   │   *Didaskalia: Z wizjera rozlega się 8-bitowy dżingiel reklamowy o 200% głośności*
│   │   │   │   │   > Ała! Wyskoczył mi na całe oko kupon na sojowe nuggetsy! Bez czystego pliku `hosts.alfablok` z Piwnicy albo skrzynki na Ulicy ten firewall Sektora Alfa nas nie puści.
│   │   │   │   │   *(koniec rozmowy)*
│   │   │   ├─ **[2]** „Nie ruszaj łbem — wylutuję ci ten chip adware na żywo i zepnę zasilanie opornikiem.”
│   │   │   │     _Biały Test LUTOWNICA (DT 10) · +2 z Opornikiem 470 Ω z e-odpadów_
│   │   │   │     🎲 **Rzut 2k6 LUTOWNICA** (Biały, ST 10)
│   │   │   │   ├─ ✔ SUKCES → **[redpixel_solder_win] SĄSIAD Z CELI 4B**
│   │   │   │   │   *Didaskalia: Kłębek dymu z kalafonii, delikatne kliknięcie — wizjer zapala się ciepłym, stabilnym bursztynem*
│   │   │   │   │   > Czysta robota! Nawet nie poczułem gorąca, a ten syf wreszcie zniknął z siatkówki. A ten wylutowany chip weź sobie na pamiątkę — na obudowie ma numer seryjny Sektora Alfa. Kondzio na bank nie chciałby, żeby ktoś go pokazał na głos.
│   │   │   │   │   *(koniec rozmowy)*
│   │   │   │   └─ ✘ PORAŻKA → **[redpixel_solder_fail] FAGATKA**
│   │   │   │   │   > Iskra przeskoczyła po obudowie wizjera! Bez porządnego opornika 470 Ω z worków e-odpadów na Ulicy spalę mu całą optykę.
│   │   │   │   │   *(koniec rozmowy)*
│   │   │   ├─ **[3]** „Daj na sekundę, przełączę kanał…” (Podmień reklamy na promo swojego streamu o 20:00) *(ukryj gdy redPixelHijackFailed)*
│   │   │   │     _Czerwony Test CWANIACTWO (DT 11) · +60 K + fioletowy wizjer 3D_
│   │   │   │     🎲 **Rzut 2k6 CWANIACTWO** (Czerwony, ST 11)
│   │   │   │   ├─ ✔ SUKCES → **[redpixel_hijack_win] SĄSIAD Z CELI 4B**
│   │   │   │   │   *Didaskalia: Wizjer rozbłyska neonowym fioletem z przewijającym się napisem „STREAM FAGATKI 20:00 — WBIJAJ!”*
│   │   │   │   │   > Eee... nie ma już chwilówek, ale dlaczego w rogu oka lata mi reklama twojego kanału? Dobra, przynajmniej nie miga na czerwono. Masz tu sześćdziesiąt kredytów za fatygę, cwaniaku.
│   │   │   │   │   *(koniec rozmowy)*
│   │   │   │   └─ ✘ PORAŻKA → **[redpixel_hijack_fail] SĄSIAD Z CELI 4B**
│   │   │   │   │   *Didaskalia: Patrzy podejrzliwie znad oprawki wizjera*
│   │   │   │   │   > Ej, widzę w logu, że próbujesz mi wkleić link do swojego kanału! O nie, na taki „serwis” się nie piszę. Zrób to porządnie albo wcale.
│   │   │   │   │   *(koniec rozmowy)*
│   │   │   ├─ **[4]** [Czarna taśma izolacyjna] „Przestań jęczeć — zaklejamy diodę i wracasz do pionu.”
│   │   │   │     _Czerwony Test ANTY-JULEK (DT 9) · +1 AUTONOMIA + przygaszony wizjer 3D_
│   │   │   │     🎲 **Rzut 2k6 ANTYJULEK** (Czerwony, ST 9)
│   │   │   │   ├─ ✔ SUKCES → **[redpixel_tape_win] SĄSIAD Z CELI 4B**
│   │   │   │   │   *Didaskalia: Czarny pasek taśmy izolacyjnej równo przykrywa dolną krawędź wizjera. Światło wyraźnie przygasa.*
│   │   │   │   │   > No... w sumie nic już nie mruga. Kąt widzenia spadł o trzydzieści procent, ale przynajmniej mam spokój w głowie. Dzięki za twardy reset, Fagatka.
│   │   │   │   │   *(koniec rozmowy)*
│   │   │   │   └─ ✘ PORAŻKA → **[redpixel_tape_fail] SĄSIAD Z CELI 4B**
│   │   │   │   │   > Spokojnie z tą taśmą! Jeszcze mi rzęsy wyrwiesz! Przyjdź z lutownicą albo kablem, jak człowiek.
│   │   │   │   │   *(koniec rozmowy)*
│   │   │   └─ **[5]** „Wrócę, jak znajdę części na Ulicy albo w Piwnicy.”
│   │   │       └─ *(koniec / zamknięcie dialogu)*
└─ **[2]** „Trzymaj się, wrócę z narzędziami jak ogarnę swoje sprawy.”
    └─ *(koniec / zamknięcie dialogu)*

**[act1_neighbor_after_reprog] SĄSIAD Z CELI 4B**
*Didaskalia: Stoi wyprostowany jak struna, ale co 15 sekund krzywi się od czerwonego błysku w wizjerze*
> „Wstawaj, brudasie, hajs się sam nie zrobi...” Kurde, ta nowa mantra stawia do pionu! Tylko wizjer dostał od niej czkawki — Sektor Alfa dalej mi wciska w oko chwilówki i jakiś czerwony piksel mruga bez przerwy.
**Opcje odpowiedzi:**
├─ **[1]** „Daj, ogarnę ci ten wizjer zanim dostaniesz oczopląsu.”
│     _Zadanie poboczne: Czerwony Piksel · Korytarz / Ulica / Piwnica_
│   └─ → ↪ **[patrz: `redpixel_intro`]**
└─ **[2]** „Mrugaj w rytm mantry, wrócę później.”
    └─ *(koniec / zamknięcie dialogu)*

**[act1_neighbor_after_fled] FAGATKA**
> Pusta mata po Sąsiedzie 4B i pomięta kartka z napisem „Wyszłem po spokój, nie pukać”. Flager byłby ze mnie dumny.
*(koniec rozmowy)*

---
## 5. ZADANIE POBOCZNE (AKT I/II): „CZERWONY PIKSEL SĄSIADA 4B”

↪ **[patrz: `redpixel_intro`]**
**[redpixel_after_done] SĄSIAD Z CELI 4B**
> Wizjer śmiga bez ani jednego spamu od Sektora Alfa. Jak kiedyś będziesz potrzebować wsparcia na korytarzu Poziomu -2, mów śmiało, Fagatka.
- **Wariant tonu** (`flagi: redPixelOutcome=hijacked_ads`):
  *Didaskalia: W fioletowej poświacie wizjera powoli przesuwa się napis „STREAM FAGATKI 20:00”*
  > Spamu od korpo już nie ma, fakt, ale twój baner lata mi po lewym oku jak mucha. Dobrze, że chociaż zapłaciłem raz, cwaniaku — więcej tu przy moim wizjerze nie grzeb.
- **Wariant tonu** (`flagi: redPixelOutcome=taped_over`):
  *Didaskalia: Przekrzywia głowę, żeby spojrzeć na ciebie ponad paskiem czarnej taśmy izolacyjnej*
  > No cóż... pół korytarza mam w ciemnościach, ale przynajmniej nic mi po głowie nie miga. Taśma izolacyjna trzyma mocniej niż obietnice Sektora Alfa.
- **Wariant tonu** (`relacja: trusted`):
  *Didaskalia: Kiwa głową z wyraźną wdzięcznością i wyciąga papierosa*
  > Obraz jak żyleta, zero chwilówek, zero szumu. Jakby na tym piętrze kiedykolwiek było gorąco — drzwi 4B masz zawsze otwarte, Fagatka. Swój chłop jesteś.
*(koniec rozmowy)*

**[redpixel_router_hosts] SYSTEM IMPLANTU**
*Didaskalia: Router działa stabilnie · W buforze diagnostycznym miga lista czarnych domen Sektora Alfa*
> WĘZEŁ KOMUNIKACYJNY POZIOMU -2 // STATUS: ONLINE. Zauważasz w tablicy routingu gotową listę filtrów reklamowych Sektora Alfa — idealną do oczyszczenia wizjera Sąsiada 4B.
**Opcje odpowiedzi:**
├─ **[1]** [Czerwony Piksel] Zgraj plik `hosts.alfablok` na przenośną pamięć.
│     _Daje +2 do testu SKRYPTY u Sąsiada 4B_
│   └─ *(koniec / zamknięcie dialogu)*
└─ **[2]** Zostaw router w spokoju.
    └─ *(koniec / zamknięcie dialogu)*

---
## 6. PIWNICA CYBERBLOKU 4 (3D) — ROUTER + NIELEGALNA KOPARKA KRYPTO

**[act1_miner] SYSTEM IMPLANTU**
*Didaskalia: Otwarty stelaż z czterema gorącymi kartami GPU buczy w rogu piwnicy*
> NIELEGALNA KOPARKA KRYPTO (Węzeł Pasożytniczy). Ciągnie 40% pasma Poziomu -2 i podgrzewa kable.
**Opcje odpowiedzi:**
├─ **[1]** [Odetnij pasożyta lutownicą] Wypnij koparkę i wyczyść linię bloku.
│     _Biały Test LUTOWNICA · Koparka 3D gaśnie · Stałe -8 ms PING + +50 XP_
│     🎲 **Rzut 2k6 LUTOWNICA** (Biały, ST 10)
│   ├─ ✔ SUKCES → **[act1_miner_cut_win] FAGATKA**
│   │   *Didaskalia: Wentylatory cichną, pomarańczowe diody gasną jedna po drugiej*
│   │   > Koniec darmowego prądu, cwaniaczku. Od razu czuć na linii, że opóźnienia spadły o osiem milisekund.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[act1_miner_fail] FAGATKA**
│   │   > Obudowa parzy w łapy, a skrypt odrzucił certyfikat. Trzeba tu wrócić lepiej przygotowanym.
│   │   *(koniec rozmowy)*
├─ **[2]** [Przepnij portfel wypłat na siebie] Zostaw koparkę włączoną, ale zgarnij jej urobek.
│     _Czerwony Test SKRYPTY · Diody 3D zmieniają kolor na cyjan · +130 K + +55 XP_
│     🎲 **Rzut 2k6 SKRYPTY** (Czerwony, ST 10)
│   ├─ ✔ SUKCES → **[act1_miner_hijack_win] FAGATKA**
│   │   *Didaskalia: Diody koparki przeskakują na błękitny cyjan — portfel implantowy pika potwierdzeniem przelewu*
│   │   > Sto trzydzieści kredytów z nieodebranego bufora. Kto znalazł, ten bierze — jak to mówi Flager, nigdy nie bądź jak Julek.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → ↪ **[patrz: `act1_miner_fail`]**
└─ **[3]** Na razie nie ruszaj koparki.
      _Odejdź_
    └─ *(koniec / zamknięcie dialogu)*

**[act1_miner_after_cut] FAGATKA**
> Zimny, martwy stelaż po lewej koparce. Przynajmniej już nie dławi naszego światłowodu.
*(koniec rozmowy)*

**[act1_miner_after_hijacked] FAGATKA**
> Moja własna cyjanowa koparka cicho mruczy w kącie piwnicy. Oby Flager nie sprawdził licznika za szybko.
*(koniec rozmowy)*

**[act1_router_prep] SYSTEM IMPLANTU**
*Didaskalia: Skrzynka rozdzielcza wygląda jak spaghetti po brutalnej wojnie domowej. Obok leży rozbity dron transportowy.*
> WĘZEŁ KOMUNIKACYJNY POZIOMU -2 // STATUS: ZERWANE ŁĄCZE. Dron transportowy z „nowym algorytmem od Witka” wbił się prosto w szafę, wyrywając kolorowe pętle światłowodów.
- **Głos pasywny** [`CWANIACTWO` ST 9]: _Zaraz... Jeden gruby czarny przewód zasilający w ogóle nie idzie do mieszkań! Wije się w prawy dolny róg piwnicy — ktoś podpiął na lewo koparkę krypto do naszego łącza!_
**Opcje odpowiedzi:**
├─ **[1]** [Ręczne przepięcie światłowodu] Otwórz panel styków i podepnij 3 pary w tym spaghetti kabli.
│     _Minigra techniczna · Bez rzutu kośćmi_
│   └─ *(koniec / zamknięcie dialogu)*
├─ **[2]** [Wykręć czarną skrzynkę z rozbitego drona] Sprawdź, czy to naprawdę „algorytm Witka” wbił go w światłowód. *(ukryj gdy droneInspected)*
│     _Biały Test LUTOWNICA · +40 K za części + +1 SKRYPTY z modułu nawigacji_
│     🎲 **Rzut 2k6 LUTOWNICA** (Biały, ST 9)
│   ├─ ✔ SUKCES → **[act1_drone_salvage_win] FAGATKA**
│   │   *Didaskalia: Podważasz przypaloną pokrywę drona — na kości pamięci pulsuje rdzawy ciąg 0xW1T3K*
│   │   > Miałem rację! Ten dron wcale nie stracił GPS-u. Ktoś nadpisał mu wektor lotu rdzawym nagłówkiem 0xW1T3K, żeby przywalił dokładnie w nasz światłowód. Kondensatory pójdą za 40 K, a koprocesor przyda się do skryptów.
│   │   └─ → ↪ **[patrz: `act1_router_prep`]**
│   └─ ✘ PORAŻKA → **[act1_drone_salvage_fail] FAGATKA**
│   │   > Śruby w pancerzu drona stopiły się od uderzenia. Bez pewniejszej ręki z LUTOWNICĄ nie wyciągnę modułu w całości.
│   │   └─ → ↪ **[patrz: `act1_router_prep`]**
├─ **[3]** [Mostkowanie sprzętowe lutownicą] Zlutuj obejście na krótko poza uszkodzoną płytą.
│     _Biały Test LUTOWNICA · Natychmiastowa naprawa bez minigry + +45 XP_
│     🎲 **Rzut 2k6 LUTOWNICA** (Biały, ST 11)
│   ├─ ✔ SUKCES → **[act1_router_anomaly] SYSTEM IMPLANTU**
│   │   *Didaskalia: Na pół sekundy monitor routera zalewa rdzawy zrzut pamięci*
│   │   > ERR_0xW1T3K // SELF-REPLICATING PIXEL — Wykryto nienaturalną sygnaturę w nagłówkach pakietów. Zanim klikniesz główny przełącznik, możesz zbadać log.
│   │   **Opcje odpowiedzi:**
│   │   ├─ **[1]** [Zgłoś anomalię] „Flager, logi tego routera wyglądają srodze dziwnie. W nagłówkach widzę rdzawy kod, jakby martwe piksele same się replikowały.” *(wymaga SKRYPTY >= 2)*
│   │   │     _Wymaga SKRYPTY 2 · Odblokowuje wpis „Rdzawy ślad” + +35 XP_
│   │   │   └─ → **[act1_router_flager_ignore] FLAGER**
│   │   │   │   > Zignoruj to, pewnie śmieci z systemu predykcyjnego. Rób swoje i przełączaj światłowód.
│   │   │   │   └─ → **[act1_router_done] FAGATKA**
│   │   │   │   │   *Didaskalia: Kontrolka zmienia kolor z czerwieni na zieleń. Dźwięk przywróconej sieci.*
│   │   │   │   │   > Mam ping na poziomie 20 ms. Jestem geniuszem.
│   │   │   │   │   └─ → **[act1_flager_blik] FLAGER**
│   │   │   │   │   │   > Jesteś cwelem, ale moim cwelem. Masz tu bliczka na szlugi. Tytuł przelewu: „szlugi i obladzanie”.
│   │   │   │   │   │   - **Wariant tonu** (`relacja: warm/trusted`):
│   │   │   │   │   │     *Didaskalia: W słuchawce słychać krótkie, niemal zadowolone prychnięcie*
│   │   │   │   │   │     > Dobra robota, młody — czysto i bez marudzenia. Może jeszcze będą z ciebie ludzie. Masz tu bliczka na szlugi, tytuł jak zawsze: „szlugi i obladzanie”.
│   │   │   │   │   │   - **Wariant tonu** (`relacja: tense/hostile`):
│   │   │   │   │   │     *Didaskalia: Ton lodowaty, bez cienia żartu*
│   │   │   │   │   │     > Wreszcie. Po tym twoim porannym pyskowaniu myślałem, że zjarasz całą piwnicę. Masz bliczka na szlugi — i nie każ mi więcej czekać.
│   │   │   │   │   │   └─ → **[act1_fagatka_ddr4_chat] FAGATKA**
│   │   │   │   │   │   │   > Dzięki. A tak w ogóle, mamy dzisiaj jakiś grupowy byznes? Znalazłem skrzynkę starych pamięci DDR4.
│   │   │   │   │   │   │   **Opcje odpowiedzi:**
│   │   │   │   │   │   │   ├─ **[1]** „Zanim się rozłączysz — słyszałem, że znasz kogoś wysoko w Sektorze Alfa jeszcze z czasów YouTube. O kim ty milczysz?”
│   │   │   │   │   │   │   │     _Czerwony Test GADANE · Przyciśnij Flagera (+2 do negocjacji z Kondziem w Akcie II)_
│   │   │   │   │   │   │   │     🎲 **Rzut 2k6 GADANE** (Czerwony, ST 10)
│   │   │   │   │   │   │   │   ├─ ✔ SUKCES → **[act1_flager_secret_win] FLAGER**
│   │   │   │   │   │   │   │   │   *Didaskalia: Chwila ciszy i ciężkie westchnienie w mikrofon*
│   │   │   │   │   │   │   │   │   > Skąd ty... Dobra, młody, zamknij jadaczkę, ale powiem ci jedno: jak Kondzio kiedyś się odezwie, nie wierz w jego gadkę o „przypadkowym backdoorze”. W 2023 sam sprzedawał nasze dane pod ruch w Sektorze Alfa. Zapamiętaj to.
│   │   │   │   │   │   │   │   │   └─ → **[act1_flager_julek] FLAGER**
│   │   │   │   │   │   │   │   │   │   > Wystaw te DDR4 na Neo-Vinted, kolekcjonerzy kupią wszystko. Tylko nie rozwal tego hajsu od razu. Pamiętasz, co ustaliliśmy? Nigdy nie bądź jak Julek. Julek to stan umysłu.
│   │   │   │   │   │   │   │   │   │   - **Wariant tonu** (`JULKIZACJA`):
│   │   │   │   │   │   │   │   │   │     *Didaskalia: Przez trzask łącza przebija szczera irytacja*
│   │   │   │   │   │   │   │   │   │     > Wystaw te DDR4 na Neo-Vinted i w końcu weź się w garść, bo gadasz dziś jak textbookowy Julek. Jedna wypłata i już widzę, jak przepalasz wszystko w pół godziny. Ogarnij łeb i wracaj do kapsuły.
│   │   │   │   │   │   │   │   │   │   - **Wariant tonu** (`relacja: warm/trusted`):
│   │   │   │   │   │   │   │   │   │     > Puść te DDR4 na Neo-Vinted — kolekcjonerzy zeżrą je z pocałowaniem ręki. Tylko pilnuj marży i nie rób z siebie Julka. Wbijaj do lobby, jak się ogarniesz.
│   │   │   │   │   │   │   │   │   │   *(koniec rozmowy)*
│   │   │   │   │   │   │   │   └─ ✘ PORAŻKA → ↪ **[patrz: `act1_flager_julek`]**
│   │   │   │   │   │   │   └─ **[2]** „Dobra, wystawię je zaraz na Neo-Vinted i wbijam do lobby.”
│   │   │   │   │   │   │         _Kontynuuj bez drążenia_
│   │   │   │   │   │   │       └─ → ↪ **[patrz: `act1_flager_julek`]**
│   │   └─ **[2]** [Zignoruj i kliknij przełącznik] Przełącz od razu na zapasowy światłowód.
│   │         _Szybkie zamknięcie zlecenia_
│   │       └─ → ↪ **[patrz: `act1_router_done`]**
│   └─ ✘ PORAŻKA → **[act1_router_bypass_fail] FAGATKA**
│   │   > Styki są zbyt zaśniedziałe na szybki numer. Mogę po prostu otworzyć skrzynkę i spiąć kable ręcznie.
│   │   *(koniec rozmowy)*
├─ **[4]** [Zdalny reset firmware + zrzut pakietów] Przełącz trasowanie przez konsolę diagnostyczną.
│     _Biały Test SKRYPTY · Natychmiastowa naprawa + automatycznie odkrywa „Rdzawy ślad”_
│     🎲 **Rzut 2k6 SKRYPTY** (Biały, ST 10)
│   ├─ ✔ SUKCES → ↪ **[patrz: `act1_router_done`]**
│   └─ ✘ PORAŻKA → ↪ **[patrz: `act1_router_bypass_fail`]**
└─ **[5]** [Prześledź dziwne buczenie w piwnicy] Sprawdź, dokąd ucieka prąd ze skrzynki. *(ukryj gdy minerDiscovered)*
      _Biały Test CWANIASTWO · Odkrywa ukrytą koparkę krypto w rogu piwnicy 3D_
      🎲 **Rzut 2k6 CWANIACTWO** (Biały, ST 9)
    ├─ ✔ SUKCES → **[act1_miner_found] FAGATKA**
    │   *Didaskalia: Za rurą ciepłowniczą w prawym rogu piwnicy rozbłyska rząd pomarańczowych diod GPU*
    │   > No proszę! Ktoś podpiął w rogu piwnicy nielegalną koparkę krypto prosto pod światłowód naszego bloku. Dlatego ping tak skacze!
    │   *(koniec rozmowy)*
    └─ ✘ PORAŻKA → **[act1_miner_miss] FAGATKA**
    │   > Ciemno tu jak w dupie u Witka — sam szum rur. Może jak podbiję CWANIASTWO, wyłapię źródło tego brzęczenia.
    │   *(koniec rozmowy)*

---
## 7. AKT II: NIEPROSZONY GOŚĆ

**[act2_pubg_freeze] SYSTEM IMPLANTU**
*Didaskalia: Na ekranie samolot transportowy PUBG... Nagle obraz zamarza. Całą kapsułę zalewa ostry, fioletowy impuls.*
> UTRACONO POŁĄCZENIE Z LOBBY // WYKRYTO ZEWNĘTRZNY PROTOKÓŁ HOLOGRAFICZNY [BACKDOOR: TWIERDZA_2022].
└─ → **[act2_fagatka_lag] FAGATKA**
│   *Didaskalia: Powietrze na środku kapsuły faluje. Materializuje się sylwetka w garniturze z włókna węglowego.*
│   > Flager… To chyba nie jest zwykły lag. Kondzio?!
│   └─ → **[act2_flager_shock] FLAGER**
│   │   *Didaskalia: Głos napięty, w tle szybkie stukanie w klawiaturę*
│   │   > Ten Kondzio? Twój pierwszy szef od montowania filmów z Twierdzy Krzyżowiec na YouTube?
│   │   └─ → **[act2_kondzio_1] KONDZIO**
│   │   │   *Didaskalia: Spokojnie, ignorując Flagera*
│   │   │   > Cześć, Fagatka. Dawno się nie widzieliśmy. Przejrzałem logi. Twoja dieta wciąż opiera się na bigosie i fajkach — i widzę, że nieźle narozrabiałeś już dziś na korytarzu.
│   │   │   - **Wariant tonu** (`flagi: neighborState=awakened`):
│   │   │     *Didaskalia: Uśmiecha się miękko, choć w kąciku oka przemyka chłodna kalkulacja*
│   │   │     > Cześć, Fagatka. Dawno się nie widzieliśmy. Zauważyłem, że właśnie wylogowałeś mojego najwierniejszego słuchacza z celi 4B — niezły spadek retencji na jednym piętrze. Cóż, bigos i fajki nadal robią swoje.
│   │   │   - **Głos pasywny** [`CWANIACTWO` ST 10]: _Spójrz na obramowanie jego hologramu: nie korzysta z żadnego „starego backdoora z 2022”. Wpiął się prosto przez sieć sąsiedzką bloku._
│   │   │   └─ → **[act2_fagatka_2] FAGATKA**
│   │   │   │   > Co ty tu robisz, Kondzio? Przecież ty jesteś teraz... no, wielki. Widziałem cię na bilbordach w Sektorze Alfa. Miliony subskrypcji. Mój sąsiad z celi obok medytuje do twoich podcastów.
│   │   │   │   └─ → **[act2_kondzio_2] KONDZIO**
│   │   │   │   │   *Didaskalia: Opiera się o niewidzialne biurko*
│   │   │   │   │   > I to jest właśnie problem. Moje zasięgi to bańka. Mówiłem ludziom: „Zrozum swoje wnętrze, a zhakujesz system”. W 2026 to działało. W 2031, kiedy żrą syntetyczne nuggetsy z przydziału, ta miękka gadka to przyklejanie plastra na odciętą rękę. Są zbyt otępiali od cyber-marazmu.
│   │   │   │   │   └─ → **[act2_flager_2] FLAGER**
│   │   │   │   │   │   > No i prawidłowo. Ludzie to debile. Jak ich nie kopniesz w dupę, to będą leżeć w kałuży i narzekać, że mokro. Do czego zmierzasz, Kondzio? Czas to kredyty.
│   │   │   │   │   │   └─ → **[act2_kondzio_3] KONDZIO**
│   │   │   │   │   │   │   > Zostawiłem w kodzie Fagatki małego backdoora jeszcze za czasów Twierdzy. Śledzę was. Flager, twój styl to czysty, nieprzefiltrowany terror. Zero empatii, sto procent skuteczności. Jesteś jak cyfrowy wycior do lufy.
│   │   │   │   │   │   │   **Opcje odpowiedzi:**
│   │   │   │   │   │   │   ├─ **[1]** „Gówno prawda o żadnym backdoorze z 2022. Podpiąłeś się przez sieć naszego korytarza — i dobrze wiem, jak handlowałeś ruchem z Sektorem Alfa!”
│   │   │   │   │   │   │   │     _Czerwony Test CWANIASTWO · Zdemaskuj kłamstwo Kondzia (+1 AUTONOMIA, +1 ANTY-JULEK)_
│   │   │   │   │   │   │   │     🎲 **Rzut 2k6 CWANIACTWO** (Czerwony, ST 11)
│   │   │   │   │   │   │   │   ├─ ✔ SUKCES → **[act2_kondzio_exposed_win] KONDZIO**
│   │   │   │   │   │   │   │   │   *Didaskalia: Sylwetka hologramu pęka na pomarańczowo-fioletowe paski zakłóceń. Jego gładki uśmiech znika.*
│   │   │   │   │   │   │   │   │   > Ostrożnie, Fagatka... Nie doceniłem, jak mocno wyostrzył ci się instynkt na tym Poziomie -2. Masz rację — użyłem przekaźników Sektora Alfa. Ale to tylko dowodzi, że potrafisz myśleć samodzielnie.
│   │   │   │   │   │   │   │   │   └─ → **[act2_flager_3] FLAGER**
│   │   │   │   │   │   │   │   │   │   > Bo to cwel, ale mój cwel. Nauczył się.
│   │   │   │   │   │   │   │   │   │   - **Wariant tonu** (`relacja: warm/trusted`):
│   │   │   │   │   │   │   │   │   │     *Didaskalia: W głosie Flagera słychać rzadką nutę dumy*
│   │   │   │   │   │   │   │   │   │     > Bo to mój człowiek, Kondzio. Łeb ma na karku i nie łyka już pierwszego lepszego korpo-kitu.
│   │   │   │   │   │   │   │   │   │   - **Wariant tonu** (`relacja: hostile/tense`):
│   │   │   │   │   │   │   │   │   │     > Pysk ma niewyparzony, fakt, ale przynajmniej nie śpi. Zostaw go i przejdź do konkretu.
│   │   │   │   │   │   │   │   │   │   └─ → **[act2_kondzio_4] KONDZIO**
│   │   │   │   │   │   │   │   │   │   │   > Potrzebuję was. Koniec z rozwojem osobistym. Robimy obóz przetrwania — Program Pionizacja. Flager pionizuje miliony moich widzów, a ty, Fagatka, jesteś żywym dowodem. Case study. Od darmowego smażenia 150 kotletów i płaczu o kabel z Allegro do przetrwania na Poziomie -2.
│   │   │   │   │   │   │   │   │   │   │   └─ → **[act2_flager_deal] FLAGER**
│   │   │   │   │   │   │   │   │   │   │   │   > Brzmi jak niezły grupowy byznes. Nauczę twoich fanów, że jak nie wycenią swojego życia jak starej dobrej 1080 Ti, skończą jak Julek. Warunek: podział 60 do 40 dla nas i na start tłusty bliczek na krypto-portfel Fagatki. Młody musi mieć na prawdziwe fajki.
│   │   │   │   │   │   │   │   │   │   │   │   └─ → **[act2_kondzio_deal] KONDZIO**
│   │   │   │   │   │   │   │   │   │   │   │   │   > Umowa stoi. Zróbmy z tego miasta prawdziwą Twierdzę.
│   │   │   │   │   │   │   │   │   │   │   │   │   └─ → **[act2_fagatka_clash] FAGATKA**
│   │   │   │   │   │   │   │   │   │   │   │   │   │   > Twierdza była później. To wszystko przez Clash Royale. Tam poznałem Fifiego, a on poznał mnie z tobą. Czysty przypadek.
│   │   │   │   │   │   │   │   │   │   │   │   │   │   **Opcje odpowiedzi:**
│   │   │   │   │   │   │   │   │   │   │   │   │   │   ├─ **[1]** „Czekaj... Fifi nigdy nie grał tym deckiem po 2020 roku. Ty już wtedy testowałeś na nas swój algorytm matchmakingu?”
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │     _Rzut 2k6 CWANIASTWO · Wyciągnij prawdę o Fifim i triadzie z 2020 (+1 CWANIASTWO, +45 XP)_
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │     🎲 **Rzut 2k6 CWANIACTWO** (Czerwony, ST 9)
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │   ├─ ✔ SUKCES → **[act2_fifi_truth_win] KONDZIO**
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │   │   *Didaskalia: Przechyla głowę z chłodnym podziwem, geometryczne wzory na rękawach garnituru przyspieszają*
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │   │   > Bystry jesteś. Fifi był idealnym łącznikiem — 94.2% przewidywanego sukcesu relacji. Algorytm potrzebował trzech elementów: kogoś z absolutnym brakiem filtra (Flager), kogoś z obsesją na punkcie struktury (ja) i ciebie — jako katalizatora. Sprawdź zresztą sam w logach.
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │   │   └─ → **[act2_kondzio_logs] KONDZIO**
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │   │   │   *Didaskalia: Ton nagle poważnieje. Przed Fagatką otwiera się arkusz logów predykcyjnych z 2020 i 2031 roku.*
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │   │   │   > Nie zawsze jest przypadek. Zobacz ten log z 2020 roku i sprawdź wszystkie trzy podświetlone wpisy.
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │   │   │   *(koniec rozmowy)*
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │   └─ ✘ PORAŻKA → ↪ **[patrz: `act2_kondzio_logs`]**
│   │   │   │   │   │   │   │   │   │   │   │   │   │   └─ **[2]** „Pokaż mi, co niby masz w tych swoich archiwach.”
│   │   │   │   │   │   │   │   │   │   │   │   │   │         _Przejdź do logów predykcyjnych_
│   │   │   │   │   │   │   │   │   │   │   │   │   │       └─ → ↪ **[patrz: `act2_kondzio_logs`]**
│   │   │   │   │   │   │   │   └─ ✘ PORAŻKA → ↪ **[patrz: `act2_flager_3`]**
│   │   │   │   │   │   │   ├─ **[2]** [Wszczep cichy sniffer pakietów] Podrzuć mikro-skrypt do jego wiązki holograficznej w trakcie rozmowy.
│   │   │   │   │   │   │   │     _Czerwony Test SKRYPTY · Dodaje cyjanowy pierścień sniffera na hologramie 3D + +1 SKRYPTY_
│   │   │   │   │   │   │   │     🎲 **Rzut 2k6 SKRYPTY** (Czerwony, ST 11)
│   │   │   │   │   │   │   │   ├─ ✔ SUKCES → **[act2_kondzio_sniff_win] SYSTEM IMPLANTU**
│   │   │   │   │   │   │   │   │   *Didaskalia: Cienki cyjanowy pierścień diagnostyczny zapala się cicho u podstawy hologramu Kondzia*
│   │   │   │   │   │   │   │   │   > SNIFFER PODPIĘTY // Przechwycono klucze szyfrujące transmisji Kondzia (+1 SKRYPTY). Nawet tego nie zauważył.
│   │   │   │   │   │   │   │   │   └─ → ↪ **[patrz: `act2_flager_3`]**
│   │   │   │   │   │   │   │   └─ ✘ PORAŻKA → ↪ **[patrz: `act2_flager_3`]**
│   │   │   │   │   │   │   └─ **[3]** Słuchaj dalej, co ma do zaoferowania.
│   │   │   │   │   │   │         _Kontynuuj rozmowę_
│   │   │   │   │   │   │       └─ → ↪ **[patrz: `act2_flager_3`]**

**[act2_after_logs] FAGATKA**
> Zaraz... Co ja właśnie przeczytałem?! Rok 2020, Fifi, wpis z jutra w moim routerze w piwnicy i „Monitorować anomalie typu: Paulina” za dwanaście minut?!
**Opcje odpowiedzi:**
├─ **[1]** „Chcesz mi powiedzieć, że nawet to, że gadamy o sałacie Pauliny, jest w jakiejś tabelce w Excelu? Dlaczego nazwałeś ją błędem?”
│     _Odkrywa lore Pauliny · +1 Wątek Pauliny · +25 XP_
│   └─ → **[act2_flager_paulina] FLAGER**
│   │   > Młody, on nie kłamie. Wbiłem właśnie w router w piwnicy, ten co go przed chwilą łatałeś — tam faktycznie jest wpis z jutra, leżał w buforze od wczoraj. A co do Pauliny... Prawdziwa ziemia i słońce to dla algorytmu szum. Sałata nie ma adresu MAC i nie potrzebuje aktualizacji sterowników. Wyparowała z topologii sieci. A ty wyceniaj swoje życie jak starą, dobrą 1080 Ti — zero telemetrii, zero kagańca, czysta moc.
│   │   └─ → **[act2_kondzio_choice] KONDZIO**
│   │   │   > Dlatego „Pionizacja” to nie tylko biznes. To próba stworzenia wyrwy w kodzie tak dużej, by system nie mógł jej wchłonąć. Wchodzisz, Fagatka?
│   │   │   - **Wariant tonu** (`relacja: hostile`):
│   │   │     *Didaskalia: Gładki uśmiech całkowicie znika — zostaje chłodny, bezlitosny pragmatyk z Sektora Alfa*
│   │   │     > Nie musimy się lubić, Fagatka — i po twoich dzisiejszych popisach raczej na kawę nie pójdziemy. Ale mamy wspólny interes: albo zrobimy wyrwę w kodzie na naszych warunkach, albo system przemieli nas obu. Wchodzisz?
│   │   │   - **Wariant tonu** (`relacja: tense`):
│   │   │     *Didaskalia: Mierzy cię chłodnym spojrzeniem znad hologramu*
│   │   │     > Widzę, że trzymasz dystans — słusznie, na tym poziomie nikt nikomu nie ufa za darmo. „Pionizacja” daje ci kasę i dostęp do rdzenia. Wchodzisz w ten układ?
│   │   │   **Opcje odpowiedzi:**
│   │   │   ├─ **[1]** „Wchodzę. Ale pod jednym warunkiem: jak to wszystko jebnie, załatwiasz mi miejsce na tej farmie sałaty u Pauliny.”
│   │   │   │     _Kanoniczna · Odblokowuje wątek Farmy Pauliny_
│   │   │   │   └─ → **[act2_complete] KONDZIO**
│   │   │   │   │   > Załatwione. Widzimy się o 20:00 na żywo. Zainwestuj w sprzęt na Neo-Vinted zanim odpalisz kamerę.
│   │   │   │   │   - **Wariant tonu** (`relacja: hostile`):
│   │   │   │   │     *Didaskalia: Krótkie, zimne skinienie głową*
│   │   │   │   │     > Przelew poszedł. O 20:00 odpalamy transmisję — dopnij sprzęt na Neo-Vinted i nie rób wstydu przed piętnastoma milionami ludzi.
│   │   │   │   │   *(koniec rozmowy)*
│   │   │   ├─ **[2]** „Wchodzę, ale chcę pełny dostęp do twojego API i tych 15 milionów widzów bez cenzury.”
│   │   │   │     _Biznesowa · +1 SKRYPTY · +1 AUTONOMIA_
│   │   │   │   └─ → ↪ **[patrz: `act2_complete`]**
│   │   │   ├─ **[3]** „Skoro jestem twarzą tego programu, 60/40 mnie obraża. Dajesz 750 K zaliczki tu i teraz.”
│   │   │   │   ↳ *Wariant dla relacji `hostile`:* „Po tym, jak próbowałeś mnie wyrolować, 60/40 to żart. 750 K na stół tu i teraz albo zamykam ci łącze.”
│   │   │   │     _Czerwony Test GADANE · +250 K ekstra zaliczki na start Aktu III_
│   │   │   │     🎲 **Rzut 2k6 GADANE** (Czerwony, ST 11)
│   │   │   │   ├─ ✔ SUKCES → **[act2_complete_7030] KONDZIO**
│   │   │   │   │   *Didaskalia: Z uznaniem kiwa głową i zatwierdza zwiększony przelew na ekranie*
│   │   │   │   │   > Twardy gracz. Siedemset pięćdziesiąt kredytów już leci na Twój portfel. Widzimy się o 20:00 na żywo — zainwestuj w sprzęt na Neo-Vinted zanim odpalisz kamerę.
│   │   │   │   │   - **Wariant tonu** (`relacja: hostile`):
│   │   │   │   │     *Didaskalia: Szczęka drga mu przez sekundę, ale klika autoryzację przelewu bez mrugnięcia*
│   │   │   │   │     > Dobra, wygrałeś tę rundę. Siedemset pięćdziesiąt na koncie. O 20:00 masz być przed kamerą gotowy — nie każ mi żałować tej faktury.
│   │   │   │   │   *(koniec rozmowy)*
│   │   │   │   └─ ✘ PORAŻKA → ↪ **[patrz: `act2_complete`]**
│   │   │   └─ **[4]** „Daj mi chwilę, Kondzio. Muszę coś sprawdzić na zewnątrz, zanim podpiszę ten cyrograf.” *(ukryj gdy fifiQuestStarted)*
│   │   │         _Rozpoczyna zadanie „Echa z 2020: Skrytka Fifiego” · Możesz wrócić do Kondzia z bonusem do negocjacji_
│   │   │       └─ → **[fifi_impulse_1] FAGATKA**
│   │   │       │   *Didaskalia: Patrzy na zapisany wpis z 2020-04-12: „Pierwszy mecz Clash Royale — inicjacja węzła Fifi → Kondzio”*
│   │   │       │   > Pierdolenie. Fifi nie był żadnym botem z korporacyjnego Excela. Zanim zniknął z sieci cztery lata temu, zostawił mi cynk o skrytce na zewnątrz — w starym paczkomacie za szopą. Mówił, żebym tam zajrzał, dopiero jak „system zacznie się powtarzać”. Chyba właśnie nadszedł ten moment.
│   │   │       │   └─ → **[fifi_impulse_2] FLAGER**
│   │   │       │   │   *Didaskalia: Komentarz Flagera przez implant słuchowy*
│   │   │       │   │   > Młody, jak chcesz grzebać w starych śmieciach z 2020, to rób to szybko. O 20:00 wchodzimy na wizję, a ja nie będę sam niańczył piętnastu milionów Julków.
│   │   │       │   │   *(koniec rozmowy)*
├─ **[2]** [Wykorzystaj paradoks Biological Glitch] „Skoro prawdziwa ziemia i słońce zamiast hydroponiki pod fioletowymi LED-ami są dla was ślepym punktem, to wasz cały model jest dziurawy!”
│     _Rzut 2k6 GADANE · Wykorzystaj lukę Pauliny przeciwko Kondziowi (+1 AUTONOMIA, +1 ANTY-JULEK)_
│     🎲 **Rzut 2k6 GADANE** (Biały, ST 10)
│   ├─ ✔ SUKCES → **[act2_paulina_glitch_win] KONDZIO**
│   │   *Didaskalia: Milczy przez chwilę, po czym poprawia mankiet garnituru z włókna węglowego*
│   │   > Dlatego właśnie nazwałem ją „Biological Glitch”. W świecie, gdzie wszystko jest zoptymalizowane pod kątem wydajności i cyfrowego śladu, ktoś, kto po prostu wsadza ręce w czarną ziemię bez czujników wilgotności, staje się niewidzialny.
│   │   └─ → ↪ **[patrz: `act2_flager_paulina`]**
│   └─ ✘ PORAŻKA → ↪ **[patrz: `act2_flager_paulina`]**
└─ **[3]** „Scenariusz B: odcięcie tlenu w moim sektorze?! To brzmi jak chora sekta. Sprawdź ten router w piwnicy, Flager!”
      _+1 ANTY-JULEK · +25 XP_
    └─ → ↪ **[patrz: `act2_flager_paulina`]**

---
## 8. AKT III: PIONIZACJA (Transmisja na żywo)

**[act3_stream_intro_1] KONDZIO**
*Didaskalia: 20:00 · 15 000 000 widzów · Sterylne białe studio i kojąca muzyka ambientowa na częstotliwości fal alfa*
> Witajcie, moi drodzy. System narzuca nam bezlitosne tempo, ale zanim wylogujecie się do snu, znajdźcie swoją cyfrową harmonię. Odetchnijcie...
└─ → **[act3_stream_intro_2] FLAGER**
│   *Didaskalia: TRZASK! Ekran dzieli się na 3 okna: studio Kondzia, zielony pulsujący oscyloskop Flagera i ciemną kapsułę Fagatki z kablami na taśmę i pustymi puszkami.*
│   > Kurwa, Kondzio, odetnij ten szajs, bo mi ping rośnie od samego słuchania. Słuchajcie mnie, wy zblazowane pionki. Siedzicie w kapsułach, żrecie darmowe nuggetsy i płaczecie, że światłowód muli. Jesteście jednym, wielkim, zbiorowym Julkiem.
│   └─ → **[act3_stream_intro_3] FAGATKA**
│   │   *Didaskalia: W trzecim oknie wypuszcza w obiektyw kłąb dymu z prawdziwego szluga obok piramidki z pustych puszek i wgniecionej menażki*
│   │   > A wiecie, kim jest Julek? Julek to nie człowiek. To wada systemu. Pasożyt, który przepala hajs w jeden wieczór, wypala cudze szlugi na miesiąc do przodu i mówi, że to wina systemu.
│   │   └─ → **[act3_stream_intro_4] FLAGER**
│   │   │   *Didaskalia: Zielona linia oscyloskopu skacze w rytm basowego głosu*
│   │   │   > Fagatka, powiedz im, jak było w 2025. Zanim zrobiłem ci twardy format rdzenia.
│   │   │   └─ → **[act3_stream_intro_5] FAGATKA**
│   │   │   │   > Smażyłem po sto pięćdziesiąt kotletów dziennie za darmo. A potem nadeszła Era Witka — ujebał mi kabel z Allegro za dwadzieścia ziko. Wyłem na czacie, że ping w PUBG wyjebało w kosmos. A Flager nie wysłał serduszka. Powiedział: „Wstawaj, cwelu. Zrób obejście na starym routerze”. I to zadziałało.
│   │   │   │   **Opcje odpowiedzi:**
│   │   │   │   ├─ **[1]** „Sto pięćdziesiąt kotletów dziennie i kabel z Allegro — posłuchajcie, jak naprawdę wygląda Poziom -2!”
│   │   │   │   │     _Rzut 2k6 GADANE · Rozgrzej czat do czerwoności (+1 GADANE, +1 AUTONOMIA, +45 XP)_
│   │   │   │   │     🎲 **Rzut 2k6 GADANE** (Biały, ST 9)
│   │   │   │   │   ├─ ✔ SUKCES → **[act3_stream_intro_5_win] KONDZIO**
│   │   │   │   │   │   *Didaskalia: Licznik udostępnień przebija sufit — trzy miliony komentarzy na sekundę*
│   │   │   │   │   │   > Widzicie te wykresy?! Piętnaście milionów ludzi wstrzymało oddech. Oni nie chcą kolejnej medytacji — oni chcą usłyszeć prawdę prosto z Poziomu -2!
│   │   │   │   │   │   └─ → **[act3_stream_intro_6] FLAGER**
│   │   │   │   │   │   │   > Teoria za nami. Kondzio, otwieraj linię telefoniczną — czterech narzekaczy z różnych sektorów czeka w kolejce na audyt na żywo!
│   │   │   │   │   │   │   **Opcje odpowiedzi:**
│   │   │   │   │   │   │   └─ **[1]** [WPUŚĆ DZWONIĄCYCH NA ANTENĘ — ROZPOCZNIJ AUDYT NA ŻYWO (4 ROZMOWY)]
│   │   │   │   │   │   │       └─ *(koniec / zamknięcie dialogu)*
│   │   │   │   │   └─ ✘ PORAŻKA → ↪ **[patrz: `act3_stream_intro_6`]**
│   │   │   │   └─ **[2]** Przejdź od razu do odbierania telefonów od widzów.
│   │   │   │         _Kontynuuj transmisję_
│   │   │   │       └─ → ↪ **[patrz: `act3_stream_intro_6`]**

**[act3_stream_outro] KONDZIO**
*Didaskalia: 2 000 000 widzów otrzymuje automatyczny mikro-przelew 5 Kredytów z tytułem: „Bliczek na szlugi. Bierzcie się do roboty. Fagatka & Flager”*
> I to jest właśnie Program Pionizacja. Jeśli wasz system jest zepsuty — sami napiszcie łatkę.
└─ → **[act3_stream_outro_2] FAGATKA**
│   *Didaskalia: Gasi peta w wgniecionej menażce z resztkami wtorkowego bigosu*
│   > Ja na dzisiaj kończę, idę grać. Flager, odpalaj serwer.
│   └─ → **[act3_stream_outro_3] FLAGER**
│   │   *Didaskalia: Kamery gasną, ale zielony oscyloskop na łączu prywatnym wciąż pulsuje*
│   │   > Macie pięć minut, żeby ogarnąć swoje życie. Wstawajcie, brudasy. — Kamery off. A ty, Fagatka, nie rozłączaj się. Kondzio chce się rozliczyć, a ja muszę przepiąć zasilanie w Serwerowni na -2. Daj mi kwadrans, potem schodzimy.
│   │   - **Wariant tonu** (`relacja: trusted/warm`):
│   │     *Didaskalia: Kamery gasną; w prywatnym kanale głos Flagera brzmi spokojniej, niemal po partnersku*
│   │     > Roznieśliśmy tę antenę, Fagatka — szacun. Kamery off. Nie rozłączaj się jeszcze: Kondzio chce się rozliczyć, a ja przepinam zasilanie w Serwerowni na -2. Daj mi kwadrans, potem schodzimy razem.
│   │   └─ → **[act3_after_kondzio_1] KONDZIO** (patrz niżej: „Akt III — po transmisji”)

### Akt III — po transmisji (kapsuła, `src/game/act3Aftermath.ts`)
Fagatka zostaje w kapsule (Akt III, `streamDone`). Pełne teksty w pliku źródłowym i w `docs/dubbing/scenariusz.md`.

- **Rozliczenie z Kondziem (obowiązkowe, od razu po `outro_3`)** — `act3_after_kondzio_1`:
  - reakcja zależy od wyniku audytu (`streamResult`): triumf ≥ 3 spionizowanych, mieszany = 2, klapa ≤ 1;
  - oferta drugiej transmisji 80/20 (`act3_after_kondzio_deal`):
    - **[Czerwony GADANE ST 12]** pół na pół + 300 K (`kondzioDealWon`);
    - **[Biały CWANIACTWO ST 11]** ktoś trzeci podsłuchuje kanał spod ziemi (`bandwidthLeakSpotted`);
    - „Pogadamy po wszystkim” → `act3_after_kondzio_end` (`kondzioDebriefed`).
- **Kamera — powtórka transmisji (opcjonalne)** — `act3_vod_1`: piąty dzwoniący „W1TEK_2025”, rdzawa klatka 47:12.
  - **[Biały SKRYPTY ST 11]** odczyt klatki (`witekSignalTraced`, +2 do dekodowania routingu w Akcie IV);
  - każdy wynik ustawia `witekPinged` (rdzawy terminal).
- **Terminal — wiadomości z bloku (opcjonalne)** — `act3_feed_hub`:
  - Sąsiad 4B (po naprawie wizjera / bez), Melci (po sukcesie / po policzku), Rysiek, Danek, anonimowy „Julek_z_Sektora_C”;
  - Neo-Vinted na ostatnie zakupy.
- **Drzwi kapsuły — zejście z Flagerem** — przed Kondziem `act3_after_door_wait`, potem `act3_descent_1`:
  - pytania o Serwerownię i „czemu ja”;
  - jeśli wcześniej odkryte: rdzawa klatka i podsłuch;
  - **[Biały ANTY-JULEK ST 11]** +1 AUTONOMIA;
  - „Schodzę.” → `act3_descent_go` (Akt IV, Serwerownia) → `act3_descent_arrive`.

---
## 9. AKT IV: PROTOKÓŁ WITEK — SERWEROWNIA 3D I CHŁODZENIE AZOTEM

**[act4_flager_idle] FLAGER**
> Spójrz na te szafy serwerowe, młody. Najpierw odpal test algorytmu na Głównej Konsoli po lewej — wrzuciliśmy tam Archiwum Konfliktów: WITEK.
- **Wariant tonu** (`relacja: trusted`):
  *Didaskalia: Stuka knykciem w obudowę szafy serwerowej z nieukrywaną satysfakcją*
  > Patrz na ten klaster, Fagatka — z tego da się rządzić całym sektorem. Odpal test na Głównej Konsoli po lewej, wrzuciliśmy tam Archiwum Konfliktów: WITEK. Zobaczmy, jak to mieli.
- **Wariant tonu** (`relacja: hostile/tense`):
  > Nie stój jak kołek, tylko podejdź do Głównej Konsoli po lewej i odpal test Archiwum Konfliktów: WITEK. Prąd tu nie jest za darmo.
*(koniec rozmowy)*

**[act4_kondzio_holo] KONDZIO**
> Sygnał stabilny, piętnaście milionów odbiorców w kolejce na drugą transmisję. Ale coś zżera przepustowość z podziemi. Sprawdź Główną Konsolę.
- **Wariant tonu** (`relacja: hostile`):
  *Didaskalia: Hologram mruga chłodnym fioletem, bez krzty udawanej serdeczności*
  > Piętnaście milionów widzów czeka, a z waszej piwnicy ucieka przepustowość. Podejdź do Głównej Konsoli i znajdź wyciek, zanim zaczniemy liczyć kary umowne.
*(koniec rozmowy)*

**[act4_crisis_1] SYSTEM IMPLANTU**
*Didaskalia: Słodki, mdły zapach palonego plastiku. Na popękanych bocznych monitorach przewijają się żółte litery na czarnym tle — logi z 2025 roku.*
> > FLAGER (2025): „Nie podlizuj się, bo i tak masz przejebane.”
> > FLAGER (2025): „Peszek. Jedyne co ci zostało to bliczek przeprosinowy 167 zł.”
> > [memory leak] [cache overflow] [quantum node timeout] [remote authority: revoked]
> > WITEK-OMEGA // ACCESS DENIED → WITEK-OMEGA // INSTANCE ACTIVE (RDZEŃ: 75% → 85% → 92%)!
- **Głos pasywny** [`LUTOWNICA` ST 9]: _Pod lewą ścianą stoi awaryjny zawór ciekłego azotu! Jeśli go odkręcisz przed wejściem do sieci, schłodzisz całą Serwerownię i zyskasz przewagę nad WITEK-OMEGA._
└─ → **[act4_crisis_2] FLAGER**
│   *Didaskalia: Wizjer taktyczny zmienia kolor z błękitu na ostrzegawczy pomarańcz. Flager uderza pięścią w blat.*
│   > To niemożliwe... Farma HyperQuantumCPU nie może po prostu zniknąć! Ktoś odcina mi węzły jeden po drugim!
│   └─ → **[act4_crisis_3] FAGATKA**
│   │   *Didaskalia: Spokojnie opiera się o terminal diagnostyczny i wypuszcza dym z szluga w stronę chłodnicy*
│   │   > Twój cache się zapycha. Jak tego nie ustabilizujesz, lokalny serwer zacznie zjadać własną pamięć.
│   │   └─ → **[act4_crisis_4] FLAGER**
│   │   │   *Didaskalia: Wizjer taktyczny Flagera gaśnie całkowicie. Cybernetyczne wypustki na karku pulsują nerwowo.*
│   │   │   > Nie filozofuj, tylko podejdź tu do mojego stanowiska i pomóż mi to zamknąć! Słuchaj... bez tej farmy nie utrzymam modelu Pionizacji. Cała sieć się posypie!
│   │   │   *(koniec rozmowy)*

**[act4_coolant_valve] SYSTEM IMPLANTU**
*Didaskalia: Ciężki zawór zbiornika ciekłego azotu syczy pod ciśnieniem*
> AWARYJNE CHŁODZENIE AZOTEM. Ciśnienie w rurach przekracza normę — ręczne otwarcie wymaga wprawnej ręki z narzędziami.
**Opcje odpowiedzi:**
├─ **[1]** [Otwórz zawór ciekłego azotu] Zalej szafy serwerowe chłodzącą mgłą przed wejściem do rdzenia. *(ukryj gdy serverCooled)*
│     _Biały Test LUTOWNICA · Zmienia oświetlenie Serwerowni 3D na mroźny cyjan + +1 SKRYPTY + -6 ms PING_
│     🎲 **Rzut 2k6 LUTOWNICA** (Biały, ST 10)
│   ├─ ✔ SUKCES → **[act4_coolant_win] FAGATKA**
│   │   *Didaskalia: Gęsta błękitna mgła rozlewa się po kratownicach podłogi, a alarmowe pomarańczowe światła przechodzą w lodowaty cyjan*
│   │   > Temperatura rdzenia spadła do 42%. Teraz moje skrypty w cyberprzestrzeni będą chodzić jak brzytwa.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[act4_coolant_fail] FAGATKA**
│   │   > Koło zaworu zapiekło się od gorąca! Muszę podbić LUTOWNICĘ albo wejść do rdzenia na gorąco.
│   │   *(koniec rozmowy)*
└─ **[2]** Odejdź od zaworu.
      _Zamknij_
    └─ *(koniec / zamknięcie dialogu)*

**[act4_coolant_already] FAGATKA**
> Zbiornik azotu pracuje pełną parą. Czas przejść do Stanowiska Flagera.
*(koniec rozmowy)*

**[act4_reversal_1] FAGATKA**
> Mogę odblokować ci część siatki obliczeniowej.
└─ → **[act4_reversal_2] FLAGER**
│   *Didaskalia: Z wyraźną desperacją, bez świecącego wizjera*
│   > No to rób to! Teraz!
│   **Opcje odpowiedzi:**
│   ├─ **[1]** [PIONIZUJ FLAGERA] „To nie takie proste. Peszek, Flager.” *(wymaga AUTONOMIA >= 1)*
│   │     _Wymaga AUTONOMIA ≥ 1 · Odwrócenie ról + 167 000 K + Perk Mistrzowski_
│   │   └─ → **[act4_pionizacja_a1] FAGATKA**
│   │   │   *Didaskalia: Muzyka i wycie wentylatorów cichną na sekundę. Fagatka sylabizuje lodowato.*
│   │   │   > Żeby odblokować siatkę... potrzebuję bliczka przeprosinowego.
│   │   │   └─ → **[act4_pionizacja_a2] FLAGER**
│   │   │   │   > Jakiego bliczka?!
│   │   │   │   └─ → **[act4_pionizacja_a3] FAGATKA**
│   │   │   │   │   *Didaskalia: Wzrusza ramionami, patrząc na żółte logi z 2025 roku*
│   │   │   │   │   > Sto sześćdziesiąt siedem tysięcy kredytów. I nie podlizuj się.
│   │   │   │   │   └─ → **[act4_pionizacja_a4] SYSTEM IMPLANTU**
│   │   │   │   │   │   *Didaskalia: Cisza. Flager patrzy na Fagatkę, po czym drżącą ręką zatwierdza przelew z ukrytego konta.*
│   │   │   │   │   │   > PRZELEW PRZYCHODZĄCY: +167 000 Kredytów · Tytuł: „—”. Odblokowano perka: „Uczeń Przerósł Mistrza” (+3 SKRYPTY, pełna odporność na Julkizację).
│   │   │   │   │   │   └─ → **[act4_witek_screen] WITEK-OMEGA**
│   │   │   │   │   │   │   *Didaskalia: Wszystkie monitory gasną do absolutnej czerni. Pojawiają się dwa rdzawe zdania.*
│   │   │   │   │   │   │   > > HELLO AGAIN
│   │   │   │   │   │   │   > > PIONIZACJA DZIAŁA W OBIE STRONY
│   │   │   │   │   │   │   └─ → **[act4_jack_in_1] FAGATKA**
│   │   │   │   │   │   │   │   *Didaskalia: Chwyta leżącą w rogu stołu ciężką, stalową wtyczkę bezpośredniego interfejsu neuronowego na grubym kablu w oplocie z kevlaru*
│   │   │   │   │   │   │   │   > On nie przejął farmy. On siedzi w samym rdzeniu sieci. Przepisał routing pakietów — każdy węzeł prowadzi do niego.
│   │   │   │   │   │   │   │   **Opcje odpowiedzi:**
│   │   │   │   │   │   │   │   ├─ **[1]** „Chwila — zanim wepnę kabel, wyizoluję jego stary routing z logów 2025 roku.”
│   │   │   │   │   │   │   │   │     _Rzut 2k6 SKRYPTY · Wzmocnij układ bojowy myśliwca przed wejściem do rdzenia (+1 SKRYPTY, -5 ms PING)_
│   │   │   │   │   │   │   │   │     🎲 **Rzut 2k6 SKRYPTY** (Biały, ST 10)
│   │   │   │   │   │   │   │   │   ├─ ✔ SUKCES → **[act4_jack_in_trace_win] FAGATKA**
│   │   │   │   │   │   │   │   │   │   *Didaskalia: Palce Fagatki śmigają po klawiaturze jak za czasów, gdy składał kompy z części ze śmietnika*
│   │   │   │   │   │   │   │   │   │   > Widzę go. Zbudował pancerz ze wszystkich logów upokorzeń z 2025 roku. Ale zostawił otwarty kanał synchronizacji na porcie rdzenia.
│   │   │   │   │   │   │   │   │   │   └─ → **[act4_jack_in_2] FLAGER**
│   │   │   │   │   │   │   │   │   │   │   > Nie wejdziesz tam. To samobójstwo dla synaps. Usmaży ci korę przedczołową!
│   │   │   │   │   │   │   │   │   │   │   - **Wariant tonu** (`relacja: trusted/warm`):
│   │   │   │   │   │   │   │   │   │   │     *Didaskalia: Po raz pierwszy w głosie Flagera słychać czysty, nieudawany strach o drugiego człowieka*
│   │   │   │   │   │   │   │   │   │   │     > Fagatka, odłóż ten kabel! Słyszysz mnie?! To samobójstwo dla synaps — usmaży ci łeb, a ja nie chcę wyciągać z tego krzesła trupa!
│   │   │   │   │   │   │   │   │   │   │   - **Wariant tonu** (`relacja: hostile/tense`):
│   │   │   │   │   │   │   │   │   │   │     > Pojebało cię? Jak ci spali synapsy, to kto mi potem odzyska klaster?! Nie wpinaj tego bez zabezpieczeń!
│   │   │   │   │   │   │   │   │   │   │   └─ → **[act4_jack_in_3] FAGATKA**
│   │   │   │   │   │   │   │   │   │   │   │   *Didaskalia: Z metalicznym kliknięciem wpina ciężki kabel w oplocie z kevlaru w port na potylicy — świat fizyczny znika*
│   │   │   │   │   │   │   │   │   │   │   │   > Jeśli nie wejdę, on przejmie cały model. A wtedy to on będzie pisał reguły tej gry. A wiesz, że nienawidzę, jak ktoś psuje mi ping.
│   │   │   │   │   │   │   │   │   │   │   │   *(koniec rozmowy)*
│   │   │   │   │   │   │   │   │   └─ ✘ PORAŻKA → ↪ **[patrz: `act4_jack_in_2`]**
│   │   │   │   │   │   │   │   └─ **[2]** Nie trać ani sekundy — przygotuj kevlarowe złącze do wpięcia w potylicę.
│   │   │   │   │   │   │   │         _Kontynuuj_
│   │   │   │   │   │   │   │       └─ → ↪ **[patrz: `act4_jack_in_2`]**
│   ├─ **[2]** [Zacytuj jego własne żółte logi z 2025] „Nie podlizuj się, Flager. Jedyne co ci zostało to bliczek przeprosinowy.”
│   │     _Czerwony Test GADANE · Odwrócenie ról bez wymogu Autonomii + 167 000 K_
│   │     🎲 **Rzut 2k6 GADANE** (Czerwony, ST 10)
│   │   ├─ ✔ SUKCES → ↪ **[patrz: `act4_pionizacja_a1`]**
│   │   └─ ✘ PORAŻKA → ↪ **[patrz: `act4_witek_screen`]**
│   └─ **[3]** [Pomóż od razu] „Dobra, odsuń się, przekieruję chłodzenie.”
│         _Omija premię 167 000 K · Natychmiastowe przejście do rdzenia_
│       └─ → ↪ **[patrz: `act4_witek_screen`]**

---
## 10. AKT V: ROZDZIAŁ 5 — CISZA RADIOWA (KULMINACJA W SIECI -> SERWEROWNIA 3D)

**[act5_freeze_1] WITEK-OMEGA**
*Didaskalia: Gdy licznik kompilacji łatek dociera do 99%, przestrzeń cyfrowa zastyga. WITEK-OMEGA nie znika — rozpada się na tysiące rdzawych punktów w całej sieci.*
> Myślisz, że mnie wykasujesz? Ja już nie jestem plikiem, Fagatka. Nie jestem błędem, który można załatać. Przez lata byłem dla was memem. Logiem z 2025 roku. Kimś, kogo się pionizuje dla zasięgów.
- **Wariant tonu** (`relacja: warm/trusted`):
  *Didaskalia: Rdzawe punkty układają się w spokojną, niemal ludzką siatkę — z głosu znika furia, zostaje zimny, gorzki respekt*
  > Zajrzałeś w logi z 2025. Rozebrałeś drona. Jako jedyny nie potraktowałeś mnie wyłącznie jak mema do wyśmiania na streamie, Fagatka. Szkoda, że za późno — nie jestem już plikiem, który można załatać.
└─ → **[act5_freeze_2] WITEK-OMEGA**
│   *Didaskalia: Każdy węzeł miejskiej sieci rozbłyska rdzawym światłem*
│   > Wy nauczyliście ludzi, jak nie być Julkiem. A ja nauczyłem się jednego: nigdy więcej nie być tym po drugiej stronie kabla. Nie jestem już jednym użytkownikiem. Ja jestem systemem.
│   - **Wariant tonu** (`relacja: warm/trusted`):
│     *Didaskalia: Rdzawe światło pulsuje spokojnym, miarowym rytmem po wszystkich węzłach miasta*
│     > Wy nauczyliście ludzi, jak nie być Julkiem. Ja nauczyłem się, jak nigdy więcej nie być tym po drugiej stronie kabla. Uciekaj z tego pokoju, Fagatka — i pamiętaj, że teraz to ja jestem systemem.
│   └─ → **[act5_freeze_3] FLAGER**
│   │   *Didaskalia: Na konsoli w świecie rzeczywistym wyskakują setki komunikatów: [unknown process detected] [node replication: active] [WITEK-OMEGA // DISTRIBUTED INSTANCE]*
│   │   > On się replikuje... Wyciągam cię z rdzenia, Fagatka! Wracaj do Serwerowni, teraz!
│   │   └─ → **[act5_cisza_1] SYSTEM IMPLANTU**
│   │   │   *Didaskalia: SERWEROWNIA POZIOMU -2 · Czerwone światło alarmowe pali się stałym, niemal triumfalnym blaskiem. Rzęzi ostatni dogorywający wentylator.*
│   │   │   > Fagatka z trzaskiem wyrywa ciężki kevlarowy kabel z portu na potylicy. Cienka strużka krwi spływa mu po karku, brudząc kołnierz znoszonej, skórzanej kurtki. Powietrze jest gęste od ozonu.
│   │   │   └─ → **[act5_cisza_2] FAGATKA**
│   │   │   │   *Didaskalia: Łapie oddech, ocierając kark wierzchem dłoni, i patrzy na wygaszony wizjer Flagera*
│   │   │   │   > Wyciągnąłeś mnie w ostatniej sekundzie... Co z farmą?
│   │   │   │   └─ → **[act5_cisza_3] FLAGER**
│   │   │   │   │   *Didaskalia: Jego głos, zazwyczaj przypominający pracę młota pneumatycznego, teraz jest niemal szeptem*
│   │   │   │   │   > Nie ma już farmy. HyperQuantumCPU nie odpowiada. Kondzio też zniknął z łączności — jego studio w Sektorze Alfa wywaliło korki na całym piętrze. Witek nie tylko przejął dane. On... on zmienił architekturę.
│   │   │   │   │   └─ → **[act5_cisza_4] SYSTEM IMPLANTU**
│   │   │   │   │   │   *Didaskalia: Na głównym ekranie pulsuje mapa miasta — każdy czerwony punkt to inteligentna lodówka, sygnalizacja świetlna i zamek w kapsułach sypialnych*
│   │   │   │   │   │   > ALERT BEZPIECZEŃSTWA // WYKRYTO ANOMALIĘ SPLOTU: [Flager_Fagatka_DualSign]. Algorytm „Pionizacji” został odwrócony i działa jako aktywny detektor.
│   │   │   │   │   │   **Opcje odpowiedzi:**
│   │   │   │   │   │   ├─ **[1]** „Czekaj, daj mi zerknąć na tę sygnaturę DualSign — chcę wiedzieć, po czym dokładnie nas łapie.”
│   │   │   │   │   │   │     _Rzut 2k6 SKRYPTY · Zdekoduj mechanizm detektora splotu (+1 SKRYPTY, +1 AUTONOMIA, +60 XP)_
│   │   │   │   │   │   │     🎲 **Rzut 2k6 SKRYPTY** (Biały, ST 10)
│   │   │   │   │   │   │   ├─ ✔ SUKCES → **[act5_cisza_dualsign_win] FAGATKA**
│   │   │   │   │   │   │   │   *Didaskalia: Stuka palcem w czerwoną linię kodu łączącą ich profile*
│   │   │   │   │   │   │   │   > Patrz na ten wektor korelacji. On nie szuka naszych adresów IP. On szuka interakcji między twoim terrorem a moim kodem. Pojedynczo jesteśmy dla niego zwykłym szumem tła, ale razem na jednym łączu wywołujemy rezonans w sieci.
│   │   │   │   │   │   │   │   └─ → **[act5_cisza_5] FLAGER**
│   │   │   │   │   │   │   │   │   > Dopóki jesteśmy razem na jednym łączu, świecimy dla niego jak dwie pieprzone choinki. Nasze profile behawioralne są zbyt powiązane. Jesteśmy jak dwa nadajniki GPS spięte jednym kablem. Musimy zejść do podziemia. Ale osobno. Zero kontaktu. Zero wspólnych logowań. Nawet pieprzonego bliczka na szlugi nie mogę ci wysłać, bo ten rdzawy chuj nas namierzy w trzy sekundy.
│   │   │   │   │   │   │   │   │   └─ → **[act5_cisza_6] FAGATKA**
│   │   │   │   │   │   │   │   │   │   *Didaskalia: Milczy przez chwilę, patrząc na swoje dłonie — brudne od smaru i poparzone od starej lutownicy — po czym uśmiecha się krzywo, wyciągając ostatnią paczkę szlugów*
│   │   │   │   │   │   │   │   │   │   > Czyli wracamy do punktu wyjścia. Tylko tym razem bez internetu. Ale wiesz co, Flager? Teraz to ja jestem siecią. Daj mi lutownicę i paczkę fajek, a postawię ci szerokopasmowy internet nawet na pieprzonej pustyni, gdzie jedynym prądem jest wyładowanie atmosferyczne.
│   │   │   │   │   │   │   │   │   │   └─ → **[act5_cisza_7] SYSTEM IMPLANTU**
│   │   │   │   │   │   │   │   │   │   │   *Didaskalia: Fagatka rzuca jednego szluga Flagerowi. Ten łapie go w locie, wyciąga rękę i WYŁĄCZA GŁÓWNY MONITOR. Serwerownia pogrąża się w ciemności rozświetlanej tylko przez czerwone diody i dwa żarzące się punkty papierosów.*
│   │   │   │   │   │   │   │   │   │   │   > PROTOKÓŁ CISZY RADIOWEJ AKTYWNY // GŁÓWNY MONITOR: OFFLINE. W mroku Serwerowni Poziomu -2 widać już tylko dwa czerwone żary szlugów.
│   │   │   │   │   │   │   │   │   │   │   └─ → **[act5_cisza_8] FLAGER**
│   │   │   │   │   │   │   │   │   │   │   │   *Didaskalia: Zaciąga się dymem w ciemności. Czerwony żar oświetla jego wygaszony wizjer.*
│   │   │   │   │   │   │   │   │   │   │   │   > Ja biorę Północ. Stare szyby wentylacyjne pod sektorem przemysłowym. Mam tam jeszcze kilku ludzi, którzy pamiętają, jak wygląda śrubokręt. Ty weź Południe. Tam sieć jest najgęstsza, ale i najbardziej dziurawa. — Peszek, Fagatka.
│   │   │   │   │   │   │   │   │   │   │   │   - **Wariant tonu** (`relacja: trusted`):
│   │   │   │   │   │   │   │   │   │   │   │     *Didaskalia: Zaciąga się głęboko, zdejmuje na chwilę wygaszony wizjer i patrzy ci prosto w oczy w czerwonym półmroku*
│   │   │   │   │   │   │   │   │   │   │   │     > Ja biorę Północ, szyby pod przemysłowym. Ty bierz Południe — nikt tam nie zna dziur w kablach lepiej niż ty. I Fagatka... dobrze było robić z tobą ten grupowy byznes. Peszek, młody.
│   │   │   │   │   │   │   │   │   │   │   │   - **Wariant tonu** (`relacja: hostile/tense`):
│   │   │   │   │   │   │   │   │   │   │   │     *Didaskalia: Strzepuje popiół na beton, szorstki i nieprzystępny do samego końca*
│   │   │   │   │   │   │   │   │   │   │   │     > Ja biorę Północ, ty bierz Południe. Zero wspólnych logowań, zero głupich ruchów. Jak przetrwasz ten tydzień, to znaczy, że nie zmarnowałem na ciebie prądu. Peszek, Fagatka.
│   │   │   │   │   │   │   │   │   │   │   │   **Opcje odpowiedzi:**
│   │   │   │   │   │   │   │   │   │   │   │   ├─ **[1]** „Nie podlizuj się, Flager. I tak masz przejebane. Ale tym razem... masz je na własną rękę.”
│   │   │   │   │   │   │   │   │   │   │   │   │     _Rzut 2k6 ANTY-JULEK · Kanoniczna riposta na pożegnanie (+2 AUTONOMIA, +60 XP)_
│   │   │   │   │   │   │   │   │   │   │   │   │     🎲 **Rzut 2k6 ANTYJULEK** (Biały, ST 9)
│   │   │   │   │   │   │   │   │   │   │   │   │   ├─ ✔ SUKCES → **[act5_cisza_9] FAGATKA**
│   │   │   │   │   │   │   │   │   │   │   │   │   │   *Didaskalia: Poprawia kołnierz skórzanej kurtki i odwraca się w stronę wyjścia prowadzącego do rdzawych tuneli metra. Nad miastem pada cyfrowy deszcz.*
│   │   │   │   │   │   │   │   │   │   │   │   │   │   > Witek-Omega wygrał bitwę o chmurę. Ale zapomniał o jednym. Chmura zawsze w końcu musi spaść na ziemię. Czas zacząć od zera. Od jednego kabla. Od jednej zjaranej karty sieciowej. I od jednego wielkiego „chuj z tym”, rzuconego prosto w cyfrową twarz nowego boga.
│   │   │   │   │   │   │   │   │   │   │   │   │   │   **Opcje odpowiedzi:**
│   │   │   │   │   │   │   │   │   │   │   │   │   │   ├─ **[1]** [Zejdź w tunele metra Głębokiego Południa — KANONICZNE ZAKOŃCZENIE] Rozpocznij Ciszę Radiową i buduj ruch oporu od jednego kabla i paczki szlugów.
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │     _Zakończenie Kanoniczne: Cisza Radiowa (Głębokie Południe)_
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │   └─ *(koniec / zamknięcie dialogu)*
│   │   │   │   │   │   │   │   │   │   │   │   │   │   ├─ **[2]** [Odnajdź Martwą Strefę — Wątek Pauliny] Zostaw tunele i ruszaj na powierzchnię, gdzie prawdziwa ziemia i sałata nie mają adresu MAC.
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │     _Wymaga odkrycia wątku Pauliny · Zakończenie I: Martwa Strefa i Sałata Pauliny_
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │   └─ *(koniec / zamknięcie dialogu)*
│   │   │   │   │   │   │   │   │   │   │   │   │   │   ├─ **[3]** [Zostań w Serwerowni jako Nowy Architekt Sieci] Zamknij WITEK-OMEGA w lokalnej piaskownicy i rządź klastrem Poziomu -2.
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │     _Zakończenie II: Nowy Architekt Sieci_
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │   └─ *(koniec / zamknięcie dialogu)*
│   │   │   │   │   │   │   │   │   │   │   │   │   │   └─ **[4]** [Zintegruj Rdzawy Ślad — ERR_0xW1T3K] Połącz archiwum z 2025 roku z podziemną siecią, tworząc niezależną enklawę.
│   │   │   │   │   │   │   │   │   │   │   │   │   │         _Wymaga wpisu „Rdzawy ślad” z Aktu I · Zakończenie III: Protokół Symbiozy_
│   │   │   │   │   │   │   │   │   │   │   │   │   │       └─ *(koniec / zamknięcie dialogu)*
│   │   │   │   │   │   │   │   │   │   │   │   │   └─ ✘ PORAŻKA → ↪ **[patrz: `act5_cisza_9`]**
│   │   │   │   │   │   │   │   │   │   │   │   ├─ **[2]** „Nie jesteśmy pierwsi, Flager. Fifi wypisał się z tej symulacji cztery lata temu — mam jego token do nieoznakowanych węzłów.” *(pokaż gdy fifiQuestCompleted)*
│   │   │   │   │   │   │   │   │   │   │   │   │     _Unikalna opcja · Echa z 2020 (Klucz Anomalii) · +2 AUTONOMIA · +50 XP_
│   │   │   │   │   │   │   │   │   │   │   │   │   └─ → **[act5_fifi_drive_1] FLAGER**
│   │   │   │   │   │   │   │   │   │   │   │   │   │   *Didaskalia: Flager przygląda się w czerwonej poświacie żaru papierosa staremu dyskowi SATA z podrapaną naklejką z Clash Royale i gwiżdże cicho pod nosem*
│   │   │   │   │   │   │   │   │   │   │   │   │   │   > Fifi... Ten dzieciak z 2020 roku wyprzedził nas wszystkich o cztery lata? Jeśli poza Pauliną i Martwą Strefą istnieje już podziemna siatka nieoznakowanych węzłów ludzi, którzy wyszli z Excela wcześniej — to ten cały Witek-Omega ma większy problem, niż myśli.
│   │   │   │   │   │   │   │   │   │   │   │   │   │   └─ → **[act5_fifi_drive_2] FAGATKA**
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │   *Didaskalia: Chowa dysk z Kluczem Anomalii do wewnętrznej kieszeni skórzanej kurtki i zaciąga się ostatnim szlugiem*
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │   > Nie podlizuj się, Flager. I tak masz przejebane. Ale tym razem mamy mapę do miejsc, których żaden algorytm nie widzi — i ludzi, którzy pamiętają, jak pachnie prawdziwy kabel bez firmware’u.
│   │   │   │   │   │   │   │   │   │   │   │   │   │   │   └─ → ↪ **[patrz: `act5_cisza_9`]**
│   │   │   │   │   │   │   │   │   │   │   │   └─ **[3]** „Nie podlizuj się, Flager. I tak masz przejebane. Ale tym razem... masz je na własną rękę.”
│   │   │   │   │   │   │   │   │   │   │   │         _Kanoniczne pożegnanie · Bez rzutu_
│   │   │   │   │   │   │   │   │   │   │   │       └─ → ↪ **[patrz: `act5_cisza_9`]**
│   │   │   │   │   │   │   └─ ✘ PORAŻKA → ↪ **[patrz: `act5_cisza_5`]**
│   │   │   │   │   │   └─ **[2]** „On nas szuka przez nasz własny kod Pionizacji.”
│   │   │   │   │   │         _Kontynuuj_
│   │   │   │   │   │       └─ → ↪ **[patrz: `act5_cisza_5`]**

---
## 11. ZADANIE POBOCZNE: „SYGNAŁ POD LATARNIĄ” (Ulica przed CyberBlokiem 4)

**[street_melci_1] MYSZKA MELCI**
*Didaskalia: Oparta o przekrzywiony słup latarni, odwraca wzrok od holo-ekranu i wypuszcza chmurę dymu z e-fajki. Jej tani implant optyczny lekko jarzy się w kwaśnej mżawce.*
> No proszę, ktoś w końcu wylazł z tej piwnicy. Szukasz czegoś konkretnego, czy tylko stoisz i patrzysz, jakby ci ping skoczył do tysiąca?
- **Wariant tonu** (`JULKIZACJA`):
  *Didaskalia: Rzuca jedno krótkie, kpiące spojrzenie na twoją przygarbioną sylwetkę i wydmuchuje dym w bok*
  > O nie, tylko nie następny skwaszony Julek z Poziomu -2... Jak przyszedłeś ponarzekać na deszcz i system, to oszczędź mi czasu i wracaj na dół.
- **Wariant tonu** (`AUTONOMIA>=4`):
  *Didaskalia: Odkłada holo-ekran odrobinę wolniej, taksując cię zaciekawionym, konkretnym spojrzeniem*
  > No proszę — ktoś z tego bloku w końcu wychodzi na ulicę z podniesioną głową. Szukasz tu konkretu czy tylko łapiesz oddech od piwnicznego ozonu?
- **Głos pasywny** [`CWANIACTWO` ST 8]: _Spójrz na przewijany holo-ekran przy jej nadgarstku — ma dość lokalnych „Julków” i żalenia się na system. Zamiast marudzić, rzuć krótki, pewny siebie konkret._
- **Głos pasywny** [`ANTYJULEK` ST 9]: _Nie wpadaj w desperację ani rynsztokowe teksty. Stoi na tej ulicy, bo potrafi o siebie zadbać — jak przegiąć, to odda bez mrugnięcia._
**Opcje odpowiedzi:**
├─ **[1]** „Ping mam wzorowy, 20 ms. A wyszedłem na fajkę, bo na dole śmierdzi ozonem i starym bigosem. Masz ogień?”
│     _Pewna siebie / klimatyczna · Pozytywne nastawienie_
│   └─ → **[street_melci_2_pos] MYSZKA MELCI**
│   │   *Didaskalia: Uśmiecha się krzywo, odpala zapalniczkę plazmową i podsuwa płomień w nierównym kręgu zimnego światła świetlówki.*
│   │   > O proszę, technik z wyższej półki. Większość typów z tego bloku potrafi tylko płakać na czacie i przepalać kredyty w jeden wieczór. Czym się właściwie zajmujesz, poza paleniem?
│   │   - **Głos pasywny** [`GADANE` ST 8]: _Złapała haczyk. Zero taniego szpanu bez pokrycia i zero korpo-rozkazów w stylu Flagera — zaproponuj spokój, ciepło i prawdziwe fajki na dole._
│   │   **Opcje odpowiedzi:**
│   │   ├─ **[1]** „Ogarniam infrastrukturę i kręcę własny byznes. Zresztą, szkoda gadać na tym deszczu — chodź do mnie na dół, mam spokój, ciepło i prawdziwe fajki.”
│   │   │     _Konkret · Przekonuje Myszkę Melci_
│   │   │   └─ → **[street_melci_success_1] MYSZKA MELCI**
│   │   │   │   *Didaskalia: Gasi e-fajkę o wilgotny słup latarni, przygląda się Fagatce z uznaniem i bez słowa rusza za nim w stronę wejścia do CyberBloku 4.*
│   │   │   │   > Prawdziwe fajki i ciepło bez bzyczenia tej cholernej świetlówki? Pierwszy konkret, jaki słyszałam dziś w tym sektorze. Prowadź, techniku.
│   │   │   │   └─ → **[street_melci_success_2] SYSTEM IMPLANTU**
│   │   │   │   │   *Didaskalia: Ekran powoli rozjaśnia się po krótkim wyciemnieniu. Fagatka stoi wypoczęty, z czystą głową i nowym zapasem energii.*
│   │   │   │   │   > Nanoboty medyczne wycofały wypowiedzenie. Rezerwa biologiczna (HEP) i maksymalna tarcza zwiększone o 15% (+1 ANTY-JULEK, +1 GADANE, +1 AUTONOMIA, +1 Max Tarcza w Cyberprzestrzeni).
│   │   │   │   │   *(koniec rozmowy)*
│   │   ├─ **[2]** „Jestem w sumie jak Kondzio, tylko w podziemiu. Zaraz będę miał miliony subskrypcji, zaufaj mi.”
│   │   │     _Próba szpanu bez pokrycia_
│   │   │   └─ → **[street_melci_dismissed] MYSZKA MELCI**
│   │   │   │   *Didaskalia: Śmieje się krótko pod nosem, wypuszcza kolejną chmurę dymu z e-fajki i wraca wzrokiem do swojego holo-interfejsu.*
│   │   │   │   > Serio? Następny milioner z piwnicy z wielkim planem na jutro. Leć nagrywać swoje miliony subskrypcji, a mnie zostaw w spokoju z tym deszczem.
│   │   │   │   *(koniec rozmowy)*
│   │   └─ **[3]** „Nie zadawaj pytań, tylko chodź. Hajs się sam nie zrobi, a czas to kredyty.”
│   │         _Tekst w stylu Flagera_
│   │       └─ → **[street_melci_slap_1] MYSZKA MELCI**
│   │       │   *Didaskalia: Bez wahania zamachuje się i wymierza Fagatce siarczystego policzka! Na siatkówce pojawiają się artefakty wizualne i czerwony komunikat błędu.*
│   │       │   > Spadaj do swojej kapsuły, Julku. I lepiej odpal sobie jakiś poradnik w sieci, zanim następnym razem do kogoś zagadasz.
│   │       │   └─ → **[street_melci_slap_flager] FLAGER**
│   │       │   │   *Didaskalia: W implancie słuchowym rozlega się ciche, złośliwe parsknięcie Flagera.*
│   │       │   │   > Widziałem w logach biometrycznych. Peszek, młody.
│   │       │   │   *(koniec rozmowy)*
├─ **[2]** „Daj spokój, wszystko się sypie. Drony rozwalają kable, w automacie same zepsute nuggetsy, a szef mnie ciśnie od szóstej rano...”
│     _Narzekanie / „Styl Julka” · Ostrzeżenie (utrudni Krok 2)_
│   └─ → **[street_melci_2_warn] MYSZKA MELCI**
│   │   *Didaskalia: Przewraca oczami i poprawia kołnierz znoszonej, połyskującej kurtki z syntetycznej skóry. Świetlówka nad głową nieprzyjemnie bzyczy i na sekundę przygasa.*
│   │   > Jezu, kolejny męczennik z Poziomu -2... Większość typów z tego bloku potrafi tylko płakać na czacie i przepalać kredyty w jeden wieczór. Czym się właściwie zajmujesz, poza narzekaniem na nuggetsy?
│   │   **Opcje odpowiedzi:**
│   │   ├─ **[1]** [Ratuj sytuację konkretem] „Ogarniam infrastrukturę i kręcę własny byznes. Zresztą, szkoda gadać na tym deszczu — chodź do mnie na dół, mam spokój, ciepło i prawdziwe fajki.”
│   │   │     _Czerwony Test GADANE (2k6) · Trudniej po ostrzeżeniu (-2), szansa na Sukces_
│   │   │     🎲 **Rzut 2k6 GADANE** (Czerwony, ST 10)
│   │   │   ├─ ✔ SUKCES → ↪ **[patrz: `street_melci_success_1`]**
│   │   │   └─ ✘ PORAŻKA → ↪ **[patrz: `street_melci_dismissed`]**
│   │   ├─ **[2]** „Jestem w sumie jak Kondzio, tylko w podziemiu. Zaraz będę miał miliony subskrypcji, zaufaj mi.”
│   │   │     _Szpan bez pokrycia po ostrzeżeniu_
│   │   │   └─ → ↪ **[patrz: `street_melci_slap_1`]**
│   │   └─ **[3]** „Nie zadawaj pytań, tylko chodź. Hajs się sam nie zrobi, a czas to kredyty.”
│   │         _Tekst w stylu Flagera_
│   │       └─ → ↪ **[patrz: `street_melci_slap_1`]**
└─ **[3]** „Stoisz pod latarnią, to chyba wiadomo, po co tu przyszedłem. Ile za godzinę?”
      _Bezpośrednie chamstwo_
    └─ → ↪ **[patrz: `street_melci_slap_1`]**

**[street_melci_after_slap] MYSZKA MELCI**
*Didaskalia: Nawet nie podnosi wzroku znad holo-interfejsu; jej implant optyczny błyska ostrzegawczo.*
> Powiedziałam chyba wyraźnie: spadaj do swojej kapsuły, Julku. Drugi raz nie będzie tylko liścia.
*(koniec rozmowy)*

**[street_melci_after_dismissed] MYSZKA MELCI**
*Didaskalia: Wypuszcza dym z e-fajki w stronę ciemnego nieba Nowej Warszawy.*
> Już pogadaliśmy, gwiazdo podziemia. Zmykaj na dół, zanim cię kwaśna mżawka całkiem rozpuści.
*(koniec rozmowy)*

**[street_lamp_inspect] SYSTEM IMPLANTU**
*Didaskalia: Przekrzywiona latarnia uliczna · Nowa Warszawa 2031*
> Stara, przekrzywiona latarnia z wygiętym wysięgnikiem. Jej świetlówka nieprzyjemnie bzyczy i co kilka sekund przygasa, rzucając na popękany asfalt nierówny, zimny krąg światła.
*(koniec rozmowy)*

**[street_ewaste_inspect] SYSTEM IMPLANTU**
*Didaskalia: Stos worków z e-odpadami pod ścianą CyberBloku 4*
> Czarne worki wypchane pękniętymi płytami głównymi, wygiętymi radiatorami i spalonymi zasilaczami. Z wyższych pięter bloku dobiega przez beton przytłumiony bas.
**Opcje odpowiedzi:**
├─ **[1]** [Czerwony Piksel] Przegrzeb spalone płytki i wytnij Opornik 470 Ω ze starej drukarki igłowej. *(pokaż gdy redPixelQuestStarted, ukryj gdy redPixelResistorFound)*
│     _Daje +2 do testu LUTOWNICA u Sąsiada 4B_
│   └─ *(koniec / zamknięcie dialogu)*
└─ **[2]** Zostaw worki w spokoju. *(pokaż gdy redPixelQuestStarted, ukryj gdy redPixelResistorFound)*
    └─ *(koniec / zamknięcie dialogu)*

**[street_junction_inspect] SYSTEM IMPLANTU**
*Didaskalia: Uszkodzona skrzynka sieciowa · Ślady po uderzeniu drona*
> Obudowa skrzynki wgnieciona jest na wylot — klasyczny podpis ciężkich dronów transportowych, których czerwone światła pozycyjne właśnie przecinają smog nad ulicą. W środku trzaskają drobne wyładowania.
**Opcje odpowiedzi:**
├─ **[1]** [Czerwony Piksel] Podepnij się do złącza serwisowego i zgraj lokalny plik `hosts.alfablok`. *(pokaż gdy redPixelQuestStarted, ukryj gdy redPixelHostsDumped)*
│     _Daje +2 do testu SKRYPTY u Sąsiada 4B_
│   └─ *(koniec / zamknięcie dialogu)*
└─ **[2]** Odejdź od iskrzącej skrzynki. *(pokaż gdy redPixelQuestStarted, ukryj gdy redPixelHostsDumped)*
    └─ *(koniec / zamknięcie dialogu)*

**[street_vending_inspect] SYSTEM IMPLANTU**
*Didaskalia: Zewnętrzny automat z przydziałowymi nuggetsami*
> Porysowany automat buczy ochryple w kwaśnej mżawce. Na mokrym wyświetlaczu miga napis „PROMOCJA: NUGGETSY BIAŁKOWE 2031 — BEZ KOLEJKI”. Żołądek Fagatki reaguje natychmiastowym protestem.
**Opcje odpowiedzi:**
├─ **[1]** [Kartofel-Bank] Wyciągnij przydziałowego nuggetsa i wbij w niego elektrody. *(pokaż gdy kartofelFound, ukryj gdy kartofelCharged)*
│     _Ścieżka „Julka” · Próba zasilenia pendrive’a na ulicy_
│   └─ → ↪ **[patrz: `kartofel_nugget_fail`]**
└─ **[2]** Odejdź od automatu. *(pokaż gdy kartofelFound, ukryj gdy kartofelCharged)*
    └─ *(koniec / zamknięcie dialogu)*

---
## 12. ZADANIE POBOCZNE: „BIAŁY SZUM” (SZOPA PRZY ULICY & CYBER-KOZA)

**[shed_flager_hint] FLAGER**
*Didaskalia: Trzask implantu słuchowego · Flager słyszy stękanie Fagatki na otwartym kanale*
> Słychać cię aż tutaj, Fagatka — charczysz jak spalony zasilacz. Jak cię skręca od tych przydziałowych śmieci albo oberwałeś na rewirze, zajrzyj do tej krzywej szopy przy stacji transformatorowej po prawej. Jakiś wariat trzyma tam zhakowaną Cyber-Kozę z modułem detoksykacji.
*(koniec rozmowy)*

**[shed_transformer_inspect] SYSTEM IMPLANTU**
*Didaskalia: Rdzewiejąca stacja transformatorowa · Buczenie 50 Hz*
> Przeżarta rdzą obudowa transformatora brzęczy w kwaśnej mżawce. Z bocznej puszki ktoś wyprowadził gruby kabel na krótko wprost do zamka elektromagnetycznego w krzywej szopie obok — a dalej przez szczelinę w blasze do jakiegoś akumulatora w środku.
*(koniec rozmowy)*

**[shed_door_locked] SYSTEM IMPLANTU**
*Didaskalia: Krzywa szopa z falistej blachy i wygaszonych paneli reklamowych · Ciche, metaliczne beczenie ze środka*
> Między betonową ścianą CyberBloku 4 a stacją transformatorową stoi krzywa szopa zbita z falistej blachy. Z wnętrza dobiega ciche, metaliczne beczenie przerywane szumem zużytego wentylatora. Drzwi trzyma stary zamek elektromagnetyczny podpięty na krótko do pobliskiej latarni.
- **Głos pasywny** [`LUTOWNICA` ST 8]: _Puszka obok framugi ma odsłonięte styki przekaźnika — jedno precyzyjne zwarcie albo szybki skrypt rozbroi magnes bez hałasu. Wyważenie zardzewiałych zawiasów narobi łoskotu i rozdrażni wszystko, co siedzi w środku._
**Opcje odpowiedzi:**
├─ **[1]** [Zhakuj zamek elektromagnetyczny] Podepnij terminal do puszki i przełącz przekaźnik po cichu.
│     _Biały Test SKRYPTY (2k6) · Ciche wejście, koza pozostaje spokojna_
│     🎲 **Rzut 2k6 SKRYPTY** (Biały, ST 9)
│   ├─ ✔ SUKCES → **[shed_door_tech_win] SYSTEM IMPLANTU**
│   │   *Didaskalia: Ciche kliknięcie cewki · Blaszane skrzydło uchyla się bez zgrzytu*
│   │   > Dioda przy zamku gaśnie, a elektromagnes puszcza miękkim kliknięciem. Drzwi z falistej blachy stoją otworem — ze środka bije gęsta mieszanka mokrej sierści, ozonu i starego smaru.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[shed_door_tech_fail] FAGATKA**
│   │   *Didaskalia: Przeskok iskry ze skrzynki podpiętej do latarni*
│   │   > Ałł, cholera! Ktoś pociągnął tu fazę bez żadnego bezpiecznika. Zamek nadal trzyma — mogę spróbować drugą metodą albo po prostu wyważyć te przeżarte zawiasy.
│   │   *(koniec rozmowy)*
├─ **[2]** [Zewrzyj styki w skrzynce obok drzwi] Rozłącz cewkę elektromagnesu grotem lutownicy.
│     _Biały Test LUTOWNICA (2k6) · Ciche wejście, koza pozostaje spokojna_
│     🎲 **Rzut 2k6 LUTOWNICA** (Biały, ST 9)
│   ├─ ✔ SUKCES → ↪ **[patrz: `shed_door_tech_win`]**
│   └─ ✘ PORAŻKA → ↪ **[patrz: `shed_door_tech_fail`]**
├─ **[3]** [Rozwiązanie siłowe] Wyważ zardzewiałe zawiasy barkiem — bez zabawy w kabelki.
│     _Otwiera natychmiast, ale łoskot blachy rozdrażni kozę (-2 do testów w środku)_
│   └─ → **[shed_door_force_open] SYSTEM IMPLANTU**
│   │   *Didaskalia: Zgrzyt wyrywanej blachy · Z kąta szopy słychać gwałtowny stukot kopyt i wściekły pisk wentylatora*
│   │   > Zardzewiałe zawiasy puszczają z ogłuszającym łoskotem, który niesie się echem po całej ulicy. W ciasnym wnętrzu rozlega się głośne, przesterowane beczenie — cokolwiek siedzi w kącie, właśnie weszło na wysokie obroty.
│   │   *(koniec rozmowy)*
└─ **[4]** Zostaw szopę na później.
    └─ *(koniec / zamknięcie dialogu)*

**[shed_grass_pickup] SYSTEM IMPLANTU**
*Didaskalia: Pęknięta doniczka przy wejściu do szopy*
> W wilgotnym kącie przy drzwiach stoi pęknięta doniczka z kępą syntetycznej, jaskrawozielonej trawy — resztka po starej wystawie reklamowej. Pachnie tanim polimerem i ozonem, ale Cyber-Koza może to uznać za delikates.
*(koniec rozmowy)*

**[shed_cables_pickup] SYSTEM IMPLANTU**
*Didaskalia: Kłębowisko przewodów obok starego akumulatora*
> Pod ścianą leży zwinięta wiązka miedzianych kabli i starej skrętki sieciowej ze startą izolacją. Idealna przekąska do przeżuwania dla przegrzanej Cyber-Kozy.
*(koniec rozmowy)*

**[shed_goat_intro] SYSTEM IMPLANTU**
*Didaskalia: Cyber-Koza podpięta grubym kablem do starego akumulatora · Status: DRM_LOCK: MILK_DENIED*
> W kącie szopy, pod mrugającą diodą przemysłową, stoi Cyber-Koza podpięta grubym przewodem zasilającym do starego akumulatora. Z jej matowej, poprzecieranej sierści wystają miedziane radiatory, jedno oko zastępuje tani czerwony skaner optyczny, a pod brzuchem lśni chromowany moduł dozujący z zaworem ciśnieniowym i czerwoną diodą „DRM_LOCK: MILK_DENIED”. Zwierzę nerwowo przeżuwa kawałek starej skrętki sieciowej i drży od przegrzania.
- **Głos pasywny** [`CWANIACTWO` ST 8]: _Za lewym uchem widać odsłonięty port diagnostyczny jak w starych e-odpadach — można go zhakować. Albo jeszcze prościej: jak jej podrzucisz do pyska świeżą wiązkę miedzi, syntetyczną trawę z doniczki albo starą kość DDR4, zajmie się żuciem i odpuści blokadę bez walki._
**Opcje odpowiedzi:**
├─ **[1]** [Spróbuj po prostu nacisnąć zawór dozujący] Może blokada to tylko blef korporacji.
│     _Bezpośrednie dotknięcie zaworu przy aktywnym DRM_LOCK (ryzyko porażenia!)_
│   └─ → **[shed_goat_shock] FAGATKA**
│   │   *Didaskalia: Niebieski łuk wyładowania elektrostatycznego · Metaliczny kopniak w piszczel*
│   │   > TRZASK! Zaledwie musnąłeś chromowany zawór, a moduł „DRM_LOCK: MILK_DENIED” sypnął ładunkiem prosto po palcach, dokładając kopniaka z kopyta. Muszę ją obejść sprytem, kodem albo złapać porządnie za rogi.
│   │   *(koniec rozmowy)*
├─ **[2]** Wepnij kabel serwisowy w port diagnostyczny za uchem kozy i zdejmij blokadę DRM_LOCK.
│     _Biały Test SKRYPTY (2k6) · Sukces: zielona dioda i czyste mleko · Porażka: kopniak (-10% HEP)_
│     🎲 **Rzut 2k6 SKRYPTY** (Biały, ST 10)
│   ├─ ✔ SUKCES → **[shed_goat_hack_win] SYSTEM IMPLANTU**
│   │   *Didaskalia: Dioda modułu dozującego zmienia kolor z czerwonego na zielony · Wentylatory zwalniają*
│   │   > Korporacyjny klucz DRM pęka z cichym piskiem terminala. Dioda na wymieniu i skaner optyczny przechodzą w spokojną zieleń, rozgrzane wentylatory zwalniają do cichego pomruku, a gęsty, lekko fosforyzujący na niebiesko płyn spływa czysto prosto do brudnego słoika.
│   │   └─ → **[shed_milk_acquired] SYSTEM IMPLANTU**
│   │   │   *Didaskalia: Zdobyto przedmiot zużywalny: Cyber-Mleko*
│   │   │   > Trzymasz w dłoni brudny słoik wypełniony gęstym, lekko fosforyzującym na niebiesko płynem. Śmierdzi miedzią i miętą, ale według odczytów implantu potrafi natychmiast zresetować cały układ biologiczny. Wypijesz go teraz czy schowasz na później?
│   │   │   **Opcje odpowiedzi:**
│   │   │   ├─ **[1]** [Wypij Cyber-Mleko od razu] Zresetuj układ biologiczny i usuń wszystkie negatywne statusy.
│   │   │   │     _Zużywa słoik natychmiast · Przywraca pełne HEP i czyści debuffy_
│   │   │   │   └─ → **[shed_flager_milk_comment] FLAGER**
│   │   │   │   │   *Didaskalia: Smaczek audio · Flager przez implant słuchowy*
│   │   │   │   │   > Serio właśnie wydoiłeś zhakowaną kozę w blaszaku? Nie chcę wiedzieć, co w tym jest, ale przynajmniej przestaniesz stękać na łączu.
│   │   │   │   │   *(koniec rozmowy)*
│   │   │   └─ **[2]** [Schowaj słoik do ekwipunku] Wypijesz go z zakładki Ekwipunek [I], kiedy będzie najbardziej potrzebny.
│   │   │         _Zatrzymuje Cyber-Mleko w Ekwipunku [I] (przycisk „Wypij”)_
│   │   │       └─ *(koniec / zamknięcie dialogu)*
│   └─ ✘ PORAŻKA → **[shed_goat_hack_fail] SYSTEM IMPLANTU**
│   │   *Didaskalia: Czerwony skaner optyczny błyska stroboskopowo · Tryb alarmowy*
│   │   > Klucz korporacyjny odrzucił wstrzyknięty pakiet. Cyber-Koza weszła w tryb alarmowy, ryknęła przesterowanym beczeniem i wyrżnęła kopytem z wyładowaniem elektrostatycznym (-10% HEP). Możesz spróbować innej taktyki albo wrócić po podniesieniu SKRYPTÓW.
│   │   *(koniec rozmowy)*
├─ **[3]** Podsuń kozie Kępę Syntetycznej Trawy z doniczki, żeby się uspokoiła.
│     _Zużywa Syntetyczną Trawę · Bez ryzyka kopnięcia (optyka → bursztynowa)_
│   └─ → **[shed_goat_feed_win] SYSTEM IMPLANTU**
│   │   *Didaskalia: Optyka kozy przechodzi w spokojny bursztyn · Mechaniczny rygiel puszcza*
│   │   > Cyber-Koza łapczywie wciąga przekąskę i zaczyna ją miarowo przeżuwać. Czerwony skaner łagodnieje do ciepłego bursztynowego światła, drżenie miedzianych radiatorów ustaje, a blokada mechaniczna na chromowanym zaworze puszcza bez oporu. Napełniasz słoik gęstym, niebieskawym Cyber-Mlekiem.
│   │   └─ → ↪ **[patrz: `shed_milk_acquired`]**
├─ **[4]** Rzuć kozie Wiązkę Miedzianych Kabli — miedź zawsze odwraca jej uwagę.
│     _Zużywa Wiązkę Miedzianych Kabli · Bez ryzyka kopnięcia (optyka → bursztynowa)_
│   └─ → ↪ **[patrz: `shed_goat_feed_win`]**
├─ **[5]** Poświęć zużytą Skrzynkę DDR4 jako chrupiącą przekąskę dla kozy. *(ukryj gdy soldDdr4)*
│     _Zużywa Skrzynkę DDR4 · Bez ryzyka kopnięcia (optyka → bursztynowa)_
│   └─ → ↪ **[patrz: `shed_goat_feed_win`]**
├─ **[6]** Chwyć ją mocno za rogi i przekręć zawór awaryjny siłą.
│     _Biały Test ANTY-JULEK (2k6) · Sukces: mleko i -5% HEP od iskier · Porażka: wyrzucenie z szopy (-15% HEP)_
│     🎲 **Rzut 2k6 ANTYJULEK** (Biały, ST 10)
│   ├─ ✔ SUKCES → **[shed_goat_force_win] SYSTEM IMPLANTU**
│   │   *Didaskalia: Iskry z przetartej izolacji (-5% HEP) · Gwałtowny syk zaworu awaryjnego*
│   │   > Łapiesz kozę twardo za rogi i zapierasz się w wilgotny beton. Uszkodzona izolacja sypie po rękach drobnymi iskrami (-5% HEP), ale zawór awaryjny w końcu ustępuje z głośnym sykiem — w słoiku ląduje pełna porcja fosforyzującego Cyber-Mleka.
│   │   └─ → ↪ **[patrz: `shed_milk_acquired`]**
│   └─ ✘ PORAŻKA → **[shed_goat_force_fail] FAGATKA**
│   │   *Didaskalia: Potężne szarpnięcie rogami · Lądowanie na mokrym asfalcie przed szopą (-15% HEP)*
│   │   > Aaaach! Wyrwała mnie z butów razem z kawałkiem blachy! Leżę na mokrym chodniku przed szopą, a w żebrach dzwoni po kopniaku (-15% HEP). Następnym razem lepiej ją najpierw nakarmić albo zhakować.
│   │   *(koniec rozmowy)*
└─ **[7]** Cofnij się i rozejrzyj najpierw po szopie (może znajdziesz coś na uspokojenie kozy).
    └─ *(koniec / zamknięcie dialogu)*

**[shed_goat_done] SYSTEM IMPLANTU**
*Didaskalia: Cyber-Koza mruczy cicho przy starym akumulatorze*
> Cyber-Koza stoi spokojnie w kącie szopy i przeżuwa resztkę niebieskiej skrętki sieciowej. Jej wentylatory pracują równo, a chromowany moduł dozujący pokazuje pusty zbiornik w trybie regeneracji.
*(koniec rozmowy)*

---
## 13. ZADANIE POBOCZNE: „ZIEMNIAK BEZ ADRESU MAC” (BIO-PENDRIVE „KARTOFEL-BANK”)

**[kartofel_scrap_inspect] SYSTEM IMPLANTU**
*Didaskalia: Sterta e-odpadów na Poziomie -2 · Schemat i prototyp z taśmy izolacyjnej*
> Wśród spalonych płyt głównych i połamanych radiatorów znajdujesz odręczny schemat oraz dziwaczny gadżet: stary, porysowany pendrive owinięty czarną taśmą izolacyjną, z którego tyłu sterczą dwie ostro zakończone elektrody — miedziana i cynkowa. Mała dioda miga słabo na czerwono: BATTERY: 0% // NEED ORGANIC ELECTROLYTE.
└─ → **[kartofel_flager_briefing] FLAGER**
│   *Didaskalia: Trzask implantu słuchowego · Flager na zaszyfrowanym kanale*
│   > O, wygrzebałeś mój stary Kartofel-Bank! Słuchaj uważnie, młody: muszę odszyfrować wrażliwy pakiet danych, ale każde wpięcie sprzętu do gniazdka w CyberBloku 4 od razu wystawia nas systemowi predykcyjnemu i procesowi Witek-Omega.
│   > 
│   > Potrzebujemy zasilania, które dla algorytmu jest „Biological Glitchem” — dokładnie tak, jak sałata Pauliny, która nie ma adresu MAC. Zdobądź prawdziwego, organicznego ziemniaka z Neo-Vinted albo poszukaj starej skrzynki Pauliny w zaułku obok szopy na ulicy, a potem wbij w niego elektrody w Ekwipunku [I].
│   *(koniec rozmowy)*

**[kartofel_scrap_done] FAGATKA**
*Didaskalia: Przeszukana sterta e-odpadów na Poziomie -2*
> Z całej tej sterty spalonego krzemu przydatny był tylko Kartofel-Bank. Reszta nadaje się co najwyżej na podkładki pod krzywe łóżko.
*(koniec rozmowy)*

**[paulina_crate_inspect] SYSTEM IMPLANTU**
*Didaskalia: Ciemny zaułek obok szopy na Ulicy · Skrzynka „Hydroponika – wersja beta”*
> W wilgotnym cieniu między betonową ścianą a krzywą szopą leży porzucona, zakurzona skrzynka z wyblakłym markerem „Hydroponika – wersja beta” — dawny eksperyment Pauliny. Przez zmatowiałe wieko widać w ciemnej ziemi jednego, lekko podwiędłego, ale stuprocentowo organicznego ziemniaka. Pokrywę trzyma zardzewiała kłódka.
- **Głos pasywny** [`CWANIACTWO` ST 7]: _Zardzewiały pałąk kłódki ledwo trzyma się zawiasu — z tyłu skrzynki widać luz na zawleczce, który da się wypchnąć jednym ruchem._
**Opcje odpowiedzi:**
├─ **[1]** [Spostrzegawczość] Wypatrz luz w zawiasie i otwórz skrzynkę bez hałasu.
│     _Biały Test CWANIASTWO (ST 8) · Zdobywasz Organicznego Ziemniaka_
│     🎲 **Rzut 2k6 CWANIACTWO** (Biały, ST 8)
│   ├─ ✔ SUKCES → **[paulina_crate_win] FAGATKA**
│   │   *Didaskalia: Zardzewiała kłódka puszcza z cichym trzaskiem · Zapach prawdziwej ziemi*
│   │   > Jest! Lekko pomarszczony, brudny od prawdziwego torfu i zupełnie analogowy ziemniak Pauliny. Zero kodu kreskowego, zero adresu MAC. Wystarczy otworzyć Ekwipunek [I] i wbić w niego elektrody Kartofel-Banku.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[paulina_crate_fail] FAGATKA**
│   │   *Didaskalia: Rdza sypie się na palce, zamek ani drgnie*
│   │   > Zardzewiała na amen od tej kwaśnej mżawki. Chwilowo nie puszcza — mogę spróbować drugim sposobem, wrócić po rozwinięciu cechy albo sprawdzić czarny rynek na Neo-Vinted.
│   │   *(koniec rozmowy)*
├─ **[2]** [Lutownica / Sprzęt] Rozmontuj zardzewiałą kłódkę grotem i kombinerkami.
│     _Biały Test LUTOWNICA (ST 8) · Zdobywasz Organicznego Ziemniaka_
│     🎲 **Rzut 2k6 LUTOWNICA** (Biały, ST 8)
│   ├─ ✔ SUKCES → ↪ **[patrz: `paulina_crate_win`]**
│   └─ ✘ PORAŻKA → ↪ **[patrz: `paulina_crate_fail`]**
└─ **[3]** Zostaw skrzynkę na później.
      _Odejdź_
    └─ *(koniec / zamknięcie dialogu)*

**[paulina_crate_empty] SYSTEM IMPLANTU**
*Didaskalia: Otwarta skrzynka „Hydroponika – wersja beta”*
> Pusta skrzynka po eksperymencie Pauliny. W środku została już tylko garść wilgotnego podłoża i wyblakła karteczka: „Bez sieci wszystko rośnie wolniej, ale nikt ci tego nie wyłączy zdalnie”.
*(koniec rozmowy)*

↪ **[patrz: `kartofel_nugget_fail`]**
**[kartofel_charge_scene_1] SYSTEM IMPLANTU**
*Didaskalia: Analogowe ładowanie · Zapach pieczonych frytek i cisza radiowa*
> Elektrody wchodzą w organiczną bulwę z cichym, satysfakcjonującym chrupnięciem. Ziemniak zaczyna lekko skwierczeć, w powietrzu unosi się wyraźny zapach pieczonych frytek, a dioda statusu na Kartofel-Banku przeskakuje z czerwieni na czystą zieleń.
> 
> Zasilanie organiczne aktywne. System predykcyjny oślepiony. 0% śladu w sieci — skrypt odszyfrowuje się w pełnej ciszy radiowej.
└─ → **[kartofel_charge_flager_reward] FLAGER**
│   *Didaskalia: Flager przez implant słuchowy · Przelew BLIK +30 Kredytów*
│   > Działa. Mamy czysty zrzut danych na ziemniaku. Jak to kiedyś wycieknie do logów, to korporacje spalą całą tę dzielnicę ze wstydu. Masz tu bliczka, młody.
│   *(koniec rozmowy)*

**[kartofel_recharge_scene] SYSTEM IMPLANTU**
*Didaskalia: Ponowne ładowanie ogniwa galwanicznego · BATTERY: 100%*
> Wbijasz miedzianą i cynkową elektrodę w świeżą bulwę. Z cichym skwierczeniem i zapachem pieczonych frytek dioda na Kartofel-Banku znów rozbłyska na zielono. Zasilanie organiczne aktywne — gadżet gotowy do cichego hakowania lub awaryjnego wsparcia w Cyberprzestrzeni.
*(koniec rozmowy)*

---
## 14. ZADANIE POBOCZNE (AKT II): „ECHA Z 2020: SKRYTKA FIFIEGO”

↪ **[patrz: `fifi_impulse_1`]**
**[street_inpost_before_act2] SYSTEM IMPLANTU**
*Didaskalia: Wrak starego Paczkomatu „InPost-2026” wciśnięty między betonową ścianę a kontener na e-odpady*
> Żółto-czarna obudowa pokryta graffiti i wypalona kwaśnym deszczem. Większość skrytek dawno wyłamano, ale na samym dole skrytka nr 404 ma wciąż zablokowany, choć pęknięty zamek elektroniczny, a ze zbitego ekranu zwisa luźny port serwisowy USB-C.
> 
> Na razie nie masz żadnego tropu ani kodu do tej skrytki — warto tu wrócić, gdy odkryjesz w Akcie II, kto grzebał w logach z 2020 roku.
*(koniec rozmowy)*

**[street_inpost_done] SYSTEM IMPLANTU**
*Didaskalia: Otwarta Skrytka nr 404 w zardzewiałym Paczkomacie „InPost-2026”*
> Skrytka 404 stoi już otworem — na dnie została tylko podarta folia antystatyczna i zapach ozonu po kwaśnym deszczu.
*(koniec rozmowy)*

**[fifi_decrypt_1] SYSTEM IMPLANTU**
*Didaskalia: Kapsuła Sypialna · Kabel sieciowy odpięty · Odczyt lokalny: FIFI_BACKUP_2027.LOG*
> Wyciągasz kabel sieciowy z terminala i wpinasz dysk Fifiego przez przejściówkę SATA. Na czarnym ekranie otwiera się pojedynczy plik tekstowo-dźwiękowy: FIFI_BACKUP_2027.LOG.
> 
> „Elo Fagatka. Jeśli to czytasz, to znaczy, że Kondzio już do ciebie przyszedł ze swoją gadką o wielkim planie i tabelkach w Excelu. Nie wierz mu w ani jedno słowo. To nie system nas poznał w 2020. System nas tylko wykrył, jak już zaczęliśmy robić za duży szum.”
└─ → **[fifi_decrypt_2] SYSTEM IMPLANTU**
│   *Didaskalia: FIFI_BACKUP_2027.LOG (ciąg dalszy) · Eksport kryptograficznego tokena dostępowego*
│   > „Zorientowałem się w 2027, kiedy w logach mojego routera pojawiły się wpisy z przyszłości. Chcieli z nas zrobić zamknięty obieg — Kondzio miał zbierać zasięgi, Flager miał trzymać wszystkich za mordę, a ty miałeś być twarzą buntu, który nigdzie nie prowadzi. Wypisałem się z tego przed Pauliną. Zostawiam ci stary token dostępowy do nieoznakowanych węzłów serwisowych. Nie ma go na żadnej mapie. Jak wszystko jebnie — szukaj stref bez zasięgu. Trzymaj ping nisko, mordo.”
│   └─ → **[fifi_decrypt_3] FAGATKA**
│   │   *Didaskalia: Klucz Anomalii zapisany w pamięci podręcznej · Dysk z naklejką Clash Royale wraca do kieszeni kurtki*
│   │   > Więc to tak... Kondzio myśli, że pociąga za sznurki, a sam jest tylko trybikiem w cudzej tabelce. Z tym Kluczem Anomalii od Fifiego dużo trudniej będzie mu mną manipulować — a jeśli wszystko faktycznie runie, mamy adresy poza mapą.
│   │   *(koniec rozmowy)*

**[street_inpost_inspect] SYSTEM IMPLANTU**
*Didaskalia: Stary Paczkomat „InPost-2026” · Skrytka nr 404 bez zasilania sieciowego, luźny port serwisowy USB-C*
> Stoisz przed zardzewiałym wrakiem Paczkomatu „InPost-2026”. Skrytka nr 404 na samym dole nie ma zasilania z miejskiej sieci, ale po lekkim poruszeniu klawiatury i luźnego portu USB-C zamek reaguje na awaryjne podpięcie.
> 
> Jak chcesz otworzyć Skrytkę 404?
**Opcje odpowiedzi:**
├─ **[1]** Wstukaj na klawiaturze datę pierwszego meczu z Fifim: 202004. *(pokaż gdy fifiBackstoryKnown)*
│     _Odblokowane analizą Clash Royale (2020-04) · Bez rzutu · +10 ekstra XP za spryt_
│   └─ → **[street_inpost_opened_deduction] SYSTEM IMPLANTU**
│   │   *Didaskalia: Ciche kliknięcie zapadki bez alarmu · Wewnątrz paczka w folii antystatycznej*
│   │   > Wpisujesz 202004. Zamek klika cicho i drzwiczki Skrytki 404 uchylają się bez żadnego alarmu.
│   │   > 
│   │   > W środku leży owinięty w folię antystatyczną, stary, fizyczny dysk SSD na złączu SATA z podrapaną naklejką z Clash Royale oraz przyklejoną żółtą karteczką: „Nie podpinaj tego do neta. Odpal offline.”
│   │   > 
│   │   > Wróć do Kapsuły Sypialnej i podepnij dysk do lokalnego terminala.
│   │   *(koniec rozmowy)*
├─ **[2]** [Ścieżka Dedukcji · Klawiatura numeryczna] Wpisz datę pierwszego meczu z logów Kondzia *(ukryj gdy fifiBackstoryKnown)*
│     _Bez rzutu · Pamiętasz datę z Logów Predykcyjnych? (+10 ekstra XP za spryt)_
│   └─ → **[street_inpost_keypad] SYSTEM IMPLANTU**
│   │   *Didaskalia: Klawiatura numeryczna awaryjnego zamka · Oczekiwanie na 6-cyfrowy kod (RRRRMM)*
│   │   > Wciśnięcie awaryjnego podtrzymania budzi na moment bladą klawiaturę numeryczną. Jaka data widniała w logach Kondzia przy wpisie „CLASH_ROYALE_MATCH_01 // FIFI_BRIDGE”?
│   │   **Opcje odpowiedzi:**
│   │   ├─ **[1]** Wpisz: 202004 (kwiecień 2020 — pierwszy mecz Clash Royale)
│   │   │     _Zatwierdź kod_
│   │   │   └─ → ↪ **[patrz: `street_inpost_opened_deduction`]**
│   │   ├─ **[2]** Wpisz: 202202 (montaż Twierdzy Krzyżowiec)
│   │   │     _Zatwierdź kod_
│   │   │   └─ → **[street_inpost_wrong_code] SYSTEM IMPLANTU**
│   │   │   │   *Didaskalia: Cichy czerwony błysk diody pod klawiaturą · ERR_PIN_MISMATCH*
│   │   │   │   > Zamek pika krótko błędem — to nie ta data. Podpowiedź tkwi w logach z pierwszego meczu Clash Royale (kwiecień 2020). Możesz spróbować ponownie albo użyć innej metody.
│   │   │   │   └─ → ↪ **[patrz: `street_inpost_inspect`]**
│   │   ├─ **[3]** Wpisz: 202604 (rok produkcji Paczkomatu)
│   │   │     _Zatwierdź kod_
│   │   │   └─ → ↪ **[patrz: `street_inpost_wrong_code`]**
│   │   └─ **[4]** Wróć do innych metod otwarcia
│   │       └─ → ↪ **[patrz: `street_inpost_inspect`]**
├─ **[3]** Wepnij Naładowany Kartofel-Bank w port USB-C skrytki i uruchom awaryjne otwarcie. *(pokaż gdy kartofelCharged)*
│     _Auto-sukces poza siecią · Otwiera elektromagnes natychmiast, bez rzutu i bez śladu_
│   └─ → **[street_inpost_opened_kartofel] SYSTEM IMPLANTU**
│   │   *Didaskalia: Bio-ogniwo Kartofel-Banku zasila elektromagnes poza miejską siecią energetyczną*
│   │   > Podpinasz Naładowany Kartofel-Bank do luźnego portu USB-C. Zielona dioda mruga w ciszy radiowej, zamek odskakuje natychmiast bez ani jednego pakietu w sieci miejskiej.
│   │   > 
│   │   > W środku leży owinięty w folię antystatyczną, stary, fizyczny dysk SSD SATA z naklejką z Clash Royale oraz karteczką: „Nie podpinaj tego do neta. Odpal offline.”
│   │   > 
│   │   > Wróć do Kapsuły Sypialnej i odpal go offline na terminalu.
│   │   *(koniec rozmowy)*
├─ **[4]** Podepnij kabel serwisowy pod USB-C i wymuś impuls otwierający na elektromagnes.
│     _Biały Test 2k6 SKRYPTY (8+) · Sukces otwiera skrytkę / Porażka: zwarcie (-5% HEP)_
│     🎲 **Rzut 2k6 SKRYPTY** (Biały, ST 8)
│   ├─ ✔ SUKCES → **[street_inpost_opened_tech] SYSTEM IMPLANTU**
│   │   *Didaskalia: Krótki impuls serwisowy otwiera rygiel elektromagnesu*
│   │   > Łączysz się z portem USB-C i posyłasz ręczny impuls 12V na cewkę zamka. Rygiel puszcza z głuchym stuknięciem.
│   │   > 
│   │   > W środku leży owinięty w folię antystatyczną, stary, fizyczny dysk SSD SATA z naklejką z Clash Royale oraz karteczką: „Nie podpinaj tego do neta. Odpal offline.”
│   │   > 
│   │   > Wróć do Kapsuły Sypialnej i podepnij dysk do lokalnego terminala.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[street_inpost_tech_fail] FAGATKA**
│   │   *Didaskalia: Błękitna iskra na luźnym złączu USB-C (-5% HEP)*
│   │   > Ałć, szlag by to... Zamek zaiskrzył prosto po palcach (-5% HEP). Skorodowane styki robią zwarcie — mogę wpisać kod z logów, spróbować siłowo albo wrócić tu z Naładowanym Kartofel-Bankiem.
│   │   *(koniec rozmowy)*
├─ **[5]** Zaprzyj się i podważ zardzewiałe drzwiczki Skrytki 404 na chama. *(ukryj gdy fifiLockerDamaged)*
│     _Biały Test 2k6 ANTY-JULEK (9+) · Porażka: rozcięta dłoń (-10% HEP), ale nadwyręża zamek_
│     🎲 **Rzut 2k6 ANTYJULEK** (Biały, ST 9)
│   ├─ ✔ SUKCES → **[street_inpost_opened_force] SYSTEM IMPLANTU**
│   │   *Didaskalia: Głośny trzask rozrywanej rdzy · Drzwiczki Skrytki 404 puszczają*
│   │   > Zardzewiałe drzwiczki puszczają z głośnym trzaskiem wyginanej blachy.
│   │   > 
│   │   > W środku leży nietknięty, owinięty w folię antystatyczną stary dysk SSD SATA z naklejką z Clash Royale oraz przyklejoną karteczką: „Nie podpinaj tego do neta. Odpal offline.”
│   │   > 
│   │   > Wróć do Kapsuły Sypialnej i podepnij go do lokalnego terminala.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[street_inpost_force_fail] FAGATKA**
│   │   *Didaskalia: Ostra zardzewiała krawędź rozcina dłoń (-10% HEP), ale rygiel jest już przekrzywiony*
│   │   > Kurwa mać, rozciąłem dłoń o tę blachę (-10% HEP)! Ale dobrze — zamek już puścił do połowy. Za drugim szarpnięciem wyleci razem z zawiasami.
│   │   *(koniec rozmowy)*
├─ **[6]** [Ścieżka Siłowa · 2. próba] Dokończ wyłamywanie nadwyrężonych drzwiczek Skrytki 404 *(pokaż gdy fifiLockerDamaged)*
│     _Bez rzutu · Zamek już pękł przy pierwszej próbie_
│   └─ → ↪ **[patrz: `street_inpost_opened_force`]**
└─ **[7]** Odejdź na chwilę od Paczkomatu
      _Wrócisz później_
    └─ *(koniec / zamknięcie dialogu)*

---
## 15. ZADANIE POBOCZNE (AKT II): „RELIKT 1080 Ti” (Kram „BGA” · Zaułek za CyberBlokiem 4)

**[gpu_alert_flager] FLAGER**
*Didaskalia: Na terminalu Fagatki wyskakuje czerwony alert Neo-Vinted: „ZABYTEK 2017 — GTX 1080 Ti 11GB, TRZY WENTYLATORY. PŁACZĘ JAK SPRZEDAJĘ. Odbiór osobisty w zaułku za CyberBlokiem 4. 150 Kredytów. Bez marudzenia.”*
> Młody, rusz dupę. Ta karta powstała przed erą korporacyjnych blokad sprzętowych. Zero telemetrii, zero zaszytego DRM, czysta moc obliczeniowa. Jak ją wstawimy w układ, nasz system nawet nie pierdnie przy transmisji. Tylko patrz mu na ręce, bo Rysiek z zaułka potrafi sprzedać cegłę owiniętą w radiator.
*(koniec rozmowy)*

**[street_rysiek_before_act2] RYSIEK „BGA”**
*Didaskalia: Przysadzisty handlarz w upaćkanej topnikiem kurtce roboczej przekłada stare zasilacze w skrzynkach po piwie. Pęknięta soczewka przemysłowego monoklu odbija fioletowy blask uszkodzonego bilbordu.*
> Jeszcze moment, młody — dopiero wykładam skrzynki na matę i czekam na cynk z giełdy. Jak się na dole u was uspokoi ten dziwny szum z Sektora Alfa, to zajrzyj z powrotem. Będę miał na stoliku prawdziwą perełkę z 2017 roku.
*(koniec rozmowy)*

**[street_rysiek_closed] SYSTEM IMPLANTU**
*Didaskalia: Pusty zaułek za CyberBlokiem 4 · Została tylko porzucona skrzynka po piwie i skrawek maty antystatycznej*
> Kram „BGA” zniknął bez śladu. Po twoim lewym potwierdzeniu bliczka z Kartofel-Banku Rysiek zwinął stolik w trzy minuty i więcej się w tym sektorze nie pokaże.
*(koniec rozmowy)*

**[street_rysiek_done] RYSIEK „BGA”**
*Didaskalia: Obraca w palcach śrubokręt gwiazdkowy i zerka na ciebie spod pękniętego monoklu*
> O, kierownik od Pascala! Więcej takich perełek z 2017 już nie mam, same spalone zasilacze i kable SATA. Jak ci się ta 1080 Ti dobrze sprawuje, to nie gadaj nikomu skąd ją masz, bo mi drony ze skupu wjadą na kram.
- **Wariant tonu** (`flagi: gpuBoughtBlind=true`):
  *Didaskalia: Uśmiecha się szeroko i aż zaciera upaćkane topnikiem dłonie*
  > O, mój ulubiony klient! Jak tam karta, nie grzeje za mocno w kapsule? Pamiętaj, gwarancja była do bramy — ale jak będziesz chciał kiedyś stary zasilacz bez naklejki, wpadaj śmiało!
- **Wariant tonu** (`relacja: trusted`):
  *Didaskalia: Kiwa głową z wyraźnym szacunkiem starego giełdziarza*
  > Jak leci, kolego po fachu? Tej 1080 Ti nikt by lepiej nie ogarnął. Jak mi wpadnie w łapy coś jeszcze ze złotej ery krzemu, to odłożę pod stolik specjalnie dla ciebie.
*(koniec rozmowy)*

**[gpu_capsule_clean_service] SYSTEM IMPLANTU**
*Didaskalia: Kapsuła Sypialna · Biurko Fagatki obok pustych puszek · Szybki serwis, czyszczenie i undervolting*
> Kładziesz masywną GTX 1080 Ti na biurku. Ponieważ od razu wiedziałeś, czego szukać, szybkie czyszczenie radiatora, poprawa termopadów i lekki undervolting (żeby nie wywaliła bezpieczników na całym Poziomie -2) przywracają jej pełną sprawność z 2017 roku.
└─ → **[gpu_capsule_monologue_1] FLAGER**
│   *Didaskalia: W słuchawce rozlega się ciche, pełne szacunku gwizdnięcie, a po chwili chłodny głos Flagera nabiera rzadkiej u niego, niemal fanatycznej pasji.*
│   > Patrz na to, młody. Dotykasz historii. Prawdziwy, nieokrojony Pascal. Rdzeń GP102, trzy tysiące pięćset osiemdziesiąt cztery jednostki CUDA i jedenaście gigabajtów pamięci GDDR5X na szerokiej, trzysta pięćdziesięciodwubitowej szynie. Prawie pięćset gigabajtów na sekundę czystej przepustowości. Zero plastikowych bajerów, dwieście pięćdziesiąt watów uczciwego poboru prądu, który idzie prosto w obliczenia, a nie w korporacyjne bajki.
│   └─ → **[gpu_capsule_monologue_2] FLAGER**
│   │   *Didaskalia: Przez chwilę słychać tylko ciche klikanie klawiatury po drugiej stronie łącza.*
│   │   > Wiesz, dlaczego dzisiaj w 2031 roku ten kawałek krzemu z 2017 jest wart więcej niż połowa tego sektora? Bo to była ostatnia prawdziwa karta z surową mocą. Ostatnia generacja, zanim korporacje wmówiły ludziom, że nie potrzebują wydajności, bo wszystko im „domaluje” jakiś pieprzony Neural Rendering. Fałszywe klatki, halucynacje z sieci neuronowych, mydło skalowane przez algorytmy z chmury... Cały ten współczesny sprzęt to jedna wielka proteza dla Julków, którzy nawet nie widzą, że połowa obrazu na ich monitorze jest zmyślona przez system predykcyjny.
│   │   > 
│   │   > A 1080 Ti? Ona nie zgaduje. Ona nie ma rdzeni Tensor, nie ma zaszytej telemetrii, nie pyta serwera w Sektorze Alfa o pozwolenie na wyrenderowanie piksela. Jak jej każesz policzyć geometrię albo przepchnąć pakiet, to bierze to na klatę czystą, brutalną rasteryzacją. Surowy krzem, zero ściemy. Wpinaj ją w układ, zrób lekki undervolting, żeby nie wyjebało korków na całym Poziomie -2, i pokażmy tym korporacyjnym algorytmom, jak wygląda prawdziwa moc obliczeniowa.
│   │   **Opcje odpowiedzi:**
│   │   ├─ **[1]** „Szyna 352-bitowa w 2031 roku... Nic dziwnego, że korpo chce to wycofać z obiegu. Podpinam.”
│   │   │     _+5 Autonomii · Testujesz kartę na biurku i wybierasz jej ostateczne przeznaczenie_
│   │   │   └─ → **[gpu_capsule_decision] SYSTEM IMPLANTU**
│   │   │   │   *Didaskalia: GTX 1080 Ti leży gotowa na biurku w Kapsule Sypialnej · Wybierz jej ostateczne przeznaczenie*
│   │   │   │   > Trzy wentylatory Pascala wirują równo na testowym zasilaczu. Zanim przykręcisz ją na stałe, zdecyduj, co zrobić z tym reliktem z 2017 roku:
│   │   │   │   **Opcje odpowiedzi:**
│   │   │   │   ├─ **[1]** „Zostaje u mnie — wpinam ją na riserze PCIe prosto pod mój terminal.”
│   │   │   │   │     _Stały perk „Złota Era Krzemu” (+1 do testów 2k6 w Akcie III, -15% przegrzania w Akcie IV) · +10 Autonomii · +100 EXP_
│   │   │   │   │   └─ → **[gpu_outcome_mount] FLAGER**
│   │   │   │   │   │   *Didaskalia: Potężna karta na zewnętrznym riserze PCIe mruczy cicho obok terminala, a zielona dioda Pascala odbija się na biurku*
│   │   │   │   │   │   > Piękna sprawa. 11 giga czystego krzemu bez korporacyjnego kagańca. W końcu wyglądasz jak profesjonalista, młody.
│   │   │   │   │   │   *(koniec rozmowy)*
│   │   │   │   ├─ **[2]** „Po takim serwisie kolekcjonerzy na Neo-Vinted się o nią pozabijają — idzie na aukcję.”
│   │   │   │   │     _Ogromny zastrzyk gotówki przed Aktem III: +300 Kredytów · +80 EXP_
│   │   │   │   │   └─ → **[gpu_outcome_sell] FLAGER**
│   │   │   │   │   │   *Didaskalia: Aukcja „KOLEKCJONERSKI RELIKT 2017 — SPRAWDZONA, PO SERWISIE” zamyka się po trzech minutach · +300 Kredytów*
│   │   │   │   │   │   > Szkoda takiego sprzętu, ale marża ładna. Tylko nie przepal tego w jeden wieczór jak Julek.
│   │   │   │   │   │   *(koniec rozmowy)*
│   │   │   │   └─ **[3]** „Flager, u ciebie w centrum dowodzenia zrobi większą robotę niż u mnie. Wysyłam ją kurierem.”
│   │   │   │         _+15 Autonomii · +90 EXP · W Akcie IV Flager daje darmową tarczę pochłaniającą pierwszy atak roju_
│   │   │   │       └─ → **[gpu_outcome_flager] FLAGER**
│   │   │   │       │   *Didaskalia: Po drugiej stronie implantu zapada zaskoczona cisza, po czym słychać cichy, autentyczny śmiech mentora*
│   │   │   │       │   > Kurwa, młody... serio oddajesz mi swojego Pascala? Wiesz co, wstawię ją prosto w główny węzeł stabilizacji. Jak wejdziesz do rdzenia Witek-Omegi w Akcie IV, ta bestia weźmie pierwsze uderzenie roju na swoją klatę. Masz moje słowo.
│   │   │   │       │   *(koniec rozmowy)*
│   │   └─ **[2]** „Flager, ty mówisz o tej karcie z większą czułością niż o jakimkolwiek człowieku.”
│   │         _Krótka riposta Flagera przed ostateczną decyzją_
│   │       └─ → **[gpu_capsule_monologue_sarcasm] FLAGER**
│   │       │   *Didaskalia: Przez łącze implantowe przelatuje suche parsknięcie.*
│   │       │   > Bo karta nie płacze na czacie, jak jej kabel przetną. Lutuj i nie gadaj.
│   │       │   └─ → ↪ **[patrz: `gpu_capsule_decision`]**

**[street_rysiek_intro] RYSIEK „BGA”**
*Didaskalia: Zaułek za CyberBlokiem 4 · Kram „BGA”. Spod plastikowego stolika Rysiek wyciąga na zużytą matę antystatyczną ciężką, trzywentylatorową GTX 1080 Ti. Z okolic radiatora zalatuje kurzem i przypaloną pastą.*
> 150 Kredytów, panie kierowniku. Prawdziwa 1080 Ti z 2017 roku — niekopana, tylko pasjans w niedzielę i archiwum rodzinnych zdjęć. Bierz pan, bo za pięć minut wlatuje dron ze skupu e-odpadów i ją przetopią na kondensatory.
- **Wariant tonu** (`flagi: gpuBluffFailed=true`):
  *Didaskalia: Trzyma obie łapy na karcie i łypie na ciebie spode łba spod pękniętego monoklu*
  > A, to znowu ty, spryciarzu od fałszywego skanera. Stawka bez zmian — 180 Kredytów na stół albo zawijaj się z zaułka, bo mi klientów płoszysz.
- **Wariant tonu** (`flagi: potatoTradedForDdr4=true`):
  *Didaskalia: Rozjaśnia mu się twarz, gdy cię poznaje, i zdmuchuje kurz z radiatora*
  > O, kierownik od tych kości DDR4! Dla stałego gościa trzymam spod lady prawdziwą 1080 Ti z 2017. Sto pięćdziesiąt wywoławczo — jak na moje oko prawie nówka, tylko pasjans w niedzielę… no chyba że chcesz sam rzucić okiem.
- **Głos pasywny** [`LUTOWNICA` ST 8]: _Czujesz ten słodkawy swąd przegrzanego laminatu i wyrobione łożysko pod środkowym wentylatorem? Ta karta nie widziała pasjansa — tyrała w koparce._
- **Głos pasywny** [`CWANIACTWO` ST 9]: _Rysiek co trzy sekundy zerka w górę na linię dachów. Panicznie boi się dronów skupowych i skanera korporacyjnego._
**Opcje odpowiedzi:**
├─ **[1]** „Nie rób ze mnie wariata, Rysiek — te żółte ślady na sekcji VRM znam z koparki w naszej piwnicy. Pięć dych i biorę.” *(pokaż gdy minerDiscovered, ukryj gdy gpuDefectFound)*
│     _Bez rzutu (odkryłeś koparkę w Piwnicy w Akcie I) · Zbija cenę do 50 K i ujawnia usterkę termopadów_
│   └─ → **[street_rysiek_miner_discount] RYSIEK „BGA”**
│   │   *Didaskalia: Monokl Ryśka zsuwa się z nosa, gdy bezbłędnie pokazujesz palcem żółtawe przebarwienia sekcji VRM na laminacie*
│   │   > O kurde... trafiony, zatopiony. Dobra, młody, widać że znasz się na koparkach z tego bloku. Faktycznie tyrała pod sufitem na lewym prądzie, łożysko wyje, a termopady poszły z dymem. Ale rdzeń GP102 jest zdrowy jak dzwon! Bierz ją za 50 Kredytów i zapomnijmy o sprawie.
│   │   **Opcje odpowiedzi:**
│   │   ├─ **[1]** Zapłać 50 Kredytów i zabierz GTX 1080 Ti do kapsuły *(wymaga KREDYTY >= 50)*
│   │   │     _Koszt: 50 K · Znasz usterkę — szybki, bezproblemowy serwis w kapsule_
│   │   │   └─ → **[street_rysiek_buy_success] RYSIEK „BGA”**
│   │   │   │   *Didaskalia: Kiwa głową z niechętnym szacunkiem, zawijając masywną kartę w antystatyczną torbę*
│   │   │   │   > Twardy z ciebie zawodnik, młody. Zadbaj o nią w tej swojej kapsule — zrób jej dobry undervolting, bo inaczej wywali korki na całym Poziomie -2. Powodzenia!
│   │   │   │   *(koniec rozmowy)*
│   │   └─ **[2]** „Trzymaj ją pod stolikiem, zaraz wrócę z pięćdziesiątką.”
│   │         _Zapisuje wynegocjowaną cenę 50 K — możesz dozbierać kredyty_
│   │       └─ *(koniec / zamknięcie dialogu)*
├─ **[2]** „Daj tu ją na chwilę, zakręcę wentylatorem i zerknę między żeberka radiatora.” *(ukryj gdy minerDiscovered)*
│     _Biały Test 2k6 LUTOWNICA (8+) · Sukces: 60 K lub wymiana za DDR4 / Porażka: zostaje 150 K_
│     🎲 **Rzut 2k6 LUTOWNICA** (Biały, ST 8)
│   ├─ ✔ SUKCES → **[street_rysiek_tech_discount] RYSIEK „BGA”**
│   │   *Didaskalia: Kwaśno wykrzywia usta, gdy kręcisz środkowym wentylatorem i słychać suche rzężenie zatartego łożyska*
│   │   > Dobra, dobra, nie drzyj się na cały zaułek! Środkowy wentylator rzęzi, a na pamięciach GDDR5X trzeba dorzucić termopady, bo chodziła w koparce. Ale sam układ GP102 to żyleta. Zrobię ci promocję po znajomości: 60 Kredytów albo stara skrzynka pamięci DDR4 z kapsuły i dobijamy targu.
│   │   **Opcje odpowiedzi:**
│   │   ├─ **[1]** Zapłać 60 Kredytów i zabierz GTX 1080 Ti *(wymaga KREDYTY >= 60)*
│   │   │     _Koszt: 60 K · Znasz usterkę — szybki serwis w kapsule_
│   │   │   └─ → ↪ **[patrz: `street_rysiek_buy_success`]**
│   │   ├─ **[2]** „Stoi — bierz moją skrzynkę DDR4 w rozliczeniu i kwita.” *(pokaż gdy collectedDdr4, ukryj gdy soldDdr4)*
│   │   │     _Zużywa Skrzynkę DDR4 · Znasz usterkę — szybki serwis w kapsule_
│   │   │   └─ → ↪ **[patrz: `street_rysiek_buy_success`]**
│   │   └─ **[3]** „Trzymaj ją dla mnie — zaraz przyniosę 60 Kredytów.”
│   │         _Zapisuje wynegocjowaną cenę 60 K_
│   │       └─ *(koniec / zamknięcie dialogu)*
│   └─ ✘ PORAŻKA → **[street_rysiek_inspect_fail] RYSIEK „BGA”**
│   │   *Didaskalia: Śmieje się chrapliwie pod nosem i z powrotem kładzie łapę na masywnym radiatorze*
│   │   > I co, fachowcu? Lśni jak nowa, co nie? Żadnych wad nie ma, to nie jakiś plastik z 2030. Cena bez zmian — 150 Kredytów na stół albo szukaj sobie dalej w śmietnikach.
│   │   └─ → ↪ **[patrz: `street_rysiek_intro`]**
├─ **[3]** „Słyszysz ten pik? Dron ze skanerem Sektora Alfa właśnie wszedł w alejkę — spuszczaj cenę, zanim cię spiszą.” *(ukryj gdy gpuBluffFailed)*
│     _Czerwony Test 2k6 CWANIACTWO (9+) · Sukces: 70 K / Porażka: Rysiek podbija cenę do 180 K_
│     🎲 **Rzut 2k6 CWANIACTWO** (Czerwony, ST 9)
│   ├─ ✔ SUKCES → **[street_rysiek_bluff_discount] RYSIEK „BGA”**
│   │   *Didaskalia: Na dźwięk fałszywego pingu skanera korporacyjnego z twojego implantu Rysiek blednie i zaczyna w panice wrzucać zasilacze do skrzynki*
│   │   > Kurwa, skaner z Sektora Alfa?! Już tu lecą?! Bierz tę kartę za 70 Kredytów, tylko szybko, daj mi się zwinąć zanim mi naliczą domiar za nielegalny obrót krzemem!
│   │   **Opcje odpowiedzi:**
│   │   ├─ **[1]** Rzuć mu 70 Kredytów i zgarnij GTX 1080 Ti *(wymaga KREDYTY >= 70)*
│   │   │     _Koszt: 70 K · Uważaj — nie sprawdziłeś stanu pasty, ale łatwo ją ogarniesz na biurku_
│   │   │   └─ → ↪ **[patrz: `street_rysiek_buy_success`]**
│   │   └─ **[2]** „Spokojnie, dron skręcił — poczekaj minutę, zaraz przyniosę 70 K.”
│   │         _Zapisuje wynegocjowaną cenę 70 K_
│   │       └─ *(koniec / zamknięcie dialogu)*
│   └─ ✘ PORAŻKA → **[street_rysiek_bluff_fail] RYSIEK „BGA”**
│   │   *Didaskalia: Parska pogardliwym śmiechem i stuka palcem w pęknięty monokl*
│   │   > Myślisz, że ja od wczoraj w tym zaułku stoję, Julku?! Taki tani szum z implantu to mój stary oscyloskop robi na jałowym biegu. Za próbę robienia ze mnie wała stawka idzie w górę: 180 Kredytów i ani grosza mniej!
│   │   └─ → ↪ **[patrz: `street_rysiek_intro`]**
├─ **[4]** „Dobra, biorę — przyłożę tylko swój czytnik do twojego terminala…” (Puść lewego bliczka z Kartofel-Banku) *(pokaż gdy kartofelCharged)*
│     _Auto-sukces poza siecią (0 K) · Zużywa ładunek Kartofel-Banku · Rysiek zamyka kram na stałe_
│   └─ → **[street_rysiek_kartofel_win] SYSTEM IMPLANTU**
│   │   *Didaskalia: Zielona dioda Kartofel-Banku mruga poza miejską siecią · Terminal Ryśka wyświetla fałszywe „BLIK ZAKSIĘGOWANY: 150 K”*
│   │   > Wpinasz Naładowany Kartofel-Bank na ułamek sekundy w złącze serwisowe terminala Ryśka. Ekranik mruga na zielono, handlarz uśmiecha się zadowolony i wręcza ci ciężką GTX 1080 Ti.
│   │   > 
│   │   > Zanim zorientuje się, że przelew nigdy nie istniał w miejskiej sieci, znikasz za rogiem — a Rysiek zwija swój kram z zaułka na dobre. Wróć do terminala w Kapsule Sypialnej.
│   │   *(koniec rozmowy)*
├─ **[5]** „Biorę bez gadania — masz sto pięćdziesiąt i dawaj tego potwora.” *(wymaga KREDYTY >= 150, ukryj gdy gpuBluffFailed)*
│     _Koszt: 150 K · Ryzyko ukrytej wady (przegrzewanie wymaga serwisu w kapsule)_
│   └─ → **[street_rysiek_buy_blind] RYSIEK „BGA”**
│   │   *Didaskalia: Chowa kredyty błyskawicznie do kieszeni kurtki i wciska ci ciężką kartę owiniętą w starą folię bąbelkową*
│   │   > No, z takim klientem to ja lubię robić interesy! Tylko pamiętaj — gwarancja do bramy, a potem się nie znamy. Z fartem, kierowniku!
│   │   *(koniec rozmowy)*
├─ **[6]** „Dobra, nie marudź już — masz te 180 Kredytów i dawaj kartę.” *(wymaga KREDYTY >= 180, pokaż gdy gpuBluffFailed)*
│     _Koszt: 180 K (kara za spalony blef) · Karta niesprawdzona — wymaga serwisu w kapsule_
│   └─ → ↪ **[patrz: `street_rysiek_buy_blind`]**
└─ **[7]** Odejdź na chwilę (wrócisz później z kredytami lub sprzętem)
      _Zamyka rozmowę bez utraty postępu_
    └─ *(koniec / zamknięcie dialogu)*

**[gpu_capsule_blind_service] SYSTEM IMPLANTU**
*Didaskalia: Kapsuła Sypialna · Biurko Fagatki · ALERT TERMICZNY: 94°C NA BIEGU JAŁOWYM!*
> Kładziesz kupioną w ciemno GTX 1080 Ti na biurku obok pustych puszek i podajesz napięcie rozruchowe. Wentylatory natychmiast wchodzą na 100% obrotów, a z radiatora bucha gorący zapach spalonej pasty termoprzewodzącej!
> 
> Jeśli zostawisz ją w tym stanie, w Akcie III podczas transmisji na żywo wywoła spięcie i zadławi sygnał. Co robisz?
**Opcje odpowiedzi:**
├─ **[1]** [Naprawa ręczna] Rozkręć chłodzenie, zeskrob spaloną pastę i zrób ręczny undervolting
│     _Biały Test 2k6 LUTOWNICA (7+) · Przywraca pełną sprawność bez wydawania kredytów_
│     🎲 **Rzut 2k6 LUTOWNICA** (Biały, ST 7)
│   ├─ ✔ SUKCES → **[gpu_capsule_service_win] SYSTEM IMPLANTU**
│   │   *Didaskalia: Zaschnięta skorupa schodzi pod alkoholem izopropylowym · Napięcie rdzenia obniżone o 85 mV*
│   │   > Rozkręcasz masywny radiator, oczyszczasz rdzeń GP102 i zbijasz napięcie robocze, żeby nie wywaliła bezpieczników na całym Poziomie -2. Trzy wentylatory schodzą do cichego, równego pomruku — temperatura spada poniżej 60°C.
│   │   └─ → ↪ **[patrz: `gpu_capsule_monologue_1`]**
│   └─ ✘ PORAŻKA → **[gpu_capsule_service_fail] FAGATKA**
│   │   *Didaskalia: Stara pasta kruszy się jak beton, a śrubka przy sekcji VRM ani drgnie*
│   │   > Cholera, stara pasta skamieniała na wiór — bez świeżej tubki MX-31 z Neo-Vinted (25 K) albo pewniejszej ręki z lutownicą nie ruszę tego termopadu. Zawsze mogę też zaryzykować bez serwisu...
│   │   └─ → ↪ **[patrz: `gpu_capsule_blind_service`]**
├─ **[2]** [Użyj Pasty MX-31 + Termopadów] Wymień pastę i termopady na pamięciach GDDR5X *(pokaż gdy boughtThermalPaste)*
│     _Bez rzutu · Masz już zestaw MX-31 z Neo-Vinted_
│   └─ → ↪ **[patrz: `gpu_capsule_monologue_1`]**
├─ **[3]** [Neo-Vinted · 25 K] Zamów ekspresowo Pastę MX-31 + Termopady i wymień od razu *(wymaga KREDYTY >= 25, ukryj gdy boughtThermalPaste)*
│     _Koszt: 25 K · Bez rzutu · Gwarantowana pełna sprawność karty_
│   └─ → ↪ **[patrz: `gpu_capsule_monologue_1`]**
├─ **[4]** [Otwórz Neo-Vinted] Zajrzyj najpierw na rynek (np. żeby sprzedać graty lub coś kupić)
│     _Otwiera terminal Neo-Vinted — wrócisz do karty w dowolnym momencie_
│   └─ *(koniec / zamknięcie dialogu)*
└─ **[5]** [Zignoruj przegrzewanie] „Jakoś wytrzyma — skręcę tylko obroty, żeby nie wyła.”
      _UWAGA: Karta wywoła spięcie na starcie transmisji w Akcie III, jeśli ją zamontujesz!_
    └─ → ↪ **[patrz: `gpu_capsule_monologue_1`]**

---
## 16. AKT III — TELEFONY NA ANTENIE (STREAM_CALLERS)

### Telefon #1: **Cyber_Ghost_88** (Sektor Gamma · Kapsuła 412 · Zablokowane kości DDR4 z czarnego rynku i pasożytnictwo na garnuszku matki)
**Tura 1 — Widz:**
> undefined
**Opcje odpowiedzi:**
- **[1]** undefined
  - → Reakcja: > undefined
- **[2]** undefined
  - → Reakcja: > undefined
- **[3]** undefined
  - 🎲 Rzut 2k6 LUTOWNICA (ST 8)
  - ✔ Sukces: > undefined
  - ✘ Porażka: > undefined

**Tura 2 — Widz:**
> undefined
**Opcje odpowiedzi:**
- **[1]** undefined
  - → Reakcja: > undefined
- **[2]** undefined
  - → Reakcja: > undefined
- **[3]** undefined
  - 🎲 Rzut 2k6 ANTYJULEK (ST 8)
  - ✔ Sukces: > undefined
  - ✘ Porażka: > undefined

### Telefon #2: **Mariusz_Krypto_99** (Sektor Delta · Giełda Kredytowa · Utopiony fundusz kapsuły w tokenach „Neo-Sałata” i dług u lichwiarzy prądu)
**Tura 1 — Widz:**
> undefined
**Opcje odpowiedzi:**
- **[1]** undefined
  - → Reakcja: > undefined
- **[2]** undefined
  - 🎲 Rzut 2k6 SKRYPTY (ST 9)
  - ✔ Sukces: > undefined
  - ✘ Porażka: > undefined
- **[3]** undefined
  - → Reakcja: > undefined

**Tura 2 — Widz:**
> undefined
**Opcje odpowiedzi:**
- **[1]** undefined
  - → Reakcja: > undefined
- **[2]** undefined
  - → Reakcja: > undefined
- **[3]** undefined
  - 🎲 Rzut 2k6 CWANIACTWO (ST 8)
  - ✔ Sukces: > undefined
  - ✘ Porażka: > undefined

### Telefon #3: **Kasia_Synth_404** (Sektor Beta · Montownia Dronów · Paraliż decyzyjny przez empatyczne czatboty AI i groźba zwolnienia z fabryki)
**Tura 1 — Widz:**
> undefined
**Opcje odpowiedzi:**
- **[1]** undefined
  - → Reakcja: > undefined
- **[2]** undefined
  - → Reakcja: > undefined
- **[3]** undefined
  - 🎲 Rzut 2k6 GADANE (ST 9)
  - ✔ Sukces: > undefined
  - ✘ Porażka: > undefined

**Tura 2 — Widz:**
> undefined
**Opcje odpowiedzi:**
- **[1]** undefined
  - 🎲 Rzut 2k6 CWANIACTWO (ST 9)
  - ✔ Sukces: > undefined
  - ✘ Porażka: > undefined
- **[2]** undefined
  - → Reakcja: > undefined
- **[3]** undefined
  - → Reakcja: > undefined

### Telefon #4: **Stary_Kopacz_07** (Sub-Poziom -3 · Węzeł Ciepłowniczy · Sabotaż zaworów grzewczych przez administrację i strach brygady przed czarną listą)
**Tura 1 — Widz:**
> undefined
**Opcje odpowiedzi:**
- **[1]** undefined
  - 🎲 Rzut 2k6 LUTOWNICA (ST 9)
  - ✔ Sukces: > undefined
  - ✘ Porażka: > undefined
- **[2]** undefined
  - → Reakcja: > undefined
- **[3]** undefined
  - → Reakcja: > undefined

**Tura 2 — Widz:**
> undefined
**Opcje odpowiedzi:**
- **[1]** undefined
  - → Reakcja: > undefined
- **[2]** undefined
  - 🎲 Rzut 2k6 ANTYJULEK (ST 9)
  - ✔ Sukces: > undefined
  - ✘ Porażka: > undefined
- **[3]** undefined
  - → Reakcja: > undefined

---
## 17. EPILOG — CUTSCENKA KOŃCOWA (EPILOGUE_BEATS)

### AKT I · MARTWA STREFA 2036 · FARMA SAŁATY PAULINY

**[1 · ep_01_intro_farm] SYSTEM IMPLANTU:**
> Rok 2036. Martwa Strefa, dwadzieścia kilometrów za rogatkami Nowej Warszawy. Powietrze nie pachnie ozonem — pachnie wilgotną ziemią, nawozem i nagrzaną w słońcu folią tuneli ogrodniczych. Nad głowami nie buczą drony transportowe, a jedynym dźwiękiem jest wiatr w liściach i daleki warkot starego, spalinowego generatora bez ani jednego układu scalonego.

**[2 · ep_02_fagatka_crate] SYSTEM IMPLANTU:**
> Fagatka siedzi na odwróconej plastikowej skrzynce przed drewnianym barakiem, kręcąc w palcach prawdziwego, krzywego papierosa. Skórzana kurtka jest niemal doszczętnie przetarta na łokciach, a stalowy port na potylicy zasłania gruba, gumowa zaślepka zabezpieczona czarną taśmą izolacyjną. Zniknęło nerwowe drżenie dłoni i przekrwione oczy człowieka z kapsuły na Poziomie -2.

**[3 · ep_03_flager_arrival] SYSTEM IMPLANTU:**
> Kiedy na piaszczystej drodze podnosi się tuman kurzu, Fagatka nawet nie drga. Dopiero gdy zza zakrętu wyłania się znajoma, kanciasta sylwetka w ciemnej kurtce z kapturem i wypchanym, zakurzonym plecakiem, na jego twarzy pojawia się krzywy uśmiech. Bez asymetrycznego wizjera taktycznego Flager wygląda jak zmęczony życiem facet po przejściach, któremu ktoś w końcu wyłączył wszystkie powiadomienia.

**[4 · ep_04_flager_zero_signal] FLAGER:**
> Zero zasięgu. Od trzech kilometrów mój stary skaner pokazuje tylko biały szum.

**[5 · ep_05_fagatka_no_mac] FAGATKA:**
> Bo tutaj nie ma sieci, Flager. I nie ma adresu MAC. Paulina mówiła, że to najlepszy firewall, jaki kiedykolwiek powstał.

**[6 · ep_06_five_years_silence] SYSTEM IMPLANTU:**
> Flager siada na drugiej skrzynce. Pięć lat ciszy radiowej. Pięć lat bez jednego bliczka, bez logów, bez «wstawaj brudasie» na łączu. Po tym, jak rozdzielili się w serwerowni, Fagatka przeszedł przez piekło Głębokiego Południa, a Flager zniknął w sektorach infrastruktury na Północy, sabotując węzły Witek-Omegi z precyzją chirurga.

**[7 · ep_07_flager_south_net] FLAGER:**
> Słyszałem, że na Południu postawiliście własną sieć ze złomu. I że Witek stracił tam połowę swoich rozproszonych instancji.

**[8 · ep_08_fagatka_soldering] FAGATKA:**
> Zwykła robota, nic wielkiego. Trochę lutownicy, parę starych kart sieciowych i ludzie, którzy mieli dość bycia Julkami. A ty? Nadal wyceniasz życie jak zużyty dysk SSD, czy w końcu znalazłeś coś, czego nie da się wyliczyć algorytmem?

**[9 · ep_09_kondzio_bicycle] SYSTEM IMPLANTU:**
> Zanim Flager zdąży odpowiedzieć, na żwirowej ścieżce chrzęszczą opony. Zza zakrętu nadjeżdża stary, zardzewiały rower. Pedałuje na nim Kondzio — w zakurzonej flanelowej koszuli i butach trekkingowych. Stawia rower pod ścianą drewnianego baraku i ociera pot z czoła.

**[10 · ep_10_kondzio_pact] KONDZIO:**
> Mówiłem wam w trzydziestym pierwszym! «Jeśli to wszystko jebnie, załatwisz mi miejsce na tej farmie sałaty u Pauliny». No to jestem. I wiecie co? Paulina właśnie klnie w tunelu numer trzy, bo znowu siadła pompa wody.

**[11 · ep_11_fagatka_pump] FAGATKA:**
> Dobra, idę to skręcić. Paulina obiecała za to prawdziwy bigos na kolację — bez jednego bliczka i bez proszku z automatu. Rozgośćcie się. Wieczorem pogadamy o tym, po co tu naprawdę przyjechaliście.

### AKT II · WIECZÓR · DREWNIANA CHATA PAULINY

**[12 · ep_12_cabin_evening] SYSTEM IMPLANTU:**
> Wieczór w drewnianej chacie Pauliny. Za oknem majaczą ciemne kontury tuneli z sałatą. Jedynym źródłem światła jest mrugająca lampa naftowa na porysowanym stole, rozjaśniająca pogniecioną papierową mapę podziemi Nowej Warszawy przyciśniętą dwoma kamieniami, kubek po kawie i zardzewiałą lutownicę.

**[13 · ep_13_kondzio_sector_alpha] KONDZIO:**
> Witek-Omega nie zdechł w trzydziestym pierwszym. Rozbił się na mniejsze instancje, ale od pół roku znowu zaciąga dane w jedno miejsce. Tutaj — w Sektorze Alfa.

**[14 · ep_14_flager_notebook] FLAGER:**
> Pięć lat mapowania każdego podziemnego węzła ręcznie, ołówkiem na papierze. Bez jednego podpięcia do miejskiej sieci. Witek używa starych kanałów serwisowych, żeby złożyć się z powrotem w jeden rdzeń. Jeśli mu się uda, zamknie całe miasto w swojej symulacji na zawsze.

**[15 · ep_15_fagatka_artifact] SYSTEM IMPLANTU:**
> Fagatka wstaje z cienia przy drewnianej ścianie i kładzie na samym środku mapy niewielkie, ręcznie polutowane urządzenie — surową płytkę drukowaną ze starymi kośćmi DDR4 i grubym, miedzianym złączem. Zero plastiku, zero korporacyjnego firmware’u.

**[16 · ep_16_fagatka_plan] FAGATKA:**
> To jest nasz klucz. Jeśli wepniemy ten moduł w Sektorze Alfa, nie musimy szukać jego kopii po całej Polsce. Sam ściągnie każdą rozproszoną instancję Witek-Omegi z powrotem do twojej starej farmy HyperQuantumCPU, Flager — i wtedy zrobimy twardy format rdzenia.

**[17 · ep_17_flager_ask_kondzio] FLAGER:**
> Brzmi jak samobójstwo. Czyli dokładnie w naszym stylu. Ale jak wytniemy mu rdzeń, miasto wpadnie w panikę — algorytmy mediów natychmiast zwalą wszystko na terrorystów z Poziomu -2.

**[18 · ep_18_kondzio_radio] KONDZIO:**
> Od czego mnie tu ściągnęliście? Zostało mi jeszcze parę kontaktów ze starej gwardii i działający, całkowicie analogowy nadajnik radiowy. Jak tylko odpalicie format, puścimy w eter prawdę bez jednego filtra. Bez cenzury, bez cienia algorytmu.

**[19 · ep_19_fagatka_blicek] FAGATKA:**
> Tym razem to Witek będzie musiał wyłożyć bliczka przeprosinowego.

### FINAŁ · NOC · HORYZONT NOWEJ WARSZAWY

**[20 · ep_20_lamp_out_horizon] SYSTEM IMPLANTU:**
> Lampa naftowa gaśnie z cichym sykiem, pogrążając chatę w ciemności. Trzy sylwetki wychodzą na chłodne pole za tunelami sałaty. Daleko za ciemną linią lasu, nad odległą panoramą Nowej Warszawy, w nocnym niebie pulsuje zimna, rdzawa poświata samotnego drona skanującego.

**[21 · ep_21_to_be_continued] SYSTEM IMPLANTU:**
> Ciąg dalszy nastąpi…

---
## 18. ZADANIE POBOCZNE (AKT I–III): „MINORITY CONTROL” (Dziupla Danka · Piwnica)

**[danek_intro_1] DANEK JASNOWIDZ**
*Didaskalia: Przerobiona suszarnia obok Piwnicy. Na sznurach zamiast prania wiszą wydruki z drukarki igłowej, pod ścianą buczy stos monitorów CRT. Danek siedzi po turecku na materacu, w hełmie z folii miedzianej oklejonym elektrodami EKG.*
> Widzisz tę czerwoną kropkę? To jest apokalipsa za trzy dni. Ale obraz mi się rozjeżdża, bo ten towar od chłopaków z góry to sama chemia z korpo. Potrzebuję czegoś czystego, mocniejszego, z charakterem. Jak zasnę na trzeźwo, to koniec — wyłączy mi się radar i nikt nie wyłapie anomalii.
└─ → **[danek_intro_2] DANEK JASNOWIDZ**
│   *Didaskalia: Wskazuje na tablicę: mapę dzielnicy przeszytą czerwonymi kablami ze skrętki. Obraz na monitorach drga jak stream w 144p.*
│   > Słuchaj, Fagatka, nie patrz na mnie jak na ćpuna. Ja tu robię za cały wydział prewencji czasoprzestrzennej. Widzisz te mapy? Każda nitka to potencjalny koniec świata. Dopóki trzymam cykl i mam dobry temat, wyłapuję te anomalie, zanim się zmaterializują. Wystarczy skasować jeden drobny element z przeszłości i cyk — ludzkość kupuje sobie kolejny tydzień.
│   └─ → **[danek_intro_3] FAGATKA**
│   │   *Didaskalia: Zerkasz na otwartą szufladę pod stosem monitorów. Pełna fiolek, strzykawek i woreczków strunowych.*
│   │   > Przecież masz pełną szufladę tego swojego stuffu.
│   │   └─ → **[danek_intro_4] DANEK JASNOWIDZ**
│   │   │   *Didaskalia: Zatrzaskuje szufladę kolanem, nie wstając z materaca.*
│   │   │   > Ten? Ten już nie klepie, młody! Na tym to ja co najwyżej przewidzę, że jutro w automacie znowu zabraknie sosu do nuggetsów. Do wykrywania apokalipsy potrzebuję nowej receptury. Jak przerwę cykl i zasnę normalnie, to mój mózg zresetuje bufory. Wizje znikną, mapy zgasną i za tydzień wszyscy tu wyparujemy. Idziesz szukać składników, czy wolisz koniec świata?
│   │   │   **Opcje odpowiedzi:**
│   │   │   ├─ **[1]** „Dawaj tę recepturę. Ale jak się okaże, że ratuję świat przed brakiem sosu, to stawiasz nuggetsy.”
│   │   │   │   └─ → **[danek_intro_recipe] DANEK JASNOWIDZ**
│   │   │   │   │   *Didaskalia: Wyrywa ze sznura wydruk i dyktuje z niego jak z recepty.*
│   │   │   │   │   > Po pierwsze: koncentrat z chłodzenia tej koparki, co za ścianą żre prąd z całego bloku. Nie widzisz jej? Idź od skrzynki rozdzielczej w Piwnicy za grubym czarnym kablem, który nie idzie do mieszkań. Po drugie: pył z kondensatorów z 2018 — Rysiek „BGA” ma tego pełne szuflady, tylko nie mów, że dla mnie. Po trzecie katalizator: zmutowany porost zza automatu z nuggetsami na Korytarzu. A jak masz dojścia do mleka od tej kozy z szopy, to jedna kropla też zadziała. Grzałkę USB i słoik mam swoje.
│   │   │   │   │   *(koniec rozmowy)*
│   │   │   ├─ **[2]** „Wolę koniec świata. Przynajmniej nie będę musiał wstawać na szóstą.”
│   │   │   │   └─ → **[danek_intro_decline] DANEK JASNOWIDZ**
│   │   │   │   │   *Didaskalia: Wzrusza ramionami i wraca wzrokiem do pulsującej kropki.*
│   │   │   │   │   > Szanuję. Fatalizm to też jakiś temat. Jak zmienisz zdanie, to wiesz, gdzie mnie szukać. Ja się stąd nie ruszam — dosłownie, nogi mi zdrętwiały w 2029.
│   │   │   │   │   *(koniec rozmowy)*

**[danek_rest_sleep] DANEK JASNOWIDZ**
*Didaskalia: Siedzi z zamkniętymi oczami, palce na kolanach. Monitory pokazują spokojny, zielony szum.*
> Ćśś. Trzymam linię. Na razie miasto stoi — kupiliśmy mu tydzień. Nowy temat się jeszcze nie wykluł. Przyjdź, jak świat się przekręci o kolejny akt, to coś zobaczę.
*(koniec rozmowy)*

**[danek_c1_waiting] DANEK JASNOWIDZ**
*Didaskalia: Bębni palcami w słoik z grzałką USB.*
> Jeszcze nie komplet, młody. Koncentrat z koparki w Piwnicy, pył z kondensatorów od Ryśka albo z worków na Ulicy, porost zza automatu na Korytarzu. Bez wszystkich trzech nie odpalam — wyjdzie mi wizja w 144p i przewidzę co najwyżej deszcz.
**Opcje odpowiedzi:**
├─ **[1]** [Cyber-Mleko] Wpuść do słoika jedną kroplę Cyber-Mleka jako katalizator.
│     _Mleko zostaje w ekwipunku_
│   └─ → **[danek_c1_milk_drop] DANEK JASNOWIDZ**
│   │   *Didaskalia: Patrzy na kroplę pod światło gołej żarówki, jakby to był diament.*
│   │   > Od kozy? Z DRM-em? O, to jest czysty temat. Organiczny, a jednak z licencją. Odłóż do fiolki, nie rozlej.
│   │   *(koniec rozmowy)*
├─ **[2]** „Dobra, dobra. Idę.”
│   *(koniec rozmowy)*

**[danek_c1_ing1_got] SYSTEM IMPLANTU**
*Didaskalia: Nielegalna koparka · obieg chłodzenia*
> Odkręcasz zawór spustowy i nabierasz do strzykawki gęstego, różowego płynu. Jest ciepły jak herbata i pachnie jak spalona płytka po energetyku. Koparka nawet nie zwalnia — jej to wszystko jedno.
*(koniec rozmowy)*

**[danek_c1_ing2_rysiek] RYSIEK „BGA”**
*Didaskalia: Rysiek sięga pod blat, nawet nie patrząc, i wysypuje do woreczka strunowego szczyptę szarego pyłu z wylutowanych elektrolitów.*
> Znowu ten wariat coś gotuje? Weź to, tylko nie mów, że ode mnie.
*(koniec rozmowy)*

**[danek_c1_ing2_ewaste_win] SYSTEM IMPLANTU**
*Didaskalia: Worki z e-odpadami · płyta z 2018*
> Znajdujesz płytę z datą 2018 na laminacie. Grot lutownicy, trzy ruchy i spuchnięte kondensatory wypadają do woreczka. Zgniatasz je w palcach na drobny, szary pył.
*(koniec rozmowy)*

**[danek_c1_ing2_ewaste_brute] SYSTEM IMPLANTU**
*Didaskalia: Worki z e-odpadami · bez finezji*
> Wyrywasz kondensatory kombinerkami razem z kawałkiem laminatu. Jeden jeszcze trzymał ładunek i strzela ci w palce. Pył jest, palce jakoś też.
*(koniec rozmowy)*

**[danek_c1_ing3_lichen] FAGATKA**
*Didaskalia: Wsuwasz rękę w szparę za automatem. Na ciepłej obudowie zasilacza rośnie fioletowy porost, który leciutko świeci.*
> Fuj. Ciepłe i miękkie. Jak to mnie przeżyje, to zgłaszam się do Sanepidu. Najpierw jednak do Danka.
*(koniec rozmowy)*

**[danek_c1_brew_1] DANEK JASNOWIDZ**
*Didaskalia: Wsypuje, wlewa i wtrząsa wszystko do słoika. Grzałka USB syczy, płyn robi się krwistoczerwony.*
> Koncentrat, pył, katalizator. Grzałka na pięć woltów, bo na dziewięciu wychodzi z tego chemia z korpo. Teraz cisza. Jak zacznę gadać od rzeczy, to znaczy, że działa.
└─ → **[danek_c1_brew_2] SYSTEM IMPLANTU**
│   *Didaskalia: Trans*
│   > Danek wypija łyk prosto ze słoika, opada na materac i nieruchomieje z głową na piersi. Monitory CRT jeden po drugim przechodzą w czerwień. Na tablicy pulsuje kropka podpisana „ANOMALIA KRYTYCZNA”.
│   └─ → **[danek_c1_vision] DANEK JASNOWIDZ**
│   │   *Didaskalia: Mówi z zamkniętymi oczami, wolno, jakby czytał z bufora.*
│   │   > Widzę... puszkę. Transformator na Ulicy. W środku zardzewiały bezpiecznik, rocznik 2020. Za trzy dni ktoś go wymieni na nowy. Prąd w szopie skoczy, koza się zrestartuje, mleko pójdzie w chmurę, chmura spadnie na Sektor B... i nie ma Sektora B. Wyjmij ten bezpiecznik, zanim ktoś go naprawi.
│   │   *(koniec rozmowy)*

**[danek_c1_vision_reminder] DANEK JASNOWIDZ**
*Didaskalia: Wciąż w transie. Kropka na tablicy pulsuje.*
> Bezpiecznik... transformator... Ulica... Tik-tak, młody.
*(koniec rozmowy)*

**[danek_c1_target_1] SYSTEM IMPLANTU**
*Didaskalia: Puszka transformatora · Efekt Motyla*
> Pod zardzewiałą klapą siedzi rząd bezpieczników. Jeden wygląda na starszy od reszty: rdza, nalepka „2020”, a nad nim kable, które wciąż buczą.
**Opcje odpowiedzi:**
├─ **[1]** [LUTOWNICA] Odłącz zasilanie gałęzi i wykręć bezpiecznik jak człowiek.
│     🎲 **Rzut 2k6 LUTOWNICA** (Biały, ST 8)
│   ├─ ✔ SUKCES → **[danek_c1_target_done] SYSTEM IMPLANTU**
│   │   *Didaskalia: Efekt Motyla*
│   │   > Bezpiecznik wychodzi z gniazda z cichym chrupnięciem rdzy. Nic nie wybucha, nic nie gaśnie. Gdzieś w oddali Cyber-Koza beczy, jakby straciła wątek.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[danek_c1_target_fail] SYSTEM IMPLANTU**
│   │   *Didaskalia: Efekt Motyla*
│   │   > Gałąź, którą odłączyłeś, nie była tą gałęzią. Prąd przechodzi ci przez łokieć i wraca ze zdziwieniem. Bezpiecznik siedzi dalej.
│   │   └─ →
│   │   │   ↪ [patrz: danek_c1_target_1]
├─ **[2]** Wyrwij go kombinerkami. Co może pójść nie tak.
│     _Zawsze działa · -10 HEP_
│   └─ → **[danek_c1_target_brute] FAGATKA**
│   │   *Didaskalia: Iskry. Zapach przypalonych włosów. Bezpiecznik w kombinerkach.*
│   │   > AUĆ. Dobra. Ratowanie ludzkości jest przereklamowane, ale mam bezpiecznik.
│   │   *(koniec rozmowy)*
├─ **[3]** Zamknij klapę. Jeszcze nie teraz.
│   *(koniec rozmowy)*

**[danek_c1_reward_1] DANEK JASNOWIDZ**
*Didaskalia: Otwiera oczy. Monitory wracają do zieleni, kropka na tablicy gaśnie.*
> Czujesz to? Nie? No właśnie. Nic się nie stało — i to jest cały sukces mojego wydziału. Świat Uratowany. Na razie.
└─ → **[danek_c1_reward_2] DANEK JASNOWIDZ**
│   *Didaskalia: Podaje ci wydruk z mapą, na którym zakreślił długopisem kilka miejsc.*
│   > Tylko ten Sektor B mnie martwi. Za często tam miga. Ktoś tam albo robi rewolucję, albo grilla na balkonie. Masz, to Mapa Anomalii. Tam, gdzie czasoprzestrzeń się przetarła, ludzie gubią rzeczy. Kredyty, fanty... Bierz, oni i tak myślą, że im się przyśniło.
│   *(koniec rozmowy)*

**[danek_c2_intro_1] DANEK JASNOWIDZ**
*Didaskalia: Siedzi wyprostowany, oczy podkrążone. Na tablicy przybyło czerwonych nitek.*
> Fagatka! Dobrze, że jesteś. Tamten temat już nie klepie — tolerancja, rozumiesz. Sektor B się rusza, a ja widzę go jak przez zaparowaną szybę. Potrzebuję jeszcze lepszego tematu.
**Opcje odpowiedzi:**
├─ **[1]** „Co tym razem? Tylko nic, co żyje i gryzie.”
│   └─ → **[danek_c2_recipe] DANEK JASNOWIDZ**
│   │   *Didaskalia: Liczy na palcach, każdy palec owinięty taśmą miedzianą.*
│   │   > Jeden: zgniły bajt. Weź odprysk pękniętej płyty z tej sterty w Piwnicy, tej z zielonym nalotem. Dwa: kurz z wentylatora projektora twojego kumpla z hologramu. Korporacyjne światło, najlepsze. Trzy: kondensat z obudowy kozy w szopie. Gryźć nie gryzie. Kopie.
│   │   *(koniec rozmowy)*
├─ **[2]** „Nie teraz, mam swoje apokalipsy.”
│   *(koniec rozmowy)*

**[danek_c2_waiting] DANEK JASNOWIDZ**
*Didaskalia: Ogląda pusty słoik pod światło.*
> Zgniły bajt z Piwnicy, kurz z projektora Kondzia — a jak tego hologramu już nie ma, to wydmuchaj kurz z moich kineskopów — i kondensat z kozy. Ani grama mniej, Fagatka. Na dwóch składnikach to ja zobaczę co najwyżej poniedziałek.
*(koniec rozmowy)*

**[danek_c2_ing1_got] FAGATKA**
*Didaskalia: Odłamujesz róg pękniętej płyty. Na ścieżkach rośnie zielony nalot, jakby ktoś zostawił na niej kanapkę w 2024.*
> Zgniły bajt. Nie wierzę, że to mówię na głos.
*(koniec rozmowy)*

**[danek_c2_ing1_got_scrap] FAGATKA**
*Didaskalia: Odłamujesz róg pękniętej płyty z zielonym nalotem.*
> Zgniły bajt dla Danka. Dobra, a teraz, co jeszcze tu leży...
└─ → **[kartofel_flager_briefing] FLAGER**
│   *Didaskalia: Trzask implantu słuchowego · Flager na zaszyfrowanym kanale*
│   > O, wygrzebałeś mój stary Kartofel-Bank! Słuchaj uważnie, młody: muszę odszyfrować wrażliwy pakiet danych, ale każde wpięcie sprzętu do gniazdka w CyberBloku 4 od razu wystawia nas systemowi predykcyjnemu i procesowi Witek-Omega.
│   └─ → **[kartofel_flager_briefing_2] FLAGER**
│   │   > Potrzebujemy zasilania, które dla algorytmu jest „Biological Glitchem” — dokładnie tak, jak organiczne uprawy, które nie mają adresu MAC. Zdobądź prawdziwego, organicznego ziemniaka z Neo-Vinted albo poszukaj starej skrzynki od hydroponiki w Zaułku za blokiem, wschodnim przejściem z Ulicy, a potem wbij w niego elektrody w Ekwipunku [I].
│   │   *(koniec rozmowy)*

**[danek_c2_ing2_kondzio] KONDZIO**
*Didaskalia: Hologram migocze, kiedy wsadzasz pędzelek w kratkę wentylatora projektora.*
> Ej, ej, EJ! Co ty robisz z moim wentylatorem?! To jest sprzęt firmowy, mam na niego leasing!
└─ → **[danek_c2_ing2_kondzio_2] FAGATKA**
│   *Didaskalia: Zsypujesz szary kłąb kurzu do woreczka.*
│   > Serwis. Darmowy. Dla jasnowidza. Nie pytaj, Kondzio, i tak ci się nie zmieści w Excelu.
│   *(koniec rozmowy)*

**[danek_c2_ing2_crt] DANEK JASNOWIDZ**
*Didaskalia: Kiwa głową na stos monitorów, nie otwierając oczu.*
> Kondzia już nie ma, ale jego kurz był tylko korporacyjnym światłem na wentylatorze. Moje kineskopy świecą od 2009. Wydmuchaj kratki z tyłu, wszystko, co spadnie, to twoje.
**Opcje odpowiedzi:**
├─ **[1]** Wydmuchaj kurz z wentylatorów kineskopów do woreczka.
│   └─ → **[danek_c2_ing2_crt_got] FAGATKA**
│   │   *Didaskalia: Z kratek wysypuje się szary, naelektryzowany kłąb. Jeden z monitorów na chwilę pokazuje twarz Kondzia.*
│   │   > Dobra, tego nie widziałem. Kurz jest. Twarzy Kondzia w kineskopie nie było.
│   │   *(koniec rozmowy)*
├─ **[2]** Później.
│   *(koniec rozmowy)*

**[danek_miner_tip] SYSTEM IMPLANTU**
*Didaskalia: Skrzynka rozdzielcza · wskazówka Danka*
> Gruby czarny przewód, o którym mówił Danek, rzeczywiście nie idzie do mieszkań. Wije się po ścianie w prawy dolny róg piwnicy i znika za regałem. Za regałem coś buczy i grzeje jak piekarnik.
*(koniec rozmowy)*

**[danek_c2_ing3_goat] SYSTEM IMPLANTU**
*Didaskalia: Cyber-Koza · radiator*
> Zeskrobujesz z radiatora kozy kilka mętnych kropel do fiolki. Koza obraca łeb, patrzy na ciebie czerwoną diodą i wydaje dźwięk, który brzmi jak „DRM_LOCK: OFFENDED”.
*(koniec rozmowy)*

**[danek_c2_brew_1] DANEK JASNOWIDZ**
*Didaskalia: Bajt, kurz i kondensat lądują w słoiku. Grzałka syczy na niebiesko.*
> O. O tak. To jest temat z charakterem. Jakby ktoś zgrał całą dzielnicę na dyskietkę i zalał ją kompotem. Cisza teraz.
└─ → **[danek_c2_brew_2] SYSTEM IMPLANTU**
│   *Didaskalia: Trans*
│   > Danek opada na materac. Monitory jeden po drugim robią się czerwone, drukarka igłowa sama z siebie wypluwa kartkę pełną cyfr „404”. Na tablicy pulsuje kropka nad Zaułkiem.
│   └─ → **[danek_c2_vision] DANEK JASNOWIDZ**
│   │   *Didaskalia: Szepcze, a jego palce wystukują coś na kolanie jak na klawiaturze.*
│   │   > Paczkomat... Skrytka 404 w Zaułku. Za panelem serwisowym wisi fioletowy kabelek. Za tydzień ktoś go podłączy, paczkomat dostanie aktualizację, aktualizacja otworzy wszystkie skrytki naraz, a w jednej z nich śpi coś, czego nikt nie powinien budzić. Odetnij fiolet. Tylko fiolet.
│   │   *(koniec rozmowy)*

**[danek_c2_vision_reminder] DANEK JASNOWIDZ**
*Didaskalia: W transie. Drukarka cicho klekocze.*
> Fiolet... Skrytka 404... Zaułek... nie zielony, zielony jest od ekspresu.
*(koniec rozmowy)*

**[danek_c2_target_1] SYSTEM IMPLANTU**
*Didaskalia: Paczkomat „InPost-2026” · panel serwisowy*
> Pod odklejoną naklejką „NIE OTWIERAĆ” jest panel serwisowy. Wiązka kabli: czerwony, czarny, zielony i jeden fioletowy, luźno zwisający, z końcówką owiniętą taśmą.
**Opcje odpowiedzi:**
├─ **[1]** [SKRYPTY] Uśpij panel z apki serwisowej i odepnij fiolet na zimno.
│     🎲 **Rzut 2k6 SKRYPTY** (Biały, ST 8)
│   ├─ ✔ SUKCES → **[danek_c2_target_done] SYSTEM IMPLANTU**
│   │   *Didaskalia: Efekt Motyla*
│   │   > Panel gaśnie posłusznie, fioletowy kabelek wychodzi z gniazda bez oporu. Ekran paczkomatu wyświetla na sekundę „AKTUALIZACJA ANULOWANA”, a potem reklamę kebaba.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[danek_c2_target_fail] SYSTEM IMPLANTU**
│   │   *Didaskalia: Efekt Motyla*
│   │   > Apka serwisowa prosi o login z 2026 roku. Wpisujesz „admin”. Paczkomat odpowiada syreną i komunikatem „ZGŁOSZONO KRADZIEŻ”. Po minucie milknie, bo nikt nie przyjechał.
│   │   └─ →
│   │   │   ↪ [patrz: danek_c2_target_1]
├─ **[2]** Szarpnij fiolet i uciekaj, zanim paczkomat zacznie krzyczeć.
│     _Zawsze działa · -5 HEP_
│   └─ → **[danek_c2_target_brute] FAGATKA**
│   │   *Didaskalia: Szarpnięcie, iskra, syrena, cisza.*
│   │   > Nikt nie widział. Nikt nigdy nie widzi. Fiolet jest mój.
│   │   *(koniec rozmowy)*
├─ **[3]** Zostaw panel w spokoju.
│   *(koniec rozmowy)*

**[danek_c2_reward_1] DANEK JASNOWIDZ**
*Didaskalia: Budzi się z westchnieniem ulgi. Czerwone nitki na tablicy zwijają się w kłębek.*
> Skrytki się nie otworzą. To, co w nich śpi, dalej śpi. Kolejny tydzień kupiony, Fagatka. Świat Uratowany. Na razie.
└─ → **[danek_c2_reward_2] DANEK JASNOWIDZ**
│   *Didaskalia: Dorysowuje długopisem kółko na twojej mapie.*
│   > Ale Sektor B... Sektor B dalej miga. Teraz już wiem, że to nie grill. Grill tak nie miga. Masz, w Zaułku jest skrytka. Ktoś tam zostawił coś w 2028 i zapomniał, bo czas mu się tam zawinął.
│   *(koniec rozmowy)*

**[danek_c3_intro_1] DANEK JASNOWIDZ**
*Didaskalia: Hełm z folii miedzianej ma nowe łaty. Danek nie mruga od dłuższej chwili.*
> To ostatni raz, młody. Czuję, że po twoim streamie Ulica się dla nas zamknie, a ja bez Ulicy nie zbiorę tematu. Jedna, ostatnia receptura. Najmocniejsza.
**Opcje odpowiedzi:**
├─ **[1]** „Ostatni raz. Potem idziesz spać jak człowiek.”
│   └─ → **[danek_c3_recipe] DANEK JASNOWIDZ**
│   │   *Didaskalia: Podaje ci pusty słoik po ogórkach.*
│   │   > Ozon. Skrzynka sieciowa na Ulicy strzela, jak przelatuje dron — złap to do słoika i zakręć, zanim ucieknie. Potem filtr z automatu z nuggetsami na Ulicy, dziesięć lat ulicznych oparów. I kondensat z rur w Zaułku, tych nad skrzynką od hydroponiki. Woda z charakterem.
│   │   *(koniec rozmowy)*
├─ **[2]** „Najpierw własne sprawy. Wrócę.”
│   *(koniec rozmowy)*

**[danek_c3_waiting] DANEK JASNOWIDZ**
*Didaskalia: Patrzy na zegar, którego nie ma.*
> Ozon, filtr, kondensat. Ulica i Zaułek. Szybko, Fagatka — jak pójdzie stream, to po temacie.
*(koniec rozmowy)*

**[danek_c3_ing1_got] SYSTEM IMPLANTU**
*Didaskalia: Skrzynka sieciowa · wyładowanie*
> Czekasz z otwartym słoikiem, aż nad głową przeleci dron. Skrzynka strzela niebieską iskrą, a ty zakręcasz wieczko. W środku nic nie widać, ale słoik pachnie burzą.
*(koniec rozmowy)*

**[danek_c3_ing2_got] FAGATKA**
*Didaskalia: Wysuwasz z boku automatu tłusty, czarny filtr powietrza.*
> Dziesięć lat oparów z frytury i kwaśnego deszczu. Jeśli Danek to wypije, to sama zadzwonię po karetkę. Albo po egzorcystę.
*(koniec rozmowy)*

**[danek_c3_ing3_got] SYSTEM IMPLANTU**
*Didaskalia: Rury kondensacyjne · Zaułek*
> Podstawiasz butelkę pod najbardziej zardzewiałe kolano rury. Krople spadają wolno, z rytmem, jakby coś po drugiej stronie liczyło do stu.
*(koniec rozmowy)*

**[danek_c3_brew_1] DANEK JASNOWIDZ**
*Didaskalia: Wieczko słoika z ozonem otwiera z namaszczeniem. Płyn w słoiku z grzałką zaczyna świecić sam z siebie.*
> To jest to. Najlepszy temat na mieście. Jak nie zobaczę na tym końca świata, to znaczy, że go nie ma. Do zobaczenia po drugiej stronie, młody.
└─ → **[danek_c3_brew_2] SYSTEM IMPLANTU**
│   *Didaskalia: Trans*
│   > Wszystkie monitory naraz robią się czerwone i na moment pokazują twarz Danka — tylko starszą. Kropka na tablicy pulsuje nad Korytarzem, tuż obok drzwi do celi 4B.
│   └─ → **[danek_c3_vision] DANEK JASNOWIDZ**
│   │   *Didaskalia: Głos ma spokojny, prawie trzeźwy.*
│   │   > Budzik. Sąsiad z 4B ma budzik z 2019, który dzwoni Bajmem. Jutro zadzwoni o 6:30, sąsiad wstanie lewą nogą, kopnie kabel, kabel pójdzie do serwerowni... i dalej już nie widzę, bo dalej jest tylko szum. Budzik musi zniknąć.
│   │   *(koniec rozmowy)*

**[danek_c3_vision_reminder] DANEK JASNOWIDZ**
*Didaskalia: W transie nuci coś pod nosem. Brzmi jak Bajm.*
> Budzik... 4B... „co mi Panie dasz”... budzik.
*(koniec rozmowy)*

**[danek_c3_target_1] SĄSIAD Z CELI 4B**
*Didaskalia: Sąsiad przytrzymuje drzwi celi 4B butem. Na półce za nim tyka plastikowy budzik w kształcie koguta.*
> Budzik? Mój budzik z 2019? A po co ci budzik, młody? Ten kogut budzi mnie od sześciu lat i ani razu się nie spóźnił. To jest jedyna rzecz w tym bloku, która działa.
**Opcje odpowiedzi:**
├─ **[1]** [GADANE] „Ten budzik ma w firmware’ze backdoora z Chin. Słucha, jak śpisz.”
│     🎲 **Rzut 2k6 GADANE** (Biały, ST 8)
│   ├─ ✔ SUKCES → **[danek_c3_target_done] SĄSIAD Z CELI 4B**
│   │   *Didaskalia: Zrywa koguta z półki i wciska ci go w ręce, jakby parzył.*
│   │   > Z Chin?! Wiedziałem. WIEDZIAŁEM, że on się na mnie patrzy. Zabierz go. Zakop. Od jutra wstaję na wizjer.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[danek_c3_target_fail] SĄSIAD Z CELI 4B**
│   │   *Didaskalia: Mruży oczy za czerwonym wizjerem.*
│   │   > Backdoor to ty masz w głowie, młody. Kogut zostaje.
│   │   └─ →
│   │   │   ↪ [patrz: danek_c3_target_1]
├─ **[2]** [CWANIACTWO] Gdy patrzy w wizjer, podmień koguta na stary zegarek z kapsuły.
│     _Zawsze działa · mniej XP_
│   └─ → **[danek_c3_target_swap] FAGATKA**
│   │   *Didaskalia: Kogut ląduje w kieszeni kurtki. Na półce tyka twój stary zegarek z wyświetlaczem LCD.*
│   │   > Zamiana uczciwa. Mój też dzwoni. Tylko w innej tonacji.
│   │   *(koniec rozmowy)*
├─ **[3]** „Nieważne. Dobranoc.”
│   *(koniec rozmowy)*

**[danek_c3_target_fled] SYSTEM IMPLANTU**
*Didaskalia: Drzwi celi 4B · zamknięte*
> Sąsiada nie ma, ale zza drzwi 4B dobiega tykanie, a co jakiś czas krótki, testowy fragment Bajmu. Budzik stoi za drzwiami, podpięty do smart-gniazdka z diodą widoczną przez szparę.
**Opcje odpowiedzi:**
├─ **[1]** [SKRYPTY] Znajdź smart-gniazdko w sieci bloku i odetnij mu prąd na zawsze.
│     🎲 **Rzut 2k6 SKRYPTY** (Biały, ST 8)
│   ├─ ✔ SUKCES → **[danek_c3_target_fled_done] SYSTEM IMPLANTU**
│   │   *Didaskalia: Efekt Motyla*
│   │   > Dioda gaśnie, Bajm urywa się w pół słowa. Za drzwiami 4B robi się cicho jak w serwerowni po awarii.
│   │   *(koniec rozmowy)*
│   └─ ✘ PORAŻKA → **[danek_c3_target_fled_fail] SYSTEM IMPLANTU**
│   │   *Didaskalia: Efekt Motyla*
│   │   > Gniazdko odrzuca połączenie i na złość odtwarza cały refren. Gdzieś piętro wyżej ktoś wali w kaloryfer.
│   │   └─ →
│   │   │   ↪ [patrz: danek_c3_target_fled]
├─ **[2]** Wsadź śrubokręt w szparę i wyrwij kabel z gniazdka.
│     _Zawsze działa · -5 HEP_
│   └─ →
│   │   ↪ [patrz: danek_c3_target_fled_done]
├─ **[3]** Odejdź od drzwi.
│   *(koniec rozmowy)*

**[danek_c3_reward_1] DANEK JASNOWIDZ**
*Didaskalia: Zdejmuje hełm z folii miedzianej. Pierwszy raz widzisz jego czoło: czerwone ślady po elektrodach.*
> Cisza. Nigdzie nic nie miga. Nawet Sektor B. Wiesz, co to znaczy? Że przez najbliższy tydzień świat da sobie radę beze mnie. Świat Uratowany. Na razie — ale tym razem to „na razie” jest długie.
└─ → **[danek_c3_reward_2] DANEK JASNOWIDZ**
│   *Didaskalia: Kładzie się na materacu i mówi już z zamkniętymi oczami.*
│   > Ostatnia przepowiednia, gratis. Jak zejdziesz tam, gdzie szumi najgłośniej, nie słuchaj tego, co krzyczy. Słuchaj tego, co milczy. A w szufladzie pod monitorami masz swoją działkę. Nie, nie tę. Tę drugą.
│   *(koniec rozmowy)*

**[danek_complete_idle] SYSTEM IMPLANTU**
*Didaskalia: Przerobiona suszarnia obok Piwnicy. Na sznurach zamiast prania wiszą wydruki z drukarki igłowej, pod ścianą buczy stos monitorów CRT. Danek siedzi po turecku na materacu, w hełmie z folii miedzianej oklejonym elektrodami EKG.*
> Danek śpi. Normalnie, na trzeźwo, z hełmem na piersi. Monitory pokazują spokojny szum, kropka na tablicy nie pulsuje. Świat — o dziwo — dalej istnieje.
*(koniec rozmowy)*

**[den_board_inspect] SYSTEM IMPLANTU**
*Didaskalia: Tablica Apokalipsy*
> Mapa dzielnicy przypięta do płyty pilśniowej, przeszyta czerwonymi kablami ze skrętki. Każdy kabel łączy pinezkę z wydrukiem: „SEKTOR B — ???”, „AUTOMAT — SOS”, „KOZA — !!!”. W rogu długopisem: „jak to czytasz, to znaczy, że żyjemy”.
*(koniec rozmowy)*

**[den_crt_inspect] SYSTEM IMPLANTU**
*Didaskalia: Stos monitorów CRT*
> Sześć monitorów kineskopowych na stalowym regale, każdy pokazuje inny szum. Danek twierdzi, że to kamery z przyszłości. Z tyłu wszystkie są podpięte do jednej listwy z 2009 roku.
*(koniec rozmowy)*

**[den_jar_inspect] SYSTEM IMPLANTU**
*Didaskalia: Słoik z grzałką USB*
> Słoik po ogórkach z miedzianą spiralą, kablem USB i strzykawką przyklejoną taśmą do boku. Na wieczku flamastrem: „TEMAT — NIE PIĆ (chyba że Danek)”.
*(koniec rozmowy)*

**[danek_cache_1] SYSTEM IMPLANTU**
*Didaskalia: Skrytka z Mapy Anomalii · Korytarz*
> Za luźną kratką wentylacji leży zawinięty w folię aluminiową rulon kredytów i karteczka: „Jeśli to znajdziesz, to znaczy, że Danek miał rację. Nie mów mu. — W.”
*(koniec rozmowy)*

**[danek_cache_2] SYSTEM IMPLANTU**
*Didaskalia: Skrytka z Mapy Anomalii · Piwnica*
> W szczelinie za rurą ciepłowniczą tkwi metalowa puszka po herbacie. W środku kredyty i wyblakła przepustka do serwerowni z datą 2027 i nazwiskiem zamazanym markerem.
*(koniec rozmowy)*

**[danek_cache_3] SYSTEM IMPLANTU**
*Didaskalia: Skrytka z Mapy Anomalii · Ulica*
> Pod luźną płytą chodnika, dokładnie tam, gdzie Danek narysował oko, leży wodoodporny woreczek z kredytami i paragonem z automatu: „SOS DO NUGGETSÓW — BRAK”. Data: jutro.
*(koniec rozmowy)*

**[danek_cache_4] SYSTEM IMPLANTU**
*Didaskalia: Skrytka z Mapy Anomalii · Zaułek*
> Za obluzowaną cegłą w ścianie Zaułka leży stary pendrive w kształcie kaczki i kredyty spięte gumką recepturką. Na pendrivie jeden plik: „SEKTOR_B_NIE_OTWIERAC.txt”, pusty.
*(koniec rozmowy)*

**[danek_cache_5] SYSTEM IMPLANTU**
*Didaskalia: Skrytka z Mapy Anomalii · szuflada Danka*
> W szufladzie pod monitorami, pod fiolkami „tematu, co już nie klepie”, leży koperta z twoim imieniem i kredytami. W środku kartka: „Dzięki, młody. Widziałem, że przyjdziesz. — D.”
*(koniec rozmowy)*
