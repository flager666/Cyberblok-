# Changelog — CyberBlok 4: Protokół Pionizacja

Wszystkie istotne zmiany w projekcie są zapisywane w tym pliku po każdej modyfikacji.

---

## [Niepublikowane / Po APK z 2026-12-03]

### 2027-01-02 — CyberBlok 4 z zewnątrz: prawdziwe okna i lokatorzy
- **Okna z głębią:** zamiast płaskich obrazków są otwory w ścianie, a za nimi pokoje. Przy ruchu kamery wnętrze przesuwa się względem ramy. Jest 16 rodzajów pokoi (kuchnia, biblioteka, koparki, uprawa, warsztat, akwarium, impreza, okno zabite deskami…) i żadne dwa sąsiednie mieszkania nie są takie same.
- **Elewacja w intrze:** luksfery klatki schodowej, kratki, kable, parapety z zaciekami, skrzynki z roślinami, kraty, klimatyzatory, anteny oraz balkony z żebrami, blachą albo listwami, na nich pranie, rower, krzesło i lampki.
- **Lokatorzy:** w najbliższych oknach modele postaci z gry (kłótnia w kuchni, ktoś przy książkach, ktoś przy koparkach), w dalszych małe ruchome figurki (palacz na balkonie, para na imprezie, rozmowa przez telefon, gotowanie, praca przy ekranach, kot).
- **Nowe ujęcie w intrze** (5–8 s): kamera mija z bliska okna drugiego piętra. Intro trwa 54 s i ma 14 ujęć. Dotychczasowe kadry bez zmian, przesunięte o 3 s.
- **Ulica:** 11 takich okien w ścianie CyberBloku 4: trzy zakratowane na parterze i osiem wyżej, a w nich dwie postacie 3D i dwie figurki. Ruszają się tylko w kadrze. Okna świecą same, bez nowych lamp. Około 8% więcej trójkątów w najcięższym ujęciu, ale mniej wywołań rysowania. Napis „ZERO ZASIĘGU” przesunięty o 25 cm, żeby nie zasłaniał go parapet.
- Obie wersje gry: `src/three/kit/towerWindows.ts`, `src/three/kit/windowFigures.ts`, `src/three/tenants.ts` (jeden plan, eksport do `godot/data/tenants.json`), `src/three/tenantFolk.ts` i `godot/world/tenants.gd`. Nowy test `tenants.test.ts`.

### 2027-01-02 — Bogatsze intro
- **Scenografie od nowa:** blok z wielkiej płyty z oknami, balkonami, praniem i klimatyzatorami; pod nim ulica z wejściem do CyberBloku 4, latarniami, automatem, szyldami i sklepem; w tle miasto. Korytarz na poziomie −2 i kapsuła 4A są z tych samych elementów i modeli co lokacje w grze.
- **Zbliżenia między dotychczasowymi ujęciami:** neon w deszczu (jedna litera nie świeci), ulica pod blokiem, tabliczka 4A z zamkiem i wezwaniem do zapłaty, zegar przeskakujący z 06:29 na 06:30, dioda w kablach oklejonych taśmą.
- **Życie na zewnątrz:** troje przechodniów z parasolami, drony, ktoś z kubkiem w oknie, para z kratek, smugi świateł na mokrej jezdni. Deszcz i para zamiast kwadracików.
- **Widok z implantu** po błysku w oku: powieki, rozmyty pokój, zakłócenia i komunikat o przymusowej aktualizacji siatkówki, nieopłaconej od 3 miesięcy. Trwa 7 s: komunikat da się spokojnie przeczytać, pasek staje na 99%, a na końcu przez ponad sekundę widać sam pokój. Po polsku i po angielsku.
- **Długość:** 51 s (było 34 s), 13 ujęć zamiast 7. Dotychczasowe ujęcia mają te same kamery, a dźwięki są te same, tylko przesunięte do nowych sekund.
- **Jeden plan dla obu wersji gry:** `src/three/prologueShots.ts` (ujęcia, czasy, teksty), eksport do `godot/data/prologue.json`; scenografie w `src/three/prologueSets.ts`. Nowy test `prologueShots.test.ts`.

### 2027-01-02 — Naturalne stanie i ręce w chodzie
- **Stanie:** Fagatka stoi prosto, z ciężarem trochę na jednej nodze i rękami luźno wzdłuż ciała. Przedtem stała w wygiętej pozie z biodrem wypchniętym o 12 cm, przechyloną o 14° miednicą i łokciami za plecami. Teraz miednica przechyla się najwyżej o 3°, a biodra wychodzą na bok najwyżej o 5 cm. Dalej oddycha, rozgląda się i przenosi ciężar z nogi na nogę.
- **Ręce na biodrach** opiera czasem na kilka sekund, na zmianę z rozglądaniem się, gdy postoi 14–24 s. Ciało się przy tym nie wygina, a każdy ruch gracza od razu to przerywa.
- **Chód:** ramiona trzymają stały odstęp od ciała (co najmniej 14°, zwykle 22–24°), więc rękaw nie leży na kurtce, i nie zachodzą przed brzuch. Wymach zostaje. Dotyczy też startu, zatrzymania i zakrętów.
- **Zawracanie w chodzie** nie używa już ujęć z biegu, więc nie ma głębokiego przysiadu.
- **Rozglądanie się:** prawa dłoń nie wchodzi już w biodro (było do 6 cm).
- **Schylanie się po rzecz:** poprawiony skok w połowie ruchu, gdy stopy były jeszcze w drodze.
- **Rozmowy i epilog** korzystają z nowej pozy. **Bez zmian:** prolog, bieg i pozostałe postacie.
- Obie wersje gry: `calmStand.ts`, `handsOnHips.ts`, `motionMatching.ts`, `scripts/mocap/retarget.ts` (`hang`), a w Godocie `gait_animator.gd` i `recorded_motion.gd`. Nowy test `bearing.test.ts` pilnuje postawy, `handsClear.test.ts` obejmuje też oba gesty.

### 2027-01-02 — Dłonie nie wchodzą w biodra
- **Dłonie i przedramiona Fagatki** nie przenikają już przez biodra i uda. Przedtem w staniu, chodzie i biegu wchodziły w ciało na 6–8 cm. Teraz dłoń wciska się najwyżej na 1,5 cm, a miękki rękaw kurtki na 2,1 cm, w każdej klatce i w obu strojach.
- **Jak:** po ułożeniu całego ciała ręka odchyla się w barku tylko o tyle, ile brakuje. Dłoń skierowana w ciało kładzie się wzdłuż niego, obraca się do niego wnętrzem i lekko zgina palce. Przy oparciu rąk o biodra dłonie leżą na biodrach.
- **Nie działa** na rękę, która czegoś dotyka, ani w rozmowach i scenach z własnymi ruchami.
- Obie wersje gry: `ReachLayer.keepClear` w `src/three/reach.ts` i `_keep_clear` w `godot/body/reach_layer.gd`. Nowy test na siatce modelu: `src/three/handsClear.test.ts`.

### 2027-01-01 — Potknięcia i potrącenia z nagrań
- **Potknięcie i potrącenie** Fagatki pochodzą teraz z nagrania aktora (CMU `104_13`, można go użyć w grze na sprzedaż), a nie z samego kodu. Przy potknięciu tułów leci do przodu, a ręce szukają równowagi. Przy potrąceniu ciało odchyla się od tej osoby i ramię wylatuje w górę.
- **Nogi** biegną dalej po swojemu, więc stopy nie ślizgają się bardziej niż dotąd. Droga, prędkość i moment potknięcia bez zmian, a nowy ruch gracza dalej od razu przerywa reakcję.
- **Bez zmian:** hamowanie po biegu, odbicie od ściany i potrąceni przechodnie (trzymają parasole). Zostają z kodu.
- Obie wersje gry: `src/three/balance.ts` i `godot/body/balance.gd` (`TAKEN`), nagrania `stumble` i `bump` w `fagatka_ruch.glb`. Spis nagrań, także odrzuconych: `docs/ruch/zrodla.md`.

### 2027-01-01 — Metro, sklep 24/7, szyldy i blaszana wiata
- **Ulica:** po drugiej stronie jezdni stoją wejście do metra „Metro CyberBlok 4” (zamiast wiaty przystankowej z brył) i sklep 24/7 (zamiast kilku kamienic). Kamienice za nimi cofnięte, furgonetka przestawiona przed metro. To tło, nie ma tam wejścia.
- **Szyldy:** 19 na Ulicy i 5 w Zaułku. Polskie billboardy i napisy zostają odsłonięte.
- **Epilog:** blaszana wiata na prawo od chaty. Ujęcia bez zmian.
- **Bez zmian:** lampy w lokacjach, pole chodzenia i trasy przechodniów. Szyldy i neon świecą tylko same z siebie.
- **Godot:** nowy shader `room_pbr_cutout_two_sided` dla wyciętych tablic, bo tylna strona rysowała się na przedniej. Eksport `rooms` przyjmuje też nazwę pojedynczego modelu.
- **Rozmiar:** spakowane dane gry Godot mają 304 MB (było 295 MB).
- **Przed publikacją lub sprzedażą wymienić:** sklep 24/7 (licencja tylko niekomercyjna) i szyldy z markami (znaki towarowe). Autorzy i licencje: `docs/modele_licencje.md`.
- Ustawienie: `src/three/cityModels.ts`, test `cityModels.test.ts`.

### 2027-01-01 — Epilog z prawdziwymi postaciami
- **Fagatka, Flager i Kondzio** grają w epilogu swoimi modelami zamiast brył: za dnia na farmie i wieczorem w chacie. Ujęcia, teksty i czas bez zmian. Nocne sylwetki zostają.
- **Nowe ruchy:** Fagatka siedzi na skrzynce i pali, Flager nadchodzi drogą z plecakiem i siada, Kondzio pedałuje na rowerze. Przy stole wszyscy opierają się o blat, Kondzio prowadzi ołówek po mapie, Flager kładzie notes, Fagatka wysuwa płytkę i stuka lutownicą. Kto mówi, ten gestykuluje.
- **Drobne przesunięcia:** lutownica leży bliżej Fagatki, bo inaczej nie sięgnęłaby do niej ręką, a rower jest o 10% mniejszy. Płytka rusza 0,7 s później, razem z dłonią. Dym leci z papierosa, gdziekolwiek jest.
- **Poprawka ruchów Flagera:** jego model patrzy w inną stronę niż pozostałe, więc przeniesione ruchy były obrócone o 90° (skłon głowy wychodził jako przechył). Dotyczy też rozmów w serwerowni.
- **Poprawka:** w serwerowni Flager rozglądał się tylko raz, a potem gra zgłaszała błąd.
- Ruchy i plan sceny: `src/three/epilogueCast.ts` i `godot/game/epilogue.gd`.

### 2027-01-01 — Scout i Carrier jako modele 3D
- **Scout** (szary myśliwiec) i **Carrier** (czerwony transportowiec z żółtą ładownią) zamiast brył, we wszystkich kamerach. Zasady, trafienia i zachowanie bez zmian, szerokość jak dotąd. To byli ostatni wrogowie z brył.
- **Czytelność:** jaśniejsze kadłuby i świecące światła, bo szary Scout ginął na szarej podłodze. Kule dalej nie świecą.
- **Rozmiar:** mapy wypukłości i połysku nowych przedmiotów mają 512 zamiast 1024 px, bez różnicy na ekranie. Spakowane dane gry Godot: 249 MB przed nowymi modelami, 295 MB teraz.
- Pliki `shmup_scout.glb` i `shmup_carrier.glb`, podpięcie w `src/three/shmupModels.ts`, `scripts/godot/export-models.mjs` i `godot/view/craft.gd`.

### 2027-01-01 — Modele 3D przedmiotów fabularnych i Flager
- **21 nowych modeli** zamiast brył: terminal, karton DDR4, menażka, kurtka z lutownicą, projektor Kondzia, konsola testowa, biurko i fotel Flagera, zawór chłodzenia, transformator, paczkomat, kram Ryśka, skrzynka „Hydroponika”, kineskopy i słoik Danka, doniczka, skrzynka z miedzią. Bryły zostają jako zapas, gdy plik się nie wczyta.
- **To, co zależy od fabuły, działa jak wcześniej:** kolory ekranów w aktach, zgaszone ekrany po ostatnim papierosie, kręcące się koło zaworu, skrytka 404, wieko skrzynki, zamknięty kram, czerwona wizja u Danka.
- **Flager siedzi przy biurku jako postać:** oddycha, pisze na klawiaturze, rozgląda się. W rozmowie obraca się w fotelu do Fagatki i gestykuluje, a Fagatka nie dotyka już słuchawki, skoro Flager jest obok.
- **Poprawka:** karta zamontowana przy terminalu nie pokazywała się w wersji na Godota.
- Zmienia się tylko wygląd, też w wersji w przeglądarce na tym branchu (`src/three/storyProps.ts`, `src/three/flagerFace.ts`).

### 2027-01-01 — Godot: pole gry w cyberprzestrzeni szersze o połowę
- **Pole:** 1020 zamiast 680 jednostek, we wszystkich etapach i w walkach z bossami. Długość pola, statki, kule, ich prędkości i kamery zostają, więc nic na ekranie nie zmalało.
- **Wrogowie:** formacje zajmują całą szerokość. Na Łatwym i Normalnym w większych grupach dochodzą 1–2 statki, na Trudnym nie, bo etapy robiły się za trudne.
- **Kurtyny kul** mają więcej kolumn w podobnym odstępie i tak samo szeroką przerwę. W etapie 2 dochodzą po dwie bryły złomu. Przerwy w zaporach są rozstawione szerzej.
- **WITEK** patroluje i szarżuje na całej szerokości z tą samą prędkością, a fala mecha dochodzi do krawędzi.
- **Strzałki na krawędzi ekranu** działają też z góry i w 3/4, gdy okno jest za wąskie na całe pole. Zielona pokazuje przerwę w zaporze spoza kadru.
- **Rekordy** na nowym polu liczą się od zera. Stare zostają w pliku ustawień.
- **Stare zasady** (pole 680) zostają jako domyślne w `CyberWorld`, więc `golden_test.gd` dalej zgadza się co do kroku. Dodatki dla szerokiego pola są w `godot/data/cyber_wide.json`.

### 2027-01-01 — Godot: walka z mechem WITKA w trzech wymiarach
- **Mech przodem do każdej kamery:** z góry lekko uniesiony, w 3/4 pochylony do kamery, w TPP i kokpicie stoi prosto. Kąty są w `CyberCamera.STAND`.
- **Wysokość statku:** w tej walce wznosisz się [E] i opadasz [C] (pad: prawa gałka, telefon: suwak nad EMP). Kamery za statkiem idą za nim.
- **Cele:** głowa 1,5× obrażeń, tułów zwykłe, nogi 0,4×.
- **Ataki:** tupnięcie i lądowanie puszczają falę po podłodze, nad którą trzeba przelecieć. Wiązkę działa można ominąć w bok, górą albo dołem. Pierścienie i spirale lecą na dwóch wysokościach.
- **Kamera:** na walkę z mechem gra przechodzi za statek. [V] działa dalej, a wybrana wcześniej kamera wraca w następnym locie.
- **Czytelność:** cień pod statkiem, ciemniejsze obwódki kul, które lecą nad albo pod statkiem, skala wysokości w widoku z góry i 3/4.
- **Stare zasady** zostają pod opcją `vertical` wyłączoną w `CyberWorld`: `golden_test.gd` dalej zgadza się co do kroku. Reszta lotu się nie zmieniła.

### 2027-01-01 — Godot: cała gra (`godot/`, branch `claude/godot`)
- **Cała fabuła na silniku Godot:** tytuł, tworzenie postaci, prolog, pięć aktów, osiem lokacji, questy Danka i Kartofla, naprawa routera, stream, cyberprzestrzeń, wszystkie zakończenia i epilog. Zapisy, ustawienia, polski i angielski, pad i dotyk.
- **Zasady 1:1:** 16 partii nagranych w starej grze daje w Godocie ten sam stan po każdym z 22 205 kroków (`godot/tests/story_test.gd`).
- **Fagatka** porusza się tak jak w starej grze: te same nagrania ruchu i ich dobór, blokada stóp, sięganie do przedmiotów, reakcje na deszcz i zmęczenie.
- **Rozmowy:** te same ujęcia, gesty, cutscenki i nagrane głosy. Kwestie bez nagrania mają same napisy.
- **Prolog i epilog:** te same sekundy, kadry i kwestie, pauza, pomijanie, powtórka epilogu z tytułu i z podsumowania.
- **Automat** (`godot/tests/game_test.gd`) przechodzi całą grę od tytułu do podsumowania, klikając jak gracz.
- **Telefon:** tekstury pokoi i postaci są skompresowane (Ulica: ok. 120 MB w pamięci karty zamiast 495 MB), a światło otoczenia wygląda tak samo jak na komputerze. Obliczenia na Ulicy zajmują ok. 2,4 ms na klatkę na komputerze testowym.
- **Poprawka:** zapis wczytany w trakcie lotu w cyberprzestrzeni otwierał lokację z kamerą w złym miejscu (czarny ekran).
- **Nie przeniesione:** okno modeli z Google Drive, lektor AI na żywo i podglądy dla programisty.
- `godot/README.md`: sterowanie, gdzie co zmienić, ponowny eksport, testy, `.exe` i APK. Wersja w przeglądarce (`src/`) się nie zmieniła.

### 2026-12-30 — Godot: cyberprzestrzeń jako osobny projekt (`godot/`, branch `claude/godot`)
- **Cała strzelanka na silniku Godot 4.8:** trzy etapy, obaj strażnicy, zagrożenia, kapsuły i WITEK-OMEGA (statek, transformacja, mech, laser, rozpad). Są cztery kamery, HUD, radio z napisami, pauza, „Ponów” od punktu kontrolnego, podsumowanie z oceną i rekordy.
- **Zasady 1:1:** walka krok po kroku daje ten sam przebieg co stara gra. Pilnuje tego `godot/tests/golden_test.gd`.
- **Wygląd:** te same modele i kolory, nowe światło, cienie, mgła i poświata. Kule wrogów nadal nie świecą.
- **Dźwięki** są nagrane z `src/game/audio.ts`, więc brzmią tak samo.
- **Sterowanie:** klawiatura, pad i dotyk (gałka pod lewym kciukiem, przycisk EMP pod prawym). Teksty po polsku i angielsku.
- **Eksport:** ustawienia dla Windowsa, Linuksa i Androida. Instrukcja jest w `godot/README.md`.
- Wersja w przeglądarce (`src/`) się nie zmieniła.

### 2026-12-30 — Piwnica -2: nowe modele przy queście z routerem
- **Pięć modeli z Tripo:** stary router (`old_router.glb`), kocioł (`boiler.glb`), beczki z odpadami (`hazmat_drums.glb`), regał ze złomem (`storage_rack.glb`) i skrzynka bezpieczników (`fuse_box.glb`; wisi też w kapsule, korytarzu, serwerowni i zaułku).
- **Szafa rozdzielcza** jest otwarta: router stoi na półce, a kolorowe kable wychodzą z jego gniazd do paneli pod spodem. Lampka i wiatrak dalej zmieniają kolor po naprawie.
- Gdy plik modelu się nie wczyta, zostaje wersja z brył.
- Model Fagatki wczytuje się przed modelami lokacji.

### 2026-12-30 — Cyberprzestrzeń: laser zużywa pocisk na kuli, błyski w kolorze kul
- **Laser:** wiązka, która zbije pomarańczową kulę, znika, tak jak pocisk Vulcana i rakieta. Wrogów nadal przebija.
- **Błyski ostrzegawcze** przed strzałem mają kolor kul, które zaraz wylecą: pomarańczowy (można zestrzelić) albo fioletowy (trzeba uniknąć).

### 2026-12-30 — Pięć nowych modeli i osłona widoczna tylko przy trafieniu
- **Osłona statku gracza** pokazuje się tylko wtedy, gdy zatrzyma pocisk, i gaśnie w pół sekundy. Stan tarczy pokazuje HUD, zasady się nie zmieniły.
- **Nowy wróg, Bateria** (`battery`): wieżyczka na podłodze z obrotowym działem. Strzela trzema fioletowymi kulami naraz, których nie da się zestrzelić, rzadziej niż czołg. W każdym etapie pojawia się dwa razy, zawsze sama.
- **Para Łowców** (finał etapu 2) ma własny, niebieski statek zamiast powiększonego myśliwca.
- **Ulica:** jedną z przechodzących osób jest nowa dziewczyna z parasolem. Do wczytania jej modelu idzie dotychczasowa osoba, a podmiana dzieje się poza kadrem.
- **Kratki wentylacyjne** w podłogach wszystkich lokacji mają prawdziwy model. W kapsule i w skrytkach Danka kratka leży odsunięta przy kasetce.
- **Puszki po piwie** leżą w kapsule, w zaułku przy Ryśku i w dziupli Danka.

### 2026-12-29 — Cyberprzestrzeń: nowi wrogowie z rysunków
- **Cztery modele z Tripo:** Strażnik Zapory (forteca z dwoma działami), nowy czołg, Cruiser (dotąd proste bryły) i kwadratowa wieżyczka, którą jest co drugi czołg-działko.
- **Obrotowe działa:** kadłub czołgu, wieżyczki i Strażnika Zapory stoi, a w gracza celuje sama wieża (`src/three/shmupGun.ts`).
- **Kolory etapów:** w etapie 1 czołg świeci na zielono, a wieżyczka na fioletowo, w etapach 2 i 3 oba na czerwono (`src/three/shmupLooks.ts`).
- Zasady gry, trafienia i trudność bez zmian.

### 2026-12-29 — Cyberprzestrzeń: kule wrogów jak w NieR: Automata
- **Wygląd:** pełne, matowe kule z ostrym brzegiem zamiast rozmytej poświaty, we wszystkich czterech widokach. Wielkość jest zbliżona do tego, co naprawdę trafia. Ślad na podłodze to płaskie kółko.
- **Pomarańczowe można zestrzelić** (zwiadowcy, czołgi, ciężkie statki, wachlarz Strażnika Zapory, działka WITKA, marsz mecha). Vulcan i rakiety zużywają na to pocisk, laser leci dalej. Bez punktów i combo.
- **Ciemnofioletowych nie da się zestrzelić** (krążowniki, myśliwce, ściana Strażnika Zapory, Para Łowców, główne salwy WITKA).
- Flager raz na lot podpowiada przez radio, które kule można zbić.
- **Trudność:** pomarańczowych jest więcej (`ORB_PACE`, szerszy wachlarz, dodatkowe kule czołgów, działek WITKA i marszu mecha), żeby wyrównać zestrzeliwanie. Fioletowe i czas ostrzeżeń bez zmian.

### 2026-12-29 — Cyberprzestrzeń: cztery kamery do wyboru (`src/game/cyberCamera.ts`)
- **Widoki:** z góry (jak dotąd), pochylony 3/4, TPP za statkiem i kokpit. Zmienia je [V], prawa gałka (R3) na padzie albo ikona kamery. Gra zaczyna od widoku z góry i pamięta wybór.
- Zmienia się tylko obraz: trafienia, sterowanie, trudność i rekordy są takie same w każdym widoku.
- **Niskie widoki (TPP i kokpit):** podłoga podnosi się pod pole walki, mech WITKA staje na nogach i celuje przed siebie, poświaty obracają się do kamery, a zapory, wiązki i tory nalotów mają pionowe ścianki.
- **Pomoce:** znacznik miejsca, które obrywa, ślad pocisków na podłodze, jaśniejsze pociski lecące prosto w statek, strzałki do wrogów poza ekranem, a w kokpicie rozbłysk od strony trafienia. [H] chowa strzałki razem z HUD-em.
- „Ogranicz ruch” zmienia widok od razu i wyłącza przechylanie kamery w zakrętach.
- Naprawione: na telefonie w pionie czołgi i cienie były narysowane obok miejsca trafienia, gdy kamera przesunęła się w bok.
- Podłoga ma jedną siatkę na materiał w segmencie, więc rysuje się w mniejszej liczbie wywołań.

### 2026-12-29 — Cyberprzestrzeń: podsumowanie lotu i rekordy
- Po pokonaniu WITKA-OMEGA, a przed jego ostatnią sceną, pojawia się ekran z oceną S/A/B/C, wynikiem, najdłuższym combo, straconymi statkami, ponowieniami, czasem i trudnością.
- Ocena zależy od strat: S wymaga czystego lotu, a każde „Ponów” ją obniża. Pierwsze A lub S daje jednorazowo +25 XP.
- Rekord jest osobny dla każdej trudności i zapisany na urządzeniu. Liczy się najłatwiejszy poziom użyty po drodze. Walki ze skrótów DEV nie zapisują rekordów.
- „Ponów” wraca z wynikiem z początku etapu zamiast od zera.

### 2026-12-29 — Cyberprzestrzeń: radio i wejścia w etapy (`src/game/cyberRadio.ts`)
- **Radio:** 26 krótkich kwestii Flagera i WITKA jako napisy u dołu ekranu. Ton zależy od relacji. Najwyżej jedna na 12 s i bez powtórek w jednym podejściu. [H] chowa też napisy.
- **Wejście w etap:** przez 2,6 s kamera zniża się za statek i wraca, a na ekranie jest numer i nazwa etapu. Nic wtedy nie strzela. Strzał, dotknięcie lub EMP pomija ujęcie i nie zużywa bomby. „Ogranicz ruch” zostawia sam napis.

### 2026-12-29 — Cyberprzestrzeń: każdy etap ma własny pomysł (`src/game/cyberHazards.ts`, `src/three/shmupHazards.ts`)
- **Etap 1, zapory danych:** poziome bariery z jedną luką, od drugiej połowy etapu luka się przesuwa. Zatrzymują pociski obu stron.
- **Etap 2, złom orbitalny:** płyty, za którymi można się schować przed ostrzałem. Pękają po kilku trafieniach albo od EMP, a te z żółtym kryształem dają punkty.
- **Etap 3, ingerencja WITKA:** wiązki w poprzek pola i krótkie zakłócenia przy brzegach ekranu („ogranicz ruch” wyłącza zakłócenia).
- Na zaporze strzałki płyną w stronę luki. Na wąskim ekranie telefonu kamera przesuwa się teraz w bok za statkiem, bo wcześniej brzegi pola walki były niewidoczne.
- Każde zagrożenie ostrzega ponad sekundę, zostawia przejście i zabiera najwyżej jeden segment tarczy. W falach są na nie krótkie przerwy.

### 2026-12-29 — Cyberprzestrzeń: strażnicy etapów 1 i 2 (`src/game/cyberGuardians.ts`)
- Etap 1 kończy **Strażnik Zapory**: na zmianę wachlarz pocisków w gracza i zasłona z przejściem. Od połowy wytrzymałości wzywa dwa myśliwce.
- Etap 2 kończy **Para Łowców**: ostrzał z dwóch stron, potem nalot po torach zaznaczonych na 1,1 s. Gdy jeden ginie, drugi przyspiesza.
- Wchodzą po 105 s zamiast ostatnich fal, a etap kończy się po ich zniszczeniu. Wszystkie kapsuły zostały.
- Wytrzymałość zależy od poziomu broni i trudności, więc walka trwa zwykle 25–60 s (symulowany gracz).
- Pasek z nazwą i wytrzymałością u góry ekranu.
- Na razie to powiększony bombowiec i Interceptor. Sloty `shmup_guardian` i `shmup_hunter` czekają na własne modele, prompty są w `docs/tripo/lista_modeli.md`.
- Skrót DEV do obu walk: w oknie testu albo `?shooter=1&boss=1&guardian=1|2`.

### 2026-12-29 — Cyberprzestrzeń: laser przebija, rakiety skręcają, wybór trudności
- **Laser** przechodzi przez 3 zwykłych wrogów i z każdym słabnie (100 / 75 / 50%, `LASER_PIERCE`). Każdego rani raz. Vulcan bez zmian.
- **Rakiety** skręcają za najbliższym celem przed sobą (`steerMissile`), a nie lecą tam, gdzie wróg był przy strzale.
- **Poziom trudności** wybiera się po wpięciu kabla, przed startem (`CyberDifficultyModal`): łatwy, normalny, trudny.
  - Skaluje wytrzymałość wrogów i bossa, przerwy między strzałami, prędkość pocisków, tarczę i wynik (`DIFFICULTY_TUNING`). „Normalny” to dokładnie dotychczasowe liczby.
  - Ostrzeżenie przed strzałem trwa tyle samo na każdym poziomie.
  - Gra pamięta wybór, a po porażce można go zmienić przy „Ponów”.
- **Skrót DEV** ma wybór trudności. Adres `?shooter=1` pomija pytanie, a `&difficulty=ask` je pokazuje.

### 2026-12-29 — Fagatka łapie równowagę (`src/three/balance.ts`, `playerReactions.ts`, `playerBody.ts`, `pedestrians.ts`)
- Ostre hamowanie po co najmniej sekundzie biegu: kolana się uginają, tułów leci w przód i wraca, stopa wychodzi do przodu, ręce idą lekko na boki. Po krótszym biegu wystarcza dawne ugięcie nóg.
- Wbiegnięcie w ścianę: do podparcia rękami dochodzi krok w tył. Stopa zatrzymuje się na ścianie, a wcześniej na chwilę w nią wchodziła.
- Wbiegnięcie w osobę: bark odskakuje, Fagatka robi krok w bok i spogląda na tę osobę. Przechodzień też się zachwieje, odskakuje z drogi i na chwilę przystaje, a parasol zostaje mu w dłoni.
- Potknięcie: tylko w biegu, gdy Fagatka jest osłabiony albo bez tchu, najwyżej raz na 12 s. Nigdy w rozmowie ani w cutscence.
- To tylko wygląd. Droga, prędkość i czasy sterowania są takie same, a ruch gracza od razu przerywa reakcję.
- Goniony przechodzień nie kręci się już wokół Fagatki, tylko ucieka prosto przed siebie.
- Nowe testy: wszystkie reakcje w obu strojach, ta sama droga z reakcją i bez niej, przerywanie ruchem, zderzenia z przechodniami. Progi starych testów bez zmian.

### 2026-12-29 — Krok Fagatki zależy od fabuły (`src/game/manner.ts`, `motionMatching.ts`, `playerReactions.ts`, `reach.ts`)
- Cztery style: swobodny (domyślnie), ospały (akt I, kapsuła, przed założeniem kurtki), ostrożny (piwnica, serwerownia, zaułek i dziupla Danka do aktu III) i pewny (od aktu IV). Osłabienie po nuggetsach ma pierwszeństwo.
- Ospały i pewny mają własne nagrania tego samego aktora (CMU 104_35 i 104_45, spis w `docs/ruch/zrodla.md`). Ostrożny robi kod: Fagatka co kilka sekund zerka na boki, trzyma ręce bliżej ciała i ciszej stawia stopy.
- Style zmieniają się płynnie. Prędkość, droga i czasy obrotów są w każdym stylu takie same.
- Przetwarzanie nagrań liczy odrywanie pięty dopiero po obniżeniu bioder (`scripts/mocap/retarget.ts`), więc pięta nie odrywa się za wcześnie. Paczka jest zbudowana od nowa.
- W stylu ospałym, ostrożnym i pewnym kolana są trochę bardziej ugięte niż w swobodnym (noga podporowa ok. 158–163° zamiast 167–168°). Tak chodzi aktor na tych nagraniach.
- Nowe testy (oba stroje): ta sama droga w każdym stylu, nogi i zakręty w każdym stylu, zerkanie na obie strony, przejścia bez szarpnięcia. Progi starych testów bez zmian.

### 2026-12-29 — Fagatka przenosi ciężar z nogi na nogę (`src/three/weightShift.ts`, `playerBody.ts`, `livingIdle.ts`)
- Stojąc, co 7–13 s przechodzi na drugą nogę: biodra idą nad stopę, wolne kolano się rozluźnia, barki się wyrównują. Stopy stoją w miejscu.
- W rozmowach zmienia nogę rzadziej. Gesty, sięganie po rzeczy i ruch gracza od razu to przerywają.
- Dłonie leżą na biodrach. Wcześniej palce prawej wchodziły w szorty.
- Nowe testy (oba stroje): zmiana nogi w ciągu 15 s, nieruchome stopy, ruszanie i obracanie się z każdej nogi bez szarpnięcia.

### 2026-12-29 — Bieg Fagatki pochylony i z pracą rąk (`scripts/mocap/takes.ts`, `playerBody.ts`, `motionMatching.ts`)
- Fagatka biegnie pochylona o ok. 9° zamiast 5–6° i mocno pracuje rękami. W obu strojach biega tak samo: gra korzysta z tych samych nagrań jednego aktora.
- Z paczki wypadły trzy biegi innego aktora, który prawie nie ruszał rękami. Doszedł `jog_2` (CMU 104_06), spis jest w `docs/ruch/zrodla.md`.
- Kolano nie szarpie już, gdy stopa odrywa się z wyprostowanej nogi, a przy zatrzymaniu stopa nie szoruje po podłodze.
- Osłabiony Fagatka robi szybsze kroki zamiast coraz dłuższych.
- Nowy test (oba stroje): pochylenie, praca rąk i te same nagrania.

### 2026-12-29 — Nogi i ciężar w chodzie Fagatki (`scripts/mocap/retarget.ts`, `playerBody.ts`, `motionLibrary.ts`, `motionMatching.ts`)
- Fagatka chodzi na wyprostowanych nogach. Kolano przy kontakcie ma ok. 159° zamiast 141°, a noga podporowa ok. 166° zamiast 157°. Najpierw ląduje pięta, potem palce.
- Stopa z tyłu przetacza się na palce, więc biodra nie zapadają się już przy długim kroku. Paczka `fagatka_ruch.glb` jest zbudowana od nowa z tych samych nagrań.
- Zatrzymanie z biegu ma ciężar: nogi uginają się pod nią (biodra o 5–11% niżej) i po ok. 0,3 s ją podnoszą.
- Przy równym tempie gra nie sięga już po nagrania ruszania i hamowania, więc kroki są równe.
- Z tych samych poprawek korzystają przechodnie. Prędkości, czasy obrotów i progi starych testów bez zmian.
- Nowe testy (oba modele): prosta noga i pięta przed palcami, równy krok, ugięcie i powrót przy zatrzymaniu.

### 2026-12-28 — Przechodnie na Ulicy (`src/game/pedestrians.ts`, `src/three/pedestrians.ts`, `umbrella.ts`, `playerBody.ts`)
- Po Ulicy chodzą przechodnie z parasolami: troje na komputerze, dwoje na telefonie. Wchodzą i znikają za domami, a świecący trzonek parasola oświetla ich ubranie.
- Ustępują Fagatce i sobie nawzajem, a stojącą Fagatkę obchodzą. Nie zatrzymują się w wąskich przejściach, nie wchodzą we wnęki przy drzwiach i nie zamykają drogi do żadnej rzeczy.
- Omijają miejsce rozmowy, a w cutscenkach ich nie ma. Po scenie, a także gdy modele wczytają się z opóźnieniem, wchodzą zza domów, nigdy na oczach kamery.
- Kto przechodzi między kamerą a Fagatką, robi się przejrzysty, więc postać widać cały czas.
- Poruszają się według tych samych nagrań co Fagatka. Nie mają imion ani dialogów.
- Stopa przy odbiciu nie staje już dęba, a po przeniesieniu postaci w inne miejsce noga nie sięga do starego. Pierwsza poprawka dotyczy też Fagatki.
- To na razie przebarwione modele z gry. Prompty właściwych przechodniów są w `docs/tripo/lista_modeli.md`.
- Nowe testy pilnują stóp (także na zakrętach, przy 30 i 60 kl./s), chwytu parasola, zasłoniętej twarzy, odstępu od Fagatki i wolnej drogi do drzwi i rzeczy.
- Koszt: średnio 0,6 ms procesora na klatkę przy trojgu, 0,5 ms przy dwojgu (mierzone bez karty graficznej).

### 2026-12-28 — Fagatka reaguje na otoczenie (`playerReactions.ts`, `reach.ts`, `playerBody.ts`)
- Wbiegając w ścianę, wystawia przed siebie obie dłonie i na chwilę się o nią opiera, idąc w ścianę: jedną. Dłonie trafiają dokładnie w mur. Nogi nie biegną już w miejscu, gdy droga jest zamknięta.
- Mijając kogoś z bliska, cofa bark od jego strony. Na ludzi w pobliżu krótko zerka, każdego najwyżej raz na 14 sekund.
- Po długim biegu (pełna zadyszka po 13 s, w osłabieniu po 6 s) stoi pochylona i ciężko oddycha, a po ok. 9 s dochodzi do siebie.
- W deszczu na Ulicy i w zaułku unosi barki i chowa głowę. Po kilku sekundach trochę się przyzwyczaja.
- To tylko wygląd: prędkości, tory ruchu i zasady gry się nie zmieniają, pilnuje tego test. W rozmowach, cutscenkach, przy gestach i używaniu rzeczy nakładka się wycofuje.

### 2026-12-28 — Fagatka używa rzeczy rękami (`useActions.ts`, `reach.ts`, `motionMatching.ts`)
- Po naciśnięciu akcji podchodzi do rzeczy, obraca się do niej i dotyka jej dłonią: naciska przyciski automatu i terminala, łapie klamkę, kładzie dłoń na latarni, a po rzecz z ziemi albo z kartonu się schyla. Schylenie pochodzi z nagrania aktora (`pick_up`, baza CMU).
- Dłoń trafia dokładnie w powierzchnię przedmiotu, a skutek następuje w chwili dotknięcia, najpóźniej po 0,6 s. Ponowne naciśnięcie pomija ruch, a ruszenie z miejsca od razu cofa rękę.
- Każdy rodzaj przedmiotu ma wpis w tabeli `USE_MOTIONS`. Rozmowy z ludźmi, hologramy i przejście w zaułek zostają bez ruchu ręki.
- Gdy rzecz od razu ma coś do powiedzenia, napis leci równolegle, a gest z rozmowy czeka, aż Fagatka skończy. Cutscenki dalej przerywają ruch.
- Przy używaniu rzeczy może stanąć bliżej ściany niż zwykle, żeby dosięgnąć drzwi. Potem wychodzi z tego miejsca normalnie.
- Działa z klawiatury, myszy, pada i dotyku, w obu modelach. Koszt całego ruchu ciała: średnio 0,12 ms na klatkę.
- Pierwsze otwarcie okna (terminal, ekwipunek, zapisy) nie chowa już na chwilę całej gry.
- Podgląd DEV: `&jacket=0` przy `?talk=` pokazuje Fagatkę bez kurtki.

### 2026-12-28 — Nogi Fagatki przy skręcaniu i w biegu (`playerBody.ts`, `motionMatching.ts`, `scripts/mocap/mend.ts`, `scripts/mocap/loop.ts`)
- W nagraniach biegu stopa co krok na chwilę odwracała się tyłem do przodu, a kolano szarpało. To błąd w samych plikach z bazy CMU. Skrypt budujący paczkę go teraz naprawia.
- W łuku stopa ląduje tam, gdzie zaraz znajdzie się skręcające ciało, więc nogi się nie krzyżują. Stopa, na której Fagatka stoi, obraca się na palcach razem z nią.
- Gra przewiduje, że przy trzymanej gałce kierunek dalej się obraca, bo kamera idzie za postacią. Wcześniej zakładała prostą i co chwilę zmieniała nagranie.
- Bieg idzie równym krokiem: najlepszy podwójny krok z każdego nagrania jest zamknięty w pętlę. Mocno pochylone nagrania zawracania służą już tylko do zawracania.
- Nowe testy skręcają tak jak w grze (chód i bieg, oba modele) i pilnują krzyżowania nóg, skręcenia stóp, ślizgania i rytmu kroków. Na poprzedniej wersji wszystkie cztery nie przechodzą.
- Prędkości i czasy obrotów bez zmian.

### 2026-12-28 — Ruch Fagatki z nagrań aktora, dobierany na bieżąco (`motionMatching.ts`, `motionLibrary.ts`, `scripts/mocap/`)
- Ruszanie, chód, bieg, skręty, zawracanie i zatrzymanie to teraz nagrania żywego aktora: 37 ujęć, 2,5 minuty, 1,2 MB (`public/models/fagatka_ruch.glb`). Kilka razy na sekundę gra wybiera klatkę, która najlepiej pasuje do ułożenia ciała i do tego, dokąd Fagatka zaraz pójdzie. Te same kroki nie wracają w kółko.
- Sterowanie bez zmian: prędkości i czasy obrotów liczy dalej `stepLocomotion`, nagranie tylko się do nich dopasowuje.
- Stopy ślizgają się mniej: przy zawracaniu w biegu 0,05–0,08 kratki/s zamiast 0,12. Stopa, która zostanie w tyle, robi mały krok, a nie sunie po ziemi.
- Osłabienie (nuggetsy) ma własny, ciężki chód z nagrań.
- Dawne animacje zostają jako zapas, gdy plik z nagraniami się nie wczyta. Dotyczy obu modeli: w kurtce i w bieliźnie.
- Nagrania pochodzą z bazy CMU i można ich używać także w grze na sprzedaż. Spis ujęć i licencja: `docs/ruch/zrodla.md`, test pilnuje kompletu.

### 2026-12-28 — Nowy chód i obracanie się jak w GTA 5 (`locomotion.ts`, `livingWalk.ts`, `livingTurns.ts`, `playerBody.ts`)
- Chód powstaje z nagranego ruchu jak bieg: tułów nad biodrami zamiast odchylonego do tyłu, dłuższy i spokojniejszy krok (ok. 115 na minutę zamiast 134), luźne ręce. Lekko wychylona gałka daje osobny klip `walk_easy` z krótkim krokiem. Prędkość chodu i biegu bez zmian.
- Obrót ma ciężar: najpierw głowa, potem barki i biodra, a stopy robią prawdziwe kroki. 90° trwa ok. 0,35 s, 180° ok. 0,5 s. W biegu Fagatka zapiera się nogą i rusza w drugą stronę, razem ok. 0,7 s.
- Prędkość idzie teraz za ciałem, więc postać nie jedzie bokiem. Każdy obrót można przerwać albo zmienić w trakcie. Przy ścianie zawracanie zamienia się w obrót w miejscu.
- Stopa, na której stoi ciężar, zostaje w miejscu, a noga się do niej dogina. Działa przy starcie, obrocie, zatrzymaniu, w chodzie i w biegu, także przy obrocie do rozmówcy.
- W widoku zza pleców głowa i trochę barki patrzą tam, gdzie kamera. W rozmowach, cutscenkach i przy gestach głową dalej steruje scena.
- Dotyczy obu modeli: w kurtce i w bieliźnie. Czasy obrotów są w stałych `TURN_*` w `locomotion.ts`.

### 2026-12-28 — Nowy bieg Fagatki (`livingRun.ts`, `customGlbRegistry.ts`)
- Bieg powstaje teraz z nagranego ruchu (klip `run` z `kondzio.glb`), a nie z wyliczonego cyklu. Tułów lekko pochylony, głowa patrzy przed siebie, dłuższy krok, luźne ręce przy ciele. Prędkość w grze bez zmian, kroków na minutę jest ok. 160 zamiast 200.
- Osłabiony bieg (nuggetsy, wyczerpanie) ma własny klip `run_easy`: krótkie, niskie kroki zamiast zwolnionego tempa.
- Odgłos kroku pada, gdy stopa dotyka ziemi, także w chodzie.
- Dotyczy obu modeli: w kurtce i w bieliźnie. Dawny wyliczany bieg zostaje jako zapas, dopóki nie wczyta się model Kondzia.

### 2026-12-25 — Rozmowy: ujęcia kamery i pełniejsze gesty (`conversationShots.ts`, `conversationStage.ts`, `dialogueGestures.ts`)
- Każda rozmowa bez własnej cutscenki ma teraz spokojne ujęcia: plan na oboje, zza ramienia na mówiącego, zbliżenie na mocnych kwestiach. Przy odpowiedziach kamera stoi na Fagatce.
  - Flager przez łącze: Fagatka od strony słuchawki. Oglądanie przedmiotu: najpierw przedmiot, potem jego twarz.
  - Cięcie najwyżej co 3,5 s i zawsze z tej samej strony rozmówców, chyba że coś zasłania widok. Gdy żadne ujęcie się nie mieści, zostaje zwykła kamera.
  - 26 istniejących cutscenek bez zmian.
- Fagatka i rozmówca obracają się do siebie, a ich głowy śledzą drugą osobę. Danek obraca samą głowę, w transie nie patrzy na nikogo.
- Nowe gesty mówienia: tłumaczenie (dwa warianty), rozłożone dłonie, pytanie, wzruszenie ramion, wskazanie, przeczenie i namysł. Mają je Fagatka, Sąsiad, Kondzio, Melcia i Danek; Rysiek rusza rękami, tułowiem i głową na obecnej bryle.
- Gest pada mniej więcej co drugie zdanie i pasuje do słów. Słuchający co kilka zdań kiwa głową, a na krzyk zakłada ręce. Trzydzieści węzłów dostało ręczne znaczniki.
- Przełącznik „Ujęcia w rozmowach” w menu i pauzie. Przy systemowym „ogranicz ruch” ujęcia są nieruchome.
- Podgląd DEV: `?talk=<węzeł>&map=<mapa>&px=&py=`.

### 2026-12-23 — Polski dubbing wątków pobocznych aktów I i II (`public/voice/pl/`, `scripts/dubbing/`)
- Nagrane 95 kwestii: szopa i Cyber-Koza, kram Ryśka, Melcia, paczkomat i dysk Fifiego, karta graficzna, Kartofel-Bank, skrzynka Pauliny, oględziny ulicy i dziupli Danka. Akty I i II mają komplet nagrań.
- Nowy głos Melci w `voices.json`; wskazówki aktorskie i zapis liczb oraz skrótów słowami w `directions.json` (napisy bez zmian).

### 2026-12-23 — Polski dubbing zadania Danka (`public/voice/pl/`, `scripts/dubbing/`)
- Nagrane 71 kwestii ze scen Danka: Danek, Implant, Fagatka, Sąsiad 4B, Rysiek i Kondzio.
- Nowe głosy Danka i Ryśka w `voices.json`; wskazówki aktorskie i zapis liczb słowami w `directions.json` (napisy bez zmian).

### 2026-12-23 — Polski dubbing aktów 1 i 2 (`public/voice/pl/`, `scripts/dubbing/`)
- Nagrane wszystkie 129 kwestii z aktu 1, aktu 2 i zadania RedPixel: Fagatka, Flager, Kondzio, Sąsiad 4B i Implant. Radio Flagera i hologram Kondzia mają efekty.
- Wskazówki aktorskie w `directions.json`; alerty Implantu czytane normalnymi słowami (napisy bez zmian).
- Gdy usługa nie podaje czasów słów, napisy wyznaczane są z pauz w nagraniu.
- Poprawka: urwany w środku zdania napis nie dostaje już sztucznej kropki w czytanym tekście.

### 2026-12-23 — Przygotowanie polskiego dubbingu AI (`scripts/dubbing/`, `voiceLines.ts`, `voice.ts`)
- Narzędzie do nagrań w ElevenLabs: casting głosów z opisu, nagrywanie, efekty postaci (radio Flagera, hologram Kondzia, pogłos WITKA), kontrola jakości i strony do odsłuchu. Samych nagrań jeszcze nie ma. Opis w `docs/dubbing/README.md`.
  - Bez `--go` nic nie jest wysyłane, a `--max-chars` ogranicza koszt jednego przebiegu.
  - Czasy napisów pochodzą z czasów znaków w nagraniu, więc napis zmienia się razem z głosem.
  - Zapis do czytania powstaje osobno („Poziom -2” → „Poziom minus 2”). Napis na ekranie się nie zmienia.
- Epilog też gra nagrania z manifestu, a pasek postępu idzie za ich długością.
- Gdy pliku nagrania brakuje, gra przechodzi na lektora na żywo, a potem na same napisy. Aplikacja na telefon nie woła już `/api/tts`, którego tam nie ma.
- Przełącznik „Lektor AI” nazywa się teraz „Głos postaci”.
- Scenariusz w `docs/dubbing/` obejmuje epilog i ma nazwy plików z podziałem na języki.

### 2026-12-23 — Angielska wersja gry i wybór języka (`src/i18n/`, `LanguageSwitch.tsx`)
- Cała gra ma wersję angielską: dialogi, epilog, zadania, ekwipunek, dziennik, transmisja, sklep, zapisy i komunikaty.
  - Imiona i nazwy własne zostają polskie (Fagatka, Flager, Kondzio, Nowa Warszawa), slang ma angielskie odpowiedniki.
  - Szyldy i ekrany w świecie 3D zostają po polsku.
- Wybór języka: przełącznik `PL | EN` na ekranie tytułowym, wiersz „Język / Language” w pauzie i w menu HUD na telefonie. Zmiana działa od razu, także w środku rozmowy.
- Pierwszy start: polskie urządzenie → polski, każde inne → angielski. Potem gra pamięta wybór (`cyberblok.lang`).
- Kluczem tłumaczenia jest polski tekst, a `t()` tłumaczy dopiero przy wyświetlaniu. Zapisy trzymają polski oryginał, więc stary zapis też pokaże się po angielsku.
  - Nowy polski tekst wymaga wpisu w `src/i18n/en/`. Pilnuje tego `src/i18n/i18n.test.ts`; w trybie DEV braki zbiera `window.__i18nMissing`, a język wymusza `?lang=en`.
- Lektor AI dostaje język kwestii. Nagrania z manifestu są polskie, więc po angielsku czyta lektor AI.
- Poprawka: jedna kwestia Fagatki w queście Danka miała formę żeńską.

### 2026-12-20 — Cutscenki w silniku gry w 8 kluczowych momentach (`cinematics.ts`, `cinematicFx.ts`, `CinematicOverlay.tsx`, `CinematicTransition.tsx`)
- Wspólny system cutscenek: rejestr ujęć kamery w `cinematics.ts`, osobno od scenariusza, jak gesty. Napisy i lektor zostają z dialogu.
  - Kamera przejmuje kadr na czas węzłów z wpisem i płynnie wraca za plecy Fagatki po pierwszym węźle bez wpisu.
  - Wejście w cutscenkę: pasy kinowe, przygaszony HUD, Fagatka odwraca się w stronę celu.
- Osiem miejsc:
  - **Router w Piwnicy:** zbliżenie na skrzynkę, rdzawy błysk, iskry, mruganie świateł i odjazd kamery na Fagatkę.
  - **Przyjazd Kondzia:** zbliżenie na ekran terminala, fioletowy impuls, hologram składa się od stóp z linią skanu, kamera okrąża go do twarzy.
  - **Start transmisji 20:00:** najazd na obiektyw z nakładką REC i licznikiem widzów, potem podzielony ekran: studio Kondzia, oscyloskop Flagera i Fagatka „z kamery” w trzecim oknie (ramka podświetla mówiącego).
  - **Zjazd windą na -2:** przejście z licznikiem pięter (−1 → −2) i zgrzytem, potem jazda kamery przez Serwerownię.
  - **Alarm WITEK-OMEGA:** rdzawe ekrany konsoli, iskry, obracające się światło alarmowe, szeroki przejazd przez salę, gasnący wizjer Flagera.
  - **Wpięcie kabla:** profil Fagatki, zbliżenie na port w potylicy i przejście w cyberprzestrzeń (klik, biały błysk, cyjanowa siatka).
  - **Powrót z sieci:** rdzawy glitch i zapaść do czerni, potem czerwone światło i zbliżenie na kark.
  - **Ostatni szlug:** niski kadr na stanowisko Flagera; żar leci łukiem do jego wizjera, sala gaśnie i zostają dwa żary.
- Przejścia (winda, wpięcie, wyrwanie kabla) zasłaniają ekran, zanim zmieni się mapa lub tryb, i trzymają pełne krycie, aż nowa scena się narysuje.
- Efekty używają tylko świateł z istniejącej puli, cząsteczek i materiałów obiektów w pokoju. Nie ma nowych modeli ani dodatkowych świateł, które wymusiłyby rekompilację shaderów.
- Nowe syntezowane dźwięki: klik kabla, winda, iskry, gaśnięcie monitora, hologram.
- DEV: `?cinematic=<id węzła>` otwiera grę od razu na cutscence.
- Testy w `cinematics.test.ts`: istnienie węzłów i kotwic na właściwych mapach, próbkowanie ujęć bez NaN, efekty w oknach czasu, przejścia tylko na węzłach zmieniających mapę lub tryb.

### 2026-12-20 — Akt III → IV: scena po transmisji zamiast teleportu (`act3Aftermath.ts`, `rules.ts`, `maps.ts`, `App.tsx`)
- Po audycie na żywo Fagatka nie ląduje od razu w Serwerowni: zostaje w kapsule na ok. 10 min sceny (42 nowe węzły).
- **Rozliczenie z Kondziem (obowiązkowe):** hologram zostaje na prywatnym kanale.
  - Reakcja zależy od wyniku audytu (triumf / mieszany / klapa).
  - Oferta drugiej transmisji 80/20: czerwony test GADANE (+300 K) albo test CWANIACTWA, który wykrywa podsłuch kanału spod ziemi.
- **Powtórka streamu na Kamerze (opcjonalne):** piąty dzwoniący „W1TEK_2025” i rdzawa klatka.
  - Odczyt klatki (SKRYPTY) daje +2 do dekodowania routingu Witka w Akcie IV.
  - Po powtórce terminal w kapsule rdzewieje.
- **Wiadomości z bloku na Terminalu (opcjonalne):** Sąsiad 4B, Melci, Rysiek, Danek (zależnie od wcześniejszych wyborów) i anonimowy Julek; do tego ostatnie zakupy na Neo-Vinted.
- **Drzwi kapsuły = zejście z Flagerem:** rozmowa przez słuchawkę i test ANTY-JULEK (+1 AUTONOMIA), potem winda na -2 i Akt IV.
- Cele HUD prowadzą przez scenę. Dziennik ma osobne wpisy „Akt III: Transmisja zakończona” i „Po transmisji”, a wpis Aktu IV powstaje dopiero przy zejściu.
- Testy w `act3Aftermath.test.ts`: linki, routing, widoczność obiektów, cele, poczta bez farmienia nagród, bonus w Akcie IV. Zregenerowany scenariusz dubbingu, zaktualizowane `DIALOGI_DRZEWKA.md`.

### 2026-12-20 — Fagatka rozgląda się po dłuższym staniu (`customGlbRegistry.ts`, `bundledGlbLoader.ts`, `TopDown3DViewport.tsx`)
- Po 14–24 s stania bez ruchu Fagatka odgrywa `look_around` (oba modele: w kurtce i w bieliźnie).
- Nigdy w rozmowie, menu, modalu ani poza grą: viewport oznacza animator jako zajęty (`setDialogueBusy`), a odliczanie startuje od nowa po zakończeniu rozmowy.
- Ruszenie lub początek rozmowy płynnie wygasza rozglądanie; gesty rozmowy mają pierwszeństwo.
- Logika w czystym `createPlayerIdleBreaker` (test jednostkowy).

### 2026-12-20 — Stanie, chód i bieg Fagatki (`livingIdle.ts`, `proceduralGait.ts`, `customGlbRegistry.ts`)
- **Stanie żyje.**
  - Mocapowe `wait` trzymało głowę w miejscu (0,1° przez 6 s) i nie oddychało, więc stojąca Fagatka wyglądała jak zatrzymana klatka.
  - Nowa pętla `idle_live` (12 s, bez szwu) jest pieczona nad `wait` dla obu modeli:
    - oddech: 3 wdechy (krótszy wdech, dłuższy wydech), klatka się unosi, barki idą w górę, głowa zostaje poziomo;
    - wzrok wolno błądzi (obrót ±5°, lekkie pochylenie i przechył).
  - Dłonie zostają na biodrach: ręka co klatkę wraca do pozycji z mocapu, ale zachowuje jego skręt ramienia.
  - Animator gracza stoi w `idle_live` (nowe `baseClip`). Gesty rozmowy dalej startują z `wait`, a różnica to ok. 2°.
- **Bieg bez „skrzydełek”.**
  - Łokieć w proceduralnym truchcie zginał się wokół osi lewo-prawo ciała.
  - Przy ramionach w A-pozie przedramiona odstawały na boki (dłoń 0,5 długości przedramienia za łokciem).
  - Zgięcie łokcia i nadgarstka idzie teraz wokół zawiasu prostopadłego do kości.
  - Strojenie `UE5_JOG_PROFILE`:
    - ramiona bliżej ciała, łokieć ok. 80°;
    - przedramiona lekko do środka (`armInward`);
    - łokieć pracuje bardziej do tyłu niż dłoń do przodu, dłonie na wysokości klatki, a nie brody;
    - tułów pochylony 9°, wyższe podbicie pięty.
- **Model w bieliźnie nie zapada się w podłogę.**
  - Klipy przenoszone z drugiego eksportu kopiowały lokalne obroty kości 1:1, a każdy eksport Tripo ma inne osie kości (`BoneRoot` 166°, miednica 46°, stopy 18°).
  - Stopy wchodziły w podłogę: w `wait` do 9 cm, w chodzie do 8 cm.
  - Teraz ruch jest przenoszony względem pozy spoczynkowej: stopy trzymają podłogę z dokładnością ±4 mm, jak w modelu w kurtce.
- **Chód w miejscu nie pływa.**
  - `createInPlaceClip` liczył przesuw w ramie spoczynkowej `BoneRoot`, a przeniesiony klip obraca `BoneRoot` po swojemu.
  - Biodro unosiło się i odskakiwało co 2,3 s.
  - Rama rodzica jest teraz próbkowana z klipu w każdej klatce.
- **T-poza kontra A-poza.**
  - Jasnowidz ma spoczynkową T-pozę, a Kondzio i Fagatka A-pozę.
  - Przenoszenie wyrównuje kierunki kości o ponad 15–30° różnicy, więc siedzące gesty Danka nie rozkładają rąk.
  - Drobne różnice dopasowania szkieletu (12–17°) zostają bez zmian, żeby nie podnosić pięt.
- **Testy:**
  - przeniesienie między eksportami o różnych osiach;
  - klip z A-pozy na rig w T-pozie (ręce w dół);
  - łokcie truchtu w płaszczyźnie ramienia;
  - `idle_live`: bez szwu, oddycha, głowa się rusza, dłonie i stopy w miejscu.

### 2026-12-20 — Dopracowane dotknięcia słuchawki i skroni (`dialogueGestureClips.ts`, `prologueChoreography.ts`)
- **Palce lądują na nauszniku, a nie pod nim.**
  - Wcześniej cel leżał wewnątrz nausznika i pięść trafiała pod niego, przy żuchwie.
  - Nowy cel to zewnętrzna powierzchnia nausznika zmierzona raycastem na obu modelach Fagatki (w bieliźnie i w kurtce).
  - IK prowadzi opuszki palców, nie nadgarstek: kilka rund „ręka → palce → pomiar → poprawka” daje styk z dokładnością poniżej milimetra.
- **Słucha dwoma palcami, mówi jednym:**
  - przy kwestii Flagera opuszki palca wskazującego i środkowego lekko osiadają na nauszniku, a głowa przechyla się do dłoni (`radio_listen`);
  - przy jej własnych zdaniach sam palec wskazujący wyraźnie dociska nausznik (zgina się w pierwszym stawie), a broda idzie w dół (`radio_talk`);
  - serdeczny i mały są podwinięte, kciuk przy dłoni.
- **Ręka nie przecina twarzy i nie „wachluje” łokciem.**
  - Przedramię podchodzi od dołu, łokieć jest na zewnątrz i lekko z przodu.
  - Droga dłoni z biodra wygina się do przodu przed barkiem, a łokieć ma własny tor, więc w połowie ruchu nie wyskakuje w górę.
  - Palce otwierają się dopiero przy dojściu i zwijają się zanim ręka opadnie.
- **Dotyk implantu** (`implant_touch`): dwa palce na skroni zmierzonej tym samym raycastem; łokieć nisko zamiast w bok jak przy salucie.
- **Nowe narzędzia pozy dłoni:**
  - `handTo` (kierunek palców i wnętrza dłoni) i `curl` (zgięcie paliczków w stronę wnętrza dłoni);
  - `fingertip` (pozycja opuszki);
  - `arm()` można wołać w pętli.
- **Testy:**
  - opuszka przy nauszniku, a nie w głowie;
  - docisk głębszy niż przy słuchaniu;
  - wskazujący prosty, mały podwinięty;
  - łokieć za barkiem;
  - kierunek palców i strona wnętrza dłoni w `handTo`.

### 2026-12-20 — Wydajność: ulica i przejścia między lokacjami (`lightPool.ts`, `TopDown3DViewport.tsx`, `customGlbRegistry.ts`, `bundledGlbLoader.ts`)
- **Stała pula świateł.**
  - Renderer widzi zawsze tę samą liczbę świateł punktowych: 8 na komputerze, 5 na telefonie.
  - Pula odtwarza najmocniejsze i najbliższe światła lokacji (latarnie, świetlówki, neony, poświata obiektów).
  - Migotanie działa jak wcześniej, a zamiana świateł przy chodzeniu jest płynna (0,25 s).
  - Ulica liczyła wcześniej 17 świateł na każdy piksel, teraz 8 (na telefonie 5).
- **Przejścia bez kompilacji shaderów od nowa.**
  - Liczba świateł się nie zmienia, więc zmiana lokacji nie wymusza już ponownej kompilacji wszystkich materiałów.
  - Nowa lokacja jest budowana, zanim stara zostanie zwolniona, więc wspólne shadery nie są kasowane i kompilowane ponownie.
  - Pomiar (Playwright, liczba linkowanych programów w pierwszych ~75 s): kapsuła 344 → 66, ulica 341 → 152.
- **Mniej przebudów przy wczytywaniu modeli.**
  - Scena zapamiętuje, o które sloty GLB pytała przy budowie, i przebudowuje się tylko wtedy, gdy zmieni się któryś z nich.
  - Postać gracza przebudowuje się osobno, tylko dla własnych modeli.
  - Modele potrzebne bieżącej lokacji wczytują się pierwsze, a źródła przeszczepianych klipów jeszcze przed nimi.

### 2026-12-20 — Gesty postaci zsynchronizowane z początkiem zdań (`dialogueGestures.ts`, `dialogueGestureClips.ts`, `dialogueStage.ts`)
- **Gest startuje razem ze zdaniem.** Każdy nowy napis (a przy dubbingu: początek nagranego zdania) może uruchomić gest postaci w scenie 3D.
- **Rozmowy przez łącze z Flagerem:**
  - przy każdym zdaniu Flagera Fagatka na chwilę dotyka słuchawki i lekko przechyla głowę (`radio_listen`);
  - przy jej własnych zdaniach i po wyborze odpowiedzi dociska słuchawkę palcem (`radio_talk`);
  - ręka zawsze wraca w dół; przy szybkim przeklikiwaniu dotknięcia są nie częściej niż co 1,2 s.
- **Komunikaty implantu** (powiadomienia, siatkówka, aktualizacja): Fagatka przykłada dwa palce do skroni (`implant_touch`).
- **Nowe klipy** są pieczone z pozy `wait` na szkielecie Tripo (IK ręki do ucha/skroni, `bakeKeyedClip` z klipem bazowym). Zaczynają się i kończą w pozie spoczynku, więc nie ma przeskoków.
- **Gesty automatyczne, ostrożnie dobrane:**
  - z opisu sceny (kiwa głową → potakiwanie, krzyżuje ręce, rozgląda się, wzdycha/krzywi się, krzyczy, płacze, klaszcze, macha);
  - z treści zdania (powitanie, „Tak, / Dobra, / Jasne,” na początku, wykrzyknik z przekleństwem);
  - nie częściej niż co 4 s na postać.
- **Ręczne znaczniki w scenariuszu:**
  - `gestures: [{ gesture, actor?, onText? }]` przypina gest do zdania zawierającego dany fragment;
  - `autoGestures: false` wyłącza dobór automatyczny dla węzła;
  - ok. 13 znaczników w kluczowych scenach: Witek, sąsiad, Kondzio, stream, Melci, Danek.
- Postaci w rozmowie nie wykonują losowych gestów w spoczynku, żeby nie wypadały w środku cudzego zdania.
- **Poprawka:** wczytywanie modeli z cyberprzestrzeni (statki, WITEK) nie przebudowuje już kapsuły ani postaci gracza. Wcześniej przy starcie scena przebudowywała się kilkadziesiąt razy i przerywała animacje.

### 2026-12-20 — Dialogi jako napisy pod dubbing i zwijane odpowiedzi (`DialogueBox.tsx`, `subtitles.ts`, `voice.ts`)
- **Napisy zamiast bloków tekstu.**
  - Kwestia jest dzielona na zdania (`splitSubtitles`). Na dole ekranu, bez ramki i portretu, widać naraz imię postaci i jedno zdanie.
  - Napis znika i pojawia się następny w tempie mowy.
  - Zdania z głosem idą za czasem nagrania; bez głosu za tempem czytania (`buildCueTimeline`).
  - Klik, dotyk, Spacja, E albo przycisk A na padzie przeskakuje zdanie i przewija nagranie.
- **Myśli cech** (głosy pasywne, np. GADANE) wyskakują w osobnym małym okienku na górze ekranu chwilę po pierwszym zdaniu. Nie mieszają się z napisami ani z odpowiedziami. Dotknięcie okienka je chowa; treść trafia też do historii.
- **Telefon poziomo:**
  - odpowiedzi idą w jeden rząd krótkich kafelków na dole, żeby było widać scenę;
  - rozwinięta odpowiedź pokazuje się nad rzędem zamiast ostatniego zdania;
  - drugie dotknięcie zatwierdza wybór;
  - cień pod napisami jest niższy.
- **AUTO:** przełącznik w rogu sam przechodzi do następnej kwestii. Domyślnie gra czeka na klik.
- **HISTORIA (klawisz H):** panel z całą bieżącą rozmową i wybranymi odpowiedziami. Gdy jest otwarty, napisy i głos są wstrzymane.
- **Odpowiedzi są zwinięte.** Każda pokazuje tylko początek zdania w jednej linii oraz szansę testu.
  - Pierwsze kliknięcie rozwija odpowiedź: pełny tekst, warunki, modyfikatory. Rozwinięta może być tylko jedna.
  - Drugie kliknięcie w tę samą odpowiedź zatwierdza wybór.
  - Klawiatura: strzałki lub numer rozwijają, a Enter albo ten sam numer zatwierdza. Na padzie krzyżyk rozwija, a A zatwierdza.
- **Pod dubbing:**
  - Kwestia może mieć nagranie aktora w `public/voice/` zgłoszone w `public/voice/manifest.json` (z opcjonalnymi znacznikami czasu napisów).
  - Skrót tekstu wykrywa nieaktualne nagranie; wtedy gra wraca do lektora AI.
  - `npx tsx scripts/export-dubbing.ts` generuje scenariusz do nagrań: `docs/dubbing/scenariusz.csv` i `.md` (355 kwestii, 1025 napisów).
- Lektor (`narrator.ts`) zyskał `playUrl`, `seek` i `getPlayback`.

### 2026-12-20 — Pasek stanu interakcji zamiast etykiet nad obiektami (`TopDown3DViewport.tsx`, `MobileTouchControls.tsx`)
- Nad podświetlonym obiektem nie wyświetla się już pływająca etykieta 3D.
- Zniknęła też duża karta „[E / Pad A] INTERAKCJA” w lewym dolnym rogu oraz dymek z podpowiedzią przy przycisku AKCJA na telefonie.
- Obiekt podświetlony kółkiem na ziemi pokazuje się teraz w jednym wąskim pasku na dole, na środku ekranu. Pasek zawiera:
  - kolorowy znacznik;
  - nazwę;
  - krótki opis, ucinany (na telefonie pionowo ukryty);
  - klawisz E / A / AKCJA.
- Pasek można kliknąć lub dotknąć, żeby wejść w interakcję.
- Na telefonie mieści się między joystickiem a przyciskami.
- Lista TERMINAL (desktop) i kółko na podłodze zostają bez zmian.

### 2026-12-20 — Czytelny ekran audytu „Program Pionizacja” (Akt III, `src/components/StreamDuelModal.tsx`)
- **Telefon:** zapis rozmowy nie zapada się już do pustego paska.
  - Pytanie dzwoniącego jest zawsze widoczne razem z odpowiedziami.
  - Przy telefonie trzymanym poziomo rozmowa jest po lewej, a odpowiedzi po prawej.
- **Układ:**
  - jeden pasek górny: kolejka 4 rozmów jako kropki ze stanem, miernik zaangażowania i przycisk „?” z zasadami;
  - pod nim karta dzwoniącego;
  - rozmowa i odpowiedzi przyklejone do dołu;
  - zniknęły karty kamer i zdublowane nagłówki.
- **Opór widza:** duży pasek ze znacznikiem celu ≤ 25% i podpisem „100% = rozłącza się”. Po każdej odpowiedzi widać, o ile się zmienił.
- **Rozmowa jak czat:**
  - dzwoniący po lewej, Fagatka po prawej, wtrącenia studia (Flager / Kondzio) osobno;
  - podpowiedź pasywna jako wyraźna karta;
  - komunikaty systemu wycentrowane w kolorze wyniku;
  - tekst większy i bezszeryfowy.
- **Informacja zwrotna:**
  - pod każdą odpowiedzią karta z rzutem 2k6 (kości, cecha, wynik, DC) i skutkiem: opór i zaangażowanie;
  - przy zerwanej rozmowie jasny komunikat, że ta odpowiedź od razu kończy połączenie.
- **Przewijanie:** widok pokazuje najnowszą wymianę od odpowiedzi Fagatki. Gdy wszystko się nie mieści, pierwszeństwo ma nowe pytanie dzwoniącego.
- **Sterowanie:**
  - klawisze 1–4 wybierają odpowiedź;
  - Enter lub spacja przechodzi do następnego dzwoniącego i kończy transmisję;
  - przyciski odpowiedzi są większe, a szansa testu ma kolor wg ryzyka.
- **Podsumowanie:** czytelniejsze wiersze rozmów, kafle 2×2 na telefonie i przycisk wypłaty przyklejony do dołu.
- Logika i teksty audytu bez zmian.

### 2026-12-20 — WITEK-OMEGA: laser, mech chodzący po podłodze, dysze do szybkich ruchów, nowa transformacja
- **Laserowe działo (`src/three/witekLaser.ts`, `src/three/witekFx.ts`):**
  - namierzanie: cienki, migoczący celownik z siatką celowniczą przy graczu i ładowaniem energii u wylotu lufy;
  - blokada: pulsująca czerwona linia;
  - strzał trwa 0,55 s (wcześniej 0,25 s): gruba wiązka z białym jądrem i falującą poświatą, iskry na końcu, czerwone światło na scenie, błysk ekranu i wstrząs;
  - na pokładzie zostaje stygnący ślad, a lufa stygnie z czerwonego na ciemny i paruje z zamka;
  - nowe dźwięki: `playLaserCharge` (narastające ładowanie) i `playLaserBeam`.
- **Mech chodzi po podłodze (`src/three/mechGait.ts`, `src/three/mechRig.ts`):**
  - stopy stoją na pokładzie i przestawiają się krokami, gdy ciało odjedzie za daleko;
  - nogi z IK (`solveLegIK`), biodra z podskokiem i przenoszeniem ciężaru nad stopę podporową;
  - ręce w kontrze do kroków, przechył w stronę ruchu, tułów i głowa za graczem;
  - natarcie to marsz w rytm kroków silnika z kurzem przy każdym tupnięciu;
  - przy namierzaniu działa mech szerzej się zapiera;
  - powrót na linię bossa krokami, z ograniczoną prędkością, bez dawnego bujania w powietrzu.
- **Dysze tylko do szybkich ruchów:**
  - płomienie z diamentami uderzeniowymi (`JetFlame`) w podeszwach i na naramiennikach;
  - odpalają przy przeskoku (najpierw dopalacz po przeciwnej stronie), w końcówce przysiadu do skoku, w locie i przy odwrocie;
  - przy zwykłym chodzie są wyłączone;
  - zapłon i odcięcie mają własny błysk i kłąb dymu, dźwięk `playJetIgnite`.
- **Transformacja:**
  - kadłub pęka świecącymi szczelinami i przegrzewa się na biało, zanim się rozpadnie;
  - rdzeń energii wznosi się w środek pierścienia części, a do każdej trzymanej części biegną łuki elektryczne;
  - segmenty statku rozpuszczają się, a z energii wyłaniają się części mecha;
  - całość składa się w powietrzu na dyszach podudzi, potem dysze gasną, a mech spada i ląduje z tąpnięciem;
  - kamera okrąża bossa i dociska przy wybuchu;
  - nowe dźwięki: `playEnergySurge`, `playArcCrackle`, `playPowerUp`.
- **Efekty:**
  - kurz, para i dym jako miękkie kłęby;
  - iskry z pęknięć w furii, cienie obu stóp;
  - trafienia w bossa migoczą zamiast stale barwić kadłub na pomarańczowo;
  - przy statku w fazie 1 kadłub pęka czerwono przed progiem fazy 2;
  - przy śmierci mech klęka z rosnącymi pęknięciami, a części rozlatują się i spalają.
- **Testy:** chód (kroki, marsz, tryb w powietrzu, sprężyna), IK nóg, przesunięcia kości, nowe etapy choreografii i ciągłość krzywych.

### 2026-12-20 — WITEK-OMEGA z modeli GLB: statek, transformacja „jak Transformers”, mech w ruchu
- **Modele:** `witek_ship.glb` (13 segmentów) i `witek_mech.glb` (11 części na szkielecie) w `public/models/`, sloty `witek_ship`/`witek_mech`. Proceduralny boss zostaje jako zapas, dopóki pliki się nie wczytają (`src/three/witekBoss.ts`).
- **Statek (faza 1):**
  - stoi nosem do gracza, dopasowany do rozstawu działek z silnika i przesunięty o 30 px w dół (`SHIP_MODEL_SHIFT`), żeby ogon mieścił się w kadrze;
  - działo na grzbiecie tylko śledzi gracza;
  - działka skrzydłowe celują, a zestrzelone odpadają jako płonące wraki;
  - szczypce się rozwierają, dysze migoczą.
- **Transformacja (5 s, `BOSS_TRANSFORM_TIME`):**
  - kamera najeżdża na bossa, a tło i efekty zwalniają do ok. 35%;
  - segmenty statku odrywają się, krążą wokół rdzenia i w białym błysku zamieniają się w części mecha;
  - części składają się kolejno (nogi, tors, ręce, naramienniki, głowa, działo) ze szczękiem, iskrami i wstrząsem, potem mech budzi się do życia;
  - na starcie znikają wrogie pociski, a gracz jest nietykalny do 0,5 s po transformacji.
- **Mech (fazy 2–3):** ok. 210 px wysokości, czyli tyle co statek.
  - Animacje szkieletu (`src/three/mechRig.ts`):
    - unoszenie z oddechem, głowa śledzi gracza;
    - przechył i praca nóg przy ruchu na boki;
    - przysiad przed szarżą, sama szarża i amortyzacja lądowania;
    - wzdrygnięcie przy trafieniu i niższa, czerwono pulsująca postawa w furii.
  - **Nowe manewry:**
    - **natarcie:** chód z klipu `walk` w rytm kroków silnika, tupnięcia z wstrząsem, kurzem i wachlarzem kul, potem odwrót na dyszach;
    - **skok miażdżący:** przysiad z czerwonym znacznikiem miejsca lądowania, lot ku kamerze, lądowanie z pierścieniem pocisków i falą, która zabiera tarczę.
  - Kolejność ruchów: faza 2 przeskok → natarcie → przeskok → skok; faza 3 łańcuch → skok → łańcuch → natarcie.
  - **Działo na barku** obraca się wokół zamka. Linia celowania i wiązka wychodzą z wylotu lufy i są rysowane ponad modelem.
- **Pancerz:** kule trafiające kadłub poza rdzeniem i działkami odbijają się iskrą bez obrażeń. Strzały w kolumnie przed rdzeniem liczą się jak trafienia w rdzeń, więc balans się nie zmienia.
- **Śmierć:** mech klęka, a potem rozpada się na płonące części.
- **Dźwięki:** `playMechStomp` (tupnięcia, lądowanie) i `playMechClank` (zaskakujące części).
- **Testy:** mapowanie i płynność choreografii, obrót kości, kolejność manewrów, natarcie, skok, czyszczenie pocisków przy transformacji, lufa i pancerz.

### 2026-12-19 — Cyberprzestrzeń: combo, magnes, ostrzeżenia przed atakami, nowe wybuchy
- **Mnożnik combo:**
  - zestrzelenia w odstępach do 2,5 s (`COMBO_WINDOW`) budują łańcuch, a co 4 zestrzelenia mnożnik punktów rośnie o 0,5, do ×4;
  - trafienie gracza (także w tarczę) albo przerwa zerują combo;
  - HUD pokazuje wynik oraz „COMBO n ×m” z paskiem pozostałego czasu, a w walce z bossem pozostaje minimalny.
- **Magnes:** kapsuły bliżej niż 130 px (`MAGNET_RADIUS`) same lecą do statku, coraz szybciej.
- **Ostrzeżenia przed atakami** (`getAttackTelegraphs`):
  - przez 0,4 s przed strzałem lufa wroga rozświetla się w kolorze jego pocisków, a wokół niej zaciska się pierścień;
  - tak samo działają działa skrzydłowe WITKA-OMEGA i jego rdzeń;
  - przed kurtyną pocisków rozświetla się cały rząd emiterów;
  - przed szarżą mecha czerwony pas z jodełką pokazuje, którędy przejdzie i w którą stronę.
- **Efekty trafień i wybuchów:**
  - błysk w miejscu trafienia w kolorze broni;
  - kula ognia (biel → pomarańcz → czerwień) z falą uderzeniową, a przy dużych celach większa, z wtórnymi wybuchami;
  - iskry to świecące smugi wzdłuż lotu zamiast kostek;
  - silnik zgłasza zdarzenia w `world.pendingFx`.
- **Testy:** progi mnożnika i punktacja łańcucha, wygasanie i zerwanie combo, magnes (bliska kapsuła zebrana, daleka nie), ostrzeżenia dla wrogów, dział, kurtyny i szarży.

### 2026-12-19 — Cyberprzestrzeń: kapsuła prędkości i kapsuła +1 segment tarczy
- **Kapsuła prędkości** (biała strzałka, `speed`):
  - statek jest szybszy o 15% (`SPEED_BOOST`) do utraty statku;
  - efekt się nie kumuluje, druga kapsuła daje +500 pkt;
  - przy przyspieszeniu płomienie są dłuższe, a w HUD widać znacznik „NAPĘD »» +15%”.
- **Kapsuła tarczy** (morski sześciokąt, `shield_max`):
  - dodaje jeden segment do maksymalnej tarczy i uzupełnia ją do pełna;
  - najwyżej +2 segmenty na bieg (`SHIELD_BONUS_MAX`), potem tylko uzupełnia;
  - dodatkowe segmenty zostają po utracie statku.
  - Dotychczasowa fioletowa kapsuła odnawiająca tarczę jest bez zmian.
- **Zrzuty z nosicieli:**
  - poziom 1: prędkość (62 s);
  - poziom 2: tarcza (55 s);
  - poziom 3: prędkość (45 s) i tarcza (75 s).

  Kapsuły broni bez zmian.
- **Checkpoint** zapamiętuje oba ulepszenia. Nowe pola są opcjonalne, więc starsze zapisy dalej działają.
- **Testy:** dokładnie +15% przesunięcia, brak kumulacji, utrata przyspieszenia razem ze statkiem, limit segmentów, checkpoint (też stary format), harmonogram zrzutów.

### 2026-12-19 — Cyberprzestrzeń: świecące pociski ze smugami, wraki, dysze wrogów
- **Pociski** (`src/three/shmupBullets.ts`, funkcja `bulletLook`): każdy ma biało-gorący rdzeń i addytywną poświatę leżącą na płaszczyźnie gry.
  - Strzały gracza ciągną smugę w kształcie komety, przeciwnie do kierunku lotu. Jej długość rośnie z prędkością i ma limit.
    - vulcan: biało-pomarańczowa kapsuła z pomarańczową smugą;
    - laser: cienki, biało-błękitny pocisk z długą błękitną smugą;
    - rakiety: zielona, migocząca smuga spalin.
  - Pociski wroga mają barwne, pulsujące halo z krótkim ogonkiem, więc widać, skąd lecą:
    - kule: pomarańczowe;
    - igły: różowe, wydłużone wzdłuż lotu;
    - plazma bossa: żółta, większa, „wrząca”.
  - Cztery pule `InstancedMesh` (rdzenie i poświaty) zastąpiły dwie. Limity pocisków są bez zmian.
- **Wraki:** zestrzelony wróg nie znika od razu.
  - Przez około 0,5 s widać biały błysk, potem gasnący żar. Kadłub czernieje, wiruje, spada, maleje i zostaje w tyle razem z przewijaniem.
  - Czołg zamiast wirować przechyla się i zapada w pokład.
  - Naraz jest najwyżej 12 wraków.
  - Silnik zgłasza zestrzelenia w `world.pendingKills`. Wrogowie, którzy wylecieli za ekran albo zniknęli przy zmianie poziomu, znikają jak dotąd.
- **Dysze wrogów:**
  - interceptor ma dwa fioletowe płomienie, bombowiec dwa pomarańczowe (pozycje zmierzone na ogonach modeli GLB);
  - zastępcze modele proceduralne też mają płomienie;
  - płomienie migoczą i wydłużają się z prędkością, a bombowiec w zawisie ma krótkie;
  - płomienie gasną, gdy statek staje się wrakiem.
- **Płomienie gracza:**
  - wydłużają się przy locie do przodu, skracają przy cofaniu i odchylają przy skręcie;
  - są osadzone na dyszach, więc przy skracaniu nie odrywają się od kadłuba.
- **Testy:**
  - `shmupBullets.test.ts`: smuga zawsze za pociskiem, długość z limitem, pulsowanie w granicach, rdzenie z kontrastem co najmniej 7:1 względem linii pokładu;
  - test silnika: zestrzelenie (też bombą EMP) trafia do `pendingKills`, a wylot za ekran nie.

### 2026-12-19 — Cyberprzestrzeń: neutralne tło, czytelna akcja
- **Paleta tła** (`src/three/shmupBackdrop.ts`): ciemny, matowy grafit o niskim kontraście z lekkim odcieniem poziomu:
  - poziom 1: chłodny;
  - poziom 2: ciepły;
  - poziom 3: fioletowy;
  - boss: czerwonawy.
  Kolory na ekranie mają tylko statki, pociski, kapsuły i wybuchy.
- **Linie i pasy pokładu:** jaskrawe błękitne i pomarańczowe linie oraz świecące grzbiety, w tych samych barwach co pociski, zastąpiły przygaszone szare. Nadal pokazują przewijanie.
- **Pokład:** tekstura płyt w samych szarościach, bez błękitnych pasków. Materiał matowy, bez odblasków, z łagodniejszą normal mapą.
- **Gwiazdy:** smugi lecą już tylko poza areną (nad polem walki wyglądały jak pociski), są ciemniejsze i jest ich o połowę mniej.
- **Wieżowce po bokach:** neony przyciemnione do 35%.
- **Barierki areny:** neutralne, nadal wyznaczają granice pola.
- **Światło:** neutralne wypełnienie i światło gracza (bez cyjanowej plamy na podłodze), gęstsza mgła w kolorze tła.
- **Cienie:** łagodniejsze, dopasowane do jaśniejszego pokładu.
- **Testy:** `shmupBackdrop.test.ts`:
  - tło, linie i grzbiety mają niskie nasycenie i są ciemne;
  - każdy kolor pocisku ma kontrast co najmniej 3:1 względem linii pokładu;
  - poziomy różnią się odcieniem.

### 2026-12-19 — Cyberprzestrzeń: cienie, czołgi przy ziemi, przechyły statków
- **Cienie** (`src/three/shmupGround.ts`, jedna pula `InstancedMesh`):
  - miękki cień na pokładzie pod graczem, latającymi wrogami i WITKIEM-OMEGA (statek i mech), odsunięty od światła kluczowego;
  - cień jest rzutowany wzdłuż promienia kamery, więc ma to samo przesunięcie na całym ekranie;
  - leży tuż nad grzbietami pokładu, bo na prawie czarnych płytach sam by nie był widoczny.
- **Czołgi (turret) przy ziemi:**
  - rysowane przy pokładzie, na promieniu kamery przez hitbox: to samo miejsce i ta sama wielkość na ekranie, z ciemnym cieniem kontaktowym;
  - w silniku jadą razem z przewijaną podłogą (`GROUND_UNIT_SCROLL_FACTOR`), więc się po niej nie ślizgają;
  - przejeżdżają ekran szybciej (129 zamiast 95 px/s w poziomach 1–2), a strzelają odpowiednio częściej, więc liczba strzałów na czołg się nie zmienia.
- **Przechył gracza:** sprężyna z lekkim odbiciem przy zmianie kierunku (do ok. 35°). Dziób skręca w stronę ruchu i pochyla się przy locie w przód. Tylko wygląd: `bankAngle` w silniku bez zmian.
- **Wrogowie:** dziób podąża za torem lotu (ukośne fale lecą dziobem naprzód, interceptor i scout wiją się nosem po łuku), a przechył wynika z przyspieszenia bocznego.
- **DEV:** `window.__cyberShadows` do sprawdzania cieni w Playwright.
- **Testy:** `shmupGround.test.ts` (promień kamery, brak ślizgania czołgu, prześwit nad grzbietami, kierunek cienia) i test jazdy oraz kadencji czołgu w `cyberspaceEngine.test.ts`.

### 2026-12-18 — Cyberprzestrzeń: modele statków z plików GLB
- **Nowe modele w `public/models/`:**
  - `shmup_player.glb`: myśliwiec gracza (statek_gracza);
  - `shmup_interceptor.glb`: Interceptor (fioletowy statek);
  - `shmup_heavy.glb`: Heavy (bombowiec);
  - `shmup_turret.glb`: Turret (czołg, który obraca się w stronę gracza).
  Scout, Carrier, Cruiser i WITEK-OMEGA zostają z brył.
- **Ułożenie:** `instantiateShmupGlb` (`src/three/shmupModels.ts`) kładzie model z pozy eksportu Tripo (dziób +Y) płasko pod kamerą z góry. Wrogowie są zwróceni dziobem do gracza. Rozmiary odpowiadają hitboxom silnika.
- **Efekty:** przy modelu gracza zostają proceduralne płomienie dysz i kopuła tarczy. Błysk trafienia i kolor broni działają przez emisję materiałów GLB.
- **Ładowanie:** modele wczytują się na końcu kolejki. Myśliwiec gracza podmienia się w trakcie walki, gdy plik dojdzie, a wrogowie dostają model przy następnym pojawieniu się. Bez plików zostają statki z brył.
- **Dekoder meshopt w GLTFLoaderze:** wczytują się pliki po gltfpack (fioletowy statek). Przy okazji naprawia to `industrial_shed.glb` (szopa), który dotąd się nie ładował.
- **Wydajność:** usuwanie zestrzelonych wrogów nie zwalnia już współdzielonej geometrii GLB (`userData.sharedGlbGeometry`), więc kolejne pojawienie się nie wymaga ponownego wgrania jej na GPU.

### 2026-12-13 — Prolog: animacje Fagatki i kamera na bohaterce
- **Nowe animacje (proceduralne, `src/three/prologueChoreography.ts`)**, wypiekane przy ładowaniu dla riga Tripo (ok. 10 ms):
  - `prolog_sen`: śpi na plecach z twarzą do pokoju, ręce na brzuchu, jedno kolano podciągnięte, spokojny oddech (pętla);
  - `prolog_zryw`: błysk implantu → skurcz (głowa w tył, szarpnięcie rąk), potem unosi się na łokciu z dłonią na czole i szybko oddycha; zaczyna się dokładnie w pozie snu;
  - `prolog_wstawanie`: siedzi na krawędzi koi z dłonią na oku, odpycha się od materaca, wstaje, chwieje się, opuszcza rękę, kręci głową i przechodzi w `wait`, a potem w mocap `look_around`.
- **Sekwencer klipów sterowany czasem prologu** (`ClipSequencer`), wagi zawsze sumują się do 1, przewijanie działa na dowolną sekundę.
- **Koja:** piętrowe łóżko było obrócone otwartym bokiem do ściany, więc Fagatki nie było widać z pokoju; teraz jest otwarte na pokój. Wysokość materaca liczona raycastem (Fagatka nie lewituje 20 cm nad materacem).
- **Kamera:** ujęcia 3–7 przestawione na bohaterkę (ustawienia od strony pokoju, najazd do wnętrza koi); w ujęciach 4–7 kamera śledzi jej głowę lub klatkę piersiową. Prolog trwa 34 s zamiast 31 s.
- **Światło:** chłodne wypełnienie na dolną koję, a gdy wstaje, przed nią; błysk implantu przyczepiony do kości prawego oka i zwrócony do kamery, z mniejszym rdzeniem i słabszym czerwonym zalaniem kadru.
- **Bez plików GLB** zostaje dotychczasowa postać z brył, ustawiona przy koi.
- **DEV:** `window.__prologue.debugSeek(t)` i `debugCamera(pos, look)` do podglądu kadrów.
- **Testy:** `prologueChoreography.test.ts` (ciągłość snu i zrywu, wstawanie bez przesuwania stóp, wagi sekwencera); wspólny szkielet testowy w `src/three/testRigFixture.ts`.

### 2026-12-13 — Fagatka w bieliźnie na start gry
- **Nowy model `public/models/fagatka_rano.glb`** (slot `player_underwear`): Fagatka w bieliźnie widoczna w prologu (w łóżku i po pobudce) oraz w Kapsule 4A, dopóki gracz nie podniesie kurtki (`tookJacket`); potem gra przełącza się na ubrany `fagatka.glb`.
- **Animacje:** model ma tylko klip `clap`, więc `wait`, `walk`, `look_around`, `greet_03`, `angry_01` i `cry` są kopiowane z `fagatka.glb`, a `run` z `kondzio.glb` (ten sam rig Tripo).
- **Chód:** skopiowany klip `walk` zastępuje chód z IK także wtedy, gdy trafi na model po jego wczytaniu (`refreshAuthoredWalk`); oba modele Fagatki dzielą maszynę stanów ruchu gracza (`isPlayerSlot`).
- **Prolog:** do czasu wczytania modelu w bieliźnie pokazuje ubraną Fagatkę i podmienia ją, gdy plik dojdzie.

### 2026-12-12 — Lista brakujących modeli 3D
- **Nowy plik `docs/tripo/lista_modeli.md`:** 45 modeli GLB w 4 priorytetach — postacie (Flager, Rysiek), cyberprzestrzeń (statek gracza, 6 wrogów, WITEK-OMEGA jako statek i mech), przedmioty fabularne i wystrój tła.
- **Dla każdego modelu:** nazwa pliku, wysokość, osobne węzły i klipy animacji.
- **Prompty do Tripo** dla Flagera, Ryśka i obu form WITEK-OMEGA.
- **Do podpięcia bez nowych modeli:** nieużywany `geforce_1080ti.glb` oraz epilog, który buduje z brył Fagatkę i Kondzia mimo istniejących plików GLB.

### 2026-12-10 — Cyberprzestrzeń: wolniejsza progresja, trudniejsze etapy, WITEK-OMEGA statek → mech
- **Broń od zera:**
  - start zawsze z poziomem 1 (pojedynczy pocisk do przodu), bez rakiet; `skrypty` podbijają tylko obrażenia;
  - kapsuła rakiet daje tylko rakiety, bez dodatkowego poziomu.
- **Trafienia — tarcza chroni broń:**
  - trafienie przy tarczy zabiera 1 segment tarczy;
  - trafienie bez tarczy zabiera statek i jedno ulepszenie (najpierw rakiety, potem poziom broni, min. 1), a tarcza wraca do pełna.
- **Etapy po ok. 2 min:**
  - 25+ fal na etap, nowe wejścia `sweep_left` / `sweep_right` (wrogowie wlatują z boku po skosie);
  - mnożniki `STAGE_DIFFICULTY`: HP wrogów ×1 / ×1,25 / ×1,5, szybsze strzały i pociski, szersze salwy na etapie 3.
- **Kapsuły broni:** 1 na etapie 1, 1 + rakiety na etapie 2, 2 na etapie 3. Pełne uzbrojenie dopiero pod koniec etapu 3.
- **WITEK-OMEGA (22 000 HP), 3 fazy:**
  - **Faza 1 — statek:** dotychczasowe ruchy i ataki.
  - **Przy 66% HP — transformacja (ok. 2,2 s):** nietykalny, działka skrzydłowe odpadają, statek składa się w mecha.
  - **Faza 2 — mech:**
    - szybki przelot z jednej krawędzi pola na drugą, po każdym okrąg 16 pocisków;
    - ciężkie działo na plecach: czerwona linia śledzi gracza (1,6 s), blokuje się i miga (0,5 s), potem wiązka niszczy statek jednym strzałem, także przy pełnej tarczy;
    - bomba EMP przerywa ładowanie działa.
  - **Faza 3 (od 33% HP) — mech w furii:** łańcuchy 2–3 przelotów, okręgi 24 pocisków w dwóch prędkościach, spirale, działo szybsze (1,1 s + 0,35 s).
- **Nowy model:** proceduralny mech (`buildWitekMech3D` w `shmupModels.ts`) z obrotowym działem na plecach, linią celowania, wiązką i smugą przelotu.
- **„Ponów od poziomu N”:** po porażce gra startuje od etapu (albo od bossa), na którym zginąłeś, z wyposażeniem z wejścia na ten etap.
- **Skrót DEV:** fazy 2 i 3 startują jako mech (ok. 60% i 25% HP).

### 2026-12-10 — Minimalny HUD walki w cyberprzestrzeni
- **Cały poziom aktu IV (etapy 1–3 i WITEK-OMEGA)** pokazuje tylko:
  - statki (życia) i segmenty tarczy w lewym górnym rogu;
  - pasek rdzenia WITEK-OMEGA z fazą u góry, gdy boss jest aktywny.
- **Usunięte z ekranu walki:** karta celu, pasek statystyk i ikony HUD gry, dolny panel (punkty, poziom, uzbrojenie, przyciski, podpowiedzi sterowania) oraz banery etapów.
- **Klawisze bez zmian:** X/B (EMP), Q (Kartofel-Bank), F (auto-ogień), P/Esc (pauza), M (dźwięk).
- **Nowy przycisk z okiem (lub klawisz H)** chowa HUD całkowicie i zostawia tylko półprzezroczysty przycisk powrotu.
  - Wybór jest zapamiętywany (`cyberblok4_cyber_hud_hidden_v1`).
  - Na dotyku joystick i przycisk EMP zostają, bo to sterowanie, nie HUD.
- **Pauza** ma własny przycisk obok przycisku z okiem (44 px na dotyku).
- **Kartofel-Bank** (gdy naładowany):
  - na dotyku okrągły przycisk nad EMP, widoczny także przy schowanym HUD;
  - na klawiaturze mały przycisk „[Q] Kartofel-Bank” w prawym dolnym rogu.

### 2026-12-10 — DEV: skrót do walki z WITEK-OMEGA
- **Ekran startowy:** przycisk „DEV · Walka z WITEK-OMEGA” (także na dotyku) otwiera wybór wyposażenia, a „Do walki” przenosi od razu do cyberprzestrzeni aktu IV.
- **Wybór przed walką (`BossTestModal.tsx`):**
  - Start: od etapu 1 albo przy bossie w fazie 1/2/3.
  - Przedmioty: naładowany Kartofel-Bank, Firewall v4, karta GTX 1080 Ti (brak / zamontowana — Złoty Krzem / oddana Flagerowi).
  - Decyzje fabularne: serwer schłodzony, reset biologiczny.
  - Cechy postaci 1–10.
  - Broń przy bossie: Vulcan/Laser, poziom 1–4, rakiety.
  - Podgląd tarcz, bomb, broni, bonusu obrażeń i bonusów specjalnych liczony przez silnik walki. Ostatni wybór jest zapamiętywany.
- **Logika (`src/game/bossTest.ts`):** stan aktu IV z wybranym wyposażeniem, `applyBossStart` (zastępuje kod czytający `?boss=1&phase=` w `Cyberspace3DViewport`; skrót w adresie działa dalej). Po porażce „Spróbuj ponownie” wraca z tym samym wyposażeniem.
- **Autozapis:** przebieg testowy nie nadpisuje slotu autozapisu; powrót do tytułu albo wczytanie zapisu kończy tryb testowy.
- **Testy:** `src/game/bossTest.test.ts` (6).

### 2026-12-10 — Spójna grafika aktów I i II (neon-noir + akcent lokacji)
- **Wspólna paleta (`src/three/kit/palette.ts`):** jeden zestaw neonów (`NEON`), ciepła żarówka (`WARM_BULB`), parametry bloomu i `getLocationLook(mapId, act, flags)` z mgłą, tłem, siłą otoczenia, ambient/hemi/key, kolorem świetlówek, akcentem, kolorem kanałów kablowych i siłą kałuż dla każdej lokacji. Czytają ją widok gry (mgła, tło, bloom), `worldScene.ts` (oświetlenie, świetlówki, kanały), kit (LED-y, plamy światła, pustka za drzwiami), dekoracje i prolog. Akcenty: kapsuła cyjan + magenta, korytarz zielona świetlówka + zimna biel, piwnica bursztyn, dziupla fiolet, szopa zimny LED + czerwień, ulica cyjan + magenta, zaułek fiolet + bursztyn. Serwerownia (akty IV–V) zachowuje swoje alarmowe/kriogeniczne światła.
- **Wnętrza bez ciepłego „słońca”:** podziemne lokacje mają chłodne, słabsze światło kluczowe (zamiast `0xffe4cc` 1.15) i mniej wypełnienia; kontrast dają świetlówki i neony. Ciepłe światło tylko z widocznych żarówek (kinkiety, żarówki w klatce).
- **Plamy światła TPP zgodne z lampami:** kapsuła — turkusowy panel zamiast ciepłego; szopa — zimny LED, mała ciepła żarówka w rogu; dziupla — fiolet, ciepła żarówka nad materacem.
- **Dziupla Danka:** własne ściany (sinoszary tynk nad śliwkową lamperią) zamiast brązowych z piwnicy, fioletowy kanał kablowy, neon „KONIEC JEST BLISKO”, dwie kałuże.
- **Szopa:** panele reklamowe z grafiką bilbordów z ulicy (jeden półżywy, jeden zepsuty) zamiast czarnych płyt, czerwony neon „NAPRAWA 24h”, pasek LED; usunięte zdublowane krokwie.
- **Korytarz i piwnica:** szyld „POZIOM -2” świeci (emisja powyżej progu bloomu), neon „KOTŁOWNIA” w piwnicy, kałuże błyszczą i odbijają neon jak na ulicy (PBR zamiast cel-shadingu).
- **Kapsuła:** magentowa poświata pod łóżkiem, widoczna także w kamerze izometrycznej.
- **Porządki:** ulica bez zdublowanego krawężnika i chodnika pod chodnikiem kitu; ściany pod skórą kitu bez podwójnych konturów; podłoże wokół wnętrz i pustka za drzwiami w kolorze mgły; usunięte nieużywane pola `ambientHex/floorHex/wallHex` z map.
- **Prolog:** ten sam bloom i grading co w grze, mgła i kolory świateł korytarza i kapsuły jak w rozgrywce (ujęcie z zewnątrz zostaje mgliste).
- **Testy:** `src/three/kit/palette.test.ts` (7).

### 2026-12-09 — Menu i HUD na smartfonie
- **HUD dotykowy (`HudOverlay.tsx`):** w lewym górnym rogu stała karta z celem w jednej linii (dotknięcie rozwija pełny tekst; zwinięta pomija nazwę miejsca, którą pokazuje nagłówek), HEP, kredytami, poziomem i paskiem XP. Wcześniej na dotyku cel i HEP były tylko w menu „…”. Karta znika na czas dialogów i modali, w poziomie zajmuje najwyżej ~44% szerokości. Popup „+XP” widoczny także na telefonie.
- **Przyciski HUD:** osobny przycisk Ekwipunku (z licznikiem punktów rozwoju) obok „…”; oba 44×44 px. Otwarte menu „…” leży nad przyciskami dotykowymi, ma tło zamykające po dotknięciu obok, w poziomie układa się w dwie kolumny; bez „Modeli 3D” i skrótów klawiszowych na dotyku.
- **Ekran startowy (`TitleScreen.tsx`):** przewija się, gdy nie mieści się w oknie (w poziomie przyciski były ucinane); w poziomie mniejsze logo i opis w dwóch liniach, w pionie przyciski na całą szerokość. Na dotyku bez „Pobierz projekt (.zip)”, bez stopki z WASD/Enter, a „Sterowanie” opisuje joystick i przyciski zamiast klawiatury.
- **Etykieta nad obiektem (`TopDown3DViewport.tsx`):** nie wychodzi poza ekran i nie wchodzi pod kartę celu.
- **Modale:** Pauza z safe-area, w poziomie w dwóch kolumnach (mieści się bez przewijania), bez ZIP i „Modeli 3D” na dotyku; Neo-Vinted, Zapis/Wczytaj i Stream na dotyku na cały ekran z safe-area; minigra routera z większymi polami. Cele dotyku w pikselach (44 px), bo na telefonach root ma 13 px i klasy w `rem` dawały ~36 px.
- **Nowy wariant CSS `touch-port:`** (dotyk + pion) obok `touch:` i `phone-land:`.

### 2026-12-09 — Akty I i II: błędy, balans i tempo
- **Danek (`danekQuest.ts`, `App.tsx`):** cykl 2 da się skończyć w Akcie III — gdy hologram Kondzia zniknął, kurz zbiera się z wentylatorów CRT w dziupli (ten sam przedmiot i flaga). Danek nie odkrywa już koparki za gracza: daje wskazówkę (`danekMinerTip`), którą realizuje się przy routerze w Piwnicy. Formy żeńskie z questa zamienione na męskie (Fagatka zostaje mężczyzną, jak w całym skrypcie).
- **Cele HUD (`rules.ts`):** Paczkomat, kram Ryśka i skrzynka Pauliny wskazują Zaułek za CyberBlokiem 4 (wcześniej „ulica”/„za szopą”). W Akcie I cel poboczny dopisuje „Główne: przepnij router w Piwnicy”. W Akcie II, gdy nic konkretnego nie czeka, HUD wylicza otwarte wątki i przypomina, że decyzja czeka przy hologramie.
- **Ostrzeżenia:** Relikt 1080 Ti zostaje na liście niedokończonych po sztuczce z Kartofel-Bankiem (karta czeka na serwis). Przycisk PUBG w Neo-Vinted otwiera potwierdzenie (`act1_pubg_confirm`) z listą otwartych wątków; „Jeszcze nie” wraca do gry.
- **Teksty zgodne z mechaniką:** podpisy trudności = faktyczne ST, jedna nazwa cechy CWANIACTWO; toasty z „+ Karta Serwisowa” faktycznie dają kartę; opisy nagród Fifiego i 1080 Ti bez obietnic, których gra nie spełnia; jeden podział kontraktu (60/40, po renegocjacji 70/30 = +15% wypłaty; ekran po streamie pokazywał „50/50”); dialogi z DDR4 mają warianty dla gracza, który go nie podniósł; Flager przy BLIK-u reaguje na to, co się naprawdę stało; ping bez sztywnej liczby; meta-tekst „wróć w Akcie II” zamieniony na fabularny.
- **Reakcje NPC w Akcie II:** Kondzio i Fagatka komentują stan sąsiada z 4B (obudzony / przestrojony / uciekł) i automatu (rozbity / alarm / darmowy przydział); „mój cwel” tylko po zdemaskowaniu Kondzia; nieudana renegocjacja 70/30 ma własną odpowiedź Kondzia (`act2_kondzio_7030_refused`). Cytat Kondzia w epilogu nie przypisuje mu już słów Fagatki.
- **Rysiek:** po spalonym blefie (180 K) znikają rabaty z oględzin karty. Ponowne odsłuchanie cynku Flagera nie ogłasza zadania od nowa.
- **Balans:** AUTONOMIA z zadań pobocznych w skali ścieżki głównej (Fifi +2, montaż karty +2, oddanie karty +1, reakcja techniczna +1 zamiast +15/+10/+15/+5); pasek w HUD skalowany do 10. XP zadań pobocznych Aktu I obniżone o ok. 1/3 (dokładny gracz wchodził w Akt II na poziomie 7–8). Przejęta koparka płaci 60 K zamiast 130 K. Sniffer na hologramie daje +1 do renegocjacji. E-fajki podnoszą ANTY-JULKA tylko do limitu cechy, a każde źródło zatrzymuje cechy na 10. Porażenie zaworem kozy i nuggetsy z elektrodami ranią tylko raz.
- **HEP:** nowy powtarzalny towar w Neo-Vinted „Elektrolity z Biedry” (40 K, +10% HEP); dotknięcie kabla 230 V w minigrze routera kosztuje 5% HEP.
- **Tempo:** „Daj mi chwilę, Kondzio” zawsze dostępne przy decyzji; drzwi do dziupli Danka i podpowiedź o szopie dopiero po przepięciu routera; wpis do dziennika na start wątku Melci; najdłuższe węzły podzielone lub skrócone.
- **Dokumentacja:** `DIALOGI_DRZEWKA.md` — nowa sekcja 18 z drzewem rozmów „Minority Control”.
- **Testy:** 10 nowych (`acts12.test.ts`) — łącznie 110/110.

### 2026-12-06 — Quest poboczny „Minority Control: Najlepszy Temat na Mieście” (Danek Jasnowidz)
- **Nowa lokacja — Dziupla Danka (`danek_den`, Poziom -2):** przerobiona suszarnia za nowymi drzwiami w dolnej ścianie Piwnicy (do Aktu III). Sznury z wydrukami z drukarki igłowej, materac, stos 6 monitorów CRT, drukarka igłowa na skrzynce, słoik z grzałką USB i **Tablica Apokalipsy** — mapa dzielnicy z pinezkami i czerwonymi kablami ze skrętki. W czasie wizji kropka „ANOMALIA KRYTYCZNA” pulsuje, a monitory i światło przechodzą w czerwień. Danek zniknął z Ulicy.
- **Danek siedzi po turecku (`proceduralGait.ts`):** nowe `bakePoseClip` wypieka z kości dwie pętle — `sit_cross` (nogi skrzyżowane, stopy pod przeciwległym kolanem, dłonie na kolanach, oddech) i `sit_trance` (głowa na piersi, ręce na podołku, wolniejszy oddech). `composeUpperBodyClip` skleja gest z siadem: tułów, ręce i głowa grają gest, a miednica i nogi zostają w siadzie — dzięki temu losowe gesty (`sit_look_around`, `sit_fold_arms`, `sit_agree`, `sit_frustrated_02`) nie stawiają go na nogi. `instantiateCustomGlb` przyjmuje nadpisania na instancję (`baseClip`, `ambientGestures`), w wizji Danek przechodzi w trans bez gestów.
- **Przebieg (`src/game/danekQuest.ts`):** 3 cykle — Akt I, II i III (przed streamem). Każdy: 3 składniki → warzenie w słoiku → trans i wizja → likwidacja drobiazgu z przeszłości (Efekt Motyla) → nagroda. Cykl 1: koncentrat z koparki, pył z kondensatorów 2018 od Ryśka (lub z worków e-odpadów), porost zza automatu albo kropla Cyber-Mleka; cel: zardzewiały bezpiecznik w transformatorze. Cykl 2: zgniły bajt, kurz z projektora Kondzia, kondensat z Cyber-Kozy; cel: fioletowy kabelek w Paczkomacie. Cykl 3: ozon ze skrzynki sieciowej, filtr z automatu, kondensat z rur w Zaułku; cel: budzik Sąsiada 4B (także gdy uciekł — dzwoni zza drzwi). Kwestie wprowadzenia i Ryśka dokładnie wg projektu.
- **Wpięcia zamiast przejmowania obiektów:** kroki questa to dodatkowe wybory `[Minority Control]` w istniejących rozmowach (koparka, Rysiek, automaty, transformator, Kondzio, koza, Paczkomat, Sąsiad...), widoczne tylko w danym etapie (nowe pole `showIfFlagValue`). Węzły bez wyborów dostają obok opcję „Dalej”/„Zostaw to”, więc zwykły przebieg tych scen się nie zmienia.
- **Mapa Anomalii:** nagrody za cykle odsłaniają 5 skrytek (`vent_stash.glb` z czerwonym znakiem oka): Korytarz, Piwnica, Ulica, Zaułek, szuflada Danka — po 20–30 K, 10 XP i sekret Poziomu -2 do dziennika. Za cykle: 40/50/60 XP i 25/35/45 K.
- **Cele i finał:** HUD prowadzi po składnikach na każdej mapie, kamera ze streamem ostrzega o niedokończonym cyklu, a ukończony quest dopisuje linijkę do epilogu. Wymiana składników zużywa 3 przedmioty naraz (`removeItem` przyjmuje listę).
- **Naprawa:** dolna ściana Piwnicy z dwoma otworami (schody + nowe drzwi) była brana za rząd podłogi i rysowana w ISO jako pełna ściana zasłaniająca pokój.
- **Prompty do Tripo:** `docs/tripo/danek_jasnowidz.md` — karta referencyjna Danka (hełm z folii miedzianej i elektrod EKG), prompty na model z klipami `sit_cross_legged`/`trance`, Tablicę Apokalipsy, stos CRT i słoik, z nazwami plików i slotów do podmiany.
- **Debug:** `?den=1` (opcjonalnie `&act=2` i `&danek=c2_gather`) startuje w dziupli.
- **Testy:** 5 nowych — łącznie 100/100.

### 2026-12-06 — Danek Jasnowidz: NPC na Ulicy z pełnym zestawem animacji
- **Nowa postać na Ulicy:** Danek Jasnowidz stoi na chodniku przed CyberBlokiem 4 (kafelek 6,2 — między automatem a workami z e-odpadami, na trasie od wyjścia z bloku do Zaułka). Pod [E] krótka, klimatyczna scena rozmowy, bez wpływu na statystyki i wątki. Slot podglądu modeli z Dysku jest znów wolny, więc Jasnowidz nie pojawia się już w kapsule ani w serwerowni.
- **Animacje:** plik z Dysku ma tylko jeden, bardzo sztywny klip (`wait.001`: głowa rusza się o 0,1°, palce wcale), więc całą grę aktorską przeniesiono z Kondzia i Fagatki — wszystkie postacie w grze mają ten sam szkielet Tripo (78 kości o tych samych nazwach). Jasnowidz dostaje `idle`, `look_around`, `fold_arms`, `agree`, `clap`, `frustrated_02`, `run` (Kondzio) oraz `greet_03` i `walk` (Fagatka).
- **Gesty co kilkanaście sekund (`customGlbRegistry.ts`):** nowe opcje `baseClip` i `ambientGestures` — postać stojąca w miejscu co 14–26 s wplata losowy gest (nigdy dwa razy pod rząd tego samego) i wraca do klipu bezczynności. Gest wywołany przez grę ma pierwszeństwo, a po nim odliczanie startuje od nowa. Mechanizm jest ogólny, więc można go włączyć też Sąsiadowi i Melci.
- **Naprawa przenoszenia klipów między modelami:** klipy Tripo mają tory dla wszystkich 78 kości w trzech kanałach, ale tory skali są zawsze równe 1, a z 78 torów przesunięcia rusza się tylko `Hip` — pozostałe 77 to stałe równe pozie spoczynkowej modelu **źródłowego**. Kopiowane dotąd w całości, narzucały modelowi docelowemu proporcje szkieletu źródła (uda, szyja, obojczyki rozjeżdżały się nawet o 0,077 przy wysokości ok. 1,0). Teraz tory skali i przesunięcia kości innych niż korzeń są odrzucane (bezstratnie ruchowo, klip chudnie o dwie trzecie torów), a ruch bioder przenosi się jako delta przeskalowana stosunkiem długości nóg. Dotyczy to także działającego wcześniej graftu `run` z Kondzia na Fagatkę.
- **Testy:** 9 nowych — łącznie 95/95.

### 2026-12-04 — Naturalny chód Fagatki
- **Chód z motion capture (`src/three/proceduralGait.ts`, `customGlbRegistry.ts`):** zamiast proceduralnego cyklu z IK (stale ugięte kolana, sztywny tułów, ręce jak wahadło) gra odtwarza własny klip `walk` z `fagatka.glb`. Klip jest mierzony przy wczytaniu (długość kroku z ruchu biodra, 2 cykle w klipie, faza lewej stopy) i sterowany wspólną fazą z prędkością ruchu, więc stopy nie ślizgają się po podłodze, a przejście chód ↔ jog jest zsynchronizowane krokami. Proceduralny chód zostaje jako zapas dla modeli bez klipu chodu.
- **Tempo:** pełne wychylenie / WASD to 1,28 pola/s (ok. 134 kroki/min) zamiast 1,41 (145 kroków/min, wyglądało na pośpiech); prędkość joggingu bez zmian (~2,9 pola/s). Jog nie jest już domieszywany do chodu przy normalnej prędkości.
- **Jog:** mniej przykucnięty (biodra niżej o 9% zamiast 10% długości nogi), mniejsze pochylenie, wyraźniejsze podbicie.
- **Testy:** 1 nowy — łącznie 86/86.

### 2026-12-04 — Lokacje: kit PBR, grading, Ulica i Zaułek od nowa
- **Kit wnętrz (`src/three/kit/`):** proceduralne tekstury PBR (kolor, normal map, roughness) zamiast płaskich kolorów: lamperia z pasem olejnym (kapsuła, korytarz, piwnica), perforowane panele (serwerownia), blacha falista (szopa); podłogi: wykładzina, lastryko, beton, płytki techniczne, deski. Do tego cokoły, gzymsy, sufity na 2,6–2,7 m, paski AO przy podłodze, suficie i w narożnikach, kałuże światła pod lampami i atlas naklejek (zacieki, graffiti, ogłoszenia, ślady butów). Geometria jest scalana per materiał (`GeometryBatcher`), żeby nie mnożyć wywołań rysowania.
- **Detale lokacji (`interiorDetail.ts`):** korytarz (skrzynki pocztowe, tablica ogłoszeń, hydrant, kaloryfer, domofony, korytka kablowe, wyjście ewakuacyjne zamknięte łańcuchem), piwnica (rury z zaworami, komórki lokatorskie, rozdzielnia, wodomierz), serwerownia (drabinki kablowe, klimatyzatory precyzyjne, butle gaśnicze), szopa (krokwie, tablica z narzędziami, opony, regał z farbami), kapsuła (domofon, wieszak, szafka na buty, lustro, półka, okno LED, lampki).
- **Ulica (`streetKit.ts`):** fasada CyberBloku 4 z mozaikowym cokołem i płytami wielkiej płyty, wnęka wejścia z numerem i tablicą „ul. Pionierów Cyfrowych”, zakratowane okna parteru, chodnik z płyt, krawężnik, wpusty, sygnalizator; w TPP 5 pięter z oświetlonymi oknami, balkonami, klimatyzatorami, antenami i ceglanym szczytem. **Zaułek:** ceglane ściany i wyższe kondygnacje w TPP.
- **Modele z assetów zamiast duplikatów:** drzwi mieszkań 4E/4F i drzwi ewakuacyjne w korytarzu to teraz instancje `door_iron.glb`, a latarnie po drugiej stronie Ulicy to `streetlamp.glb`; proceduralne odpowiedniki usunięto. Kit nie modeluje obiektów, które są w folderze assetów 3D.
- **Grading (`gradingPass.ts`):** po OutputPass lekka krzywa S, chłodne cienie i ciepłe światła, winieta, ziarno filmowe; na desktopie aberracja chromatyczna na brzegach (na telefonie wyłączona).
- **Odbicia otoczenia:** `scene.environmentIntensity` per lokacja (Ulica 0,5, Zaułek 0,55, wnętrza 0,85); wcześniej domyślne 1,0 robiło z mokrego asfaltu i ścian mleczną szarość (`material.envMapIntensity` jest przy `scene.environment` ignorowane).
- **Kamera TPP (`src/three/cameraProximity.ts`):** rekwizyty, w które wjedzie kamera (słupki przejścia, NPC, automaty), są na ten czas chowane; wcześniej np. pasek LED przy wyjściu z Zaułka z 0,3 m zalewał cały kadr poświatą. Światło „wylotu na Ulicę” w Zaułku odsunięte od ściany, a lampa nad paczkomatem przygaszona.
- **Testy:** 2 nowe — łącznie 85/85.

### 2026-12-04 — Jaśniejszy obraz
- Domyślna ekspozycja 1,04 → 1,3; mocniejsze światło otoczenia, półkula i klucz we wszystkich lokacjach; rzadsza mgła (0,03–0,038 zamiast 0,042–0,052). Suwak jasności w ustawieniach działa jak wcześniej, jako mnożnik.

### 2026-12-04 — Lokacje dopracowane pod kamerę TPP
- **Nowy moduł `src/three/tppDetail.ts`:** geometria widoczna tylko w TPP (widok ISO bez zmian, przełączanie w `TopDown3DViewport.tsx` przez `tppOnly`).
- **Kapsuła, korytarz, piwnica, serwerownia, szopa:** ściany ucięte w ISO (południowa i zachodnia) są w TPP domknięte panelami z cokołem, korytem kablowym i paskiem LED w kolorze lokacji; wyjścia poza mapę mają ciemny otwór z nadprożem i zielonym znakiem WYJŚCIE; dochodzą sufit (2,6 m) i belki stropowe co 3 pola. Bez pustki za postacią i nad nią.
- **Ulica:** za barierkami południowymi stoi rząd kamienic z oświetlonymi oknami, witrynami i neonami (KEBAB 24/7, LOMBARD, VAPE·CBD, SERWIS GSM, ŻABKA-X, rolety), dachowymi listwami neonowymi i markizami; na końcach jezdni są bloki (PACZKI, BAR MLECZNY), a dalej przeciwległy chodnik z latarniami co 6 pól.
- **Snopy światła:** addytywne stożki lamp świecą w TPP z 22% jasności, więc nie zasłaniają już widoku mlecznymi klinami z bliska.

### 2026-12-04 — Interfejs dopasowany do telefonów
- **Warianty CSS (`src/index.css`, `src/App.tsx`):** `touch:` (klasa `touch-ui` na `<html>`, gdy włączone sterowanie dotykowe) i `phone-land:` (telefon w poziomie, wysokość ≤ 540 px). Desktop bez zmian.
- **Karta postaci (`src/components/InventoryDrawer.tsx`):** na telefonie pełny ekran z marginesami pod notch, zwarty nagłówek z przyciskiem ✕ (44 px), zakładki „Postać / Ekwipunek / Dziennik” z licznikami, podsumowanie z PING / Kredyty / Autonomia / **HEP** (na czerwono przy lagu ≥ 120 ms i HEP < 60%), przyciski „+1” 44×44 px; w poziomie podsumowanie w jednym rzędzie, a cechy, ekwipunek i dziennik w dwóch kolumnach.
- **Dialogi (`src/components/DialogueBox.tsx`):** w poziomie dwie kolumny (rozmówca i głosy wewnętrzne po lewej, odpowiedzi po prawej, każda przewijana osobno); na dotyku większy tekst, odpowiedzi min. 44 px, bez klawiszowych numerów `[1]`, większe przyciski „Dalej / Kontynuuj”.
- **Podpowiedzi interakcji (`TopDown3DViewport.tsx`, `MobileTouchControls.tsx`):** na dotyku etykieta nad obiektem bez „[E / Pad A]”, a nad przyciskiem AKCJA opis czynności w 2 liniach zamiast uciętej nazwy.

### 2026-12-04 — Poprawki questów Aktu I i II
- **Punkt bez powrotu (`src/App.tsx`, `src/game/rules.ts`, `src/game/script.ts`):** Kamera w Akcie III ostrzega (Flager + toast z listą), jeśli są niedokończone zadania poboczne (`Relikt 1080 Ti`, `Echa z 2020`, `Czerwony Piksel`, `Biały Szum`, `Kartofel Pauliny`) — po transmisji nie ma powrotu na Ulicę. Nowa funkcja `getUnfinishedSideQuests`.
- **Cel Aktu II:** „Dokończ negocjacje z Hologramem Kondzia pośrodku kapsuły” (wcześniej błędnie „przy terminalu”).
- **Porażka testu o Fifiego:** nowa scena `act2_fifi_truth_fail` zamiast cichego przeskoku do logów.
- **Test GADANE o Paulinę:** sukces ustawia `paulinaGlitchProven`, co daje +1 do czerwonego testu 70/30 u Kondzia (wcześniej zwykła opcja dawała ten sam efekt fabularny bez rzutu).
- **Trudność:** `gpu_blind_repair` 7 → 8 (minimum nowej skali).
- **Testy:** 2 nowe — łącznie 83/83.

### 2026-12-04 — Rebalans mechaniki RPG
- **Skala trudności (`src/game/script.ts`, `src/game/rules.ts`):** Akt I obniżony do 8–9, Akt II bez zmian, kluczowe testy Aktów III–V podniesione do 11–13 (m.in. `flager_bluff` 13, `server_coolant`/`kevlar_routing_trace`/`dualsign_analysis` 12, `last_cig_farewell` 12); trudniejsze opcje streamu (10–11).
- **Nowe pasywki:** 4× SKRYPTY (anomalia routera, logi Kondzia, dysk Fifiego, routing WITEK-OMEGA) i 3× ANTY-JULEK przy twardych tekstach Flagera — zgodnie z opowiadaniem ANTY-JULEK to „rozumiem, czemu tak gada, i nie pękam”, a nie bunt przeciw mentorowi; w Akcie IV Fagatka sam pionizuje Flagera.
- **Zakończenia:** „Nowy Architekt” wymaga AUTONOMIA 6 + Czerwonego Testu ANTY-JULEK (11); „Symbioza” wymaga Czerwonego Testu SKRYPTY (11). Porażka zamyka daną ścieżkę, „Cisza Radiowa” zostaje zawsze dostępna.
- **Lag łącza:** PING ≥ 120 ms → −1, ≥ 180 ms → −2 do testów aktywnych (także w pojedynkach streamowych).
- **Wycieńczenie:** HEP < 60% → −1 LUTOWNICA i ruch ×0.88.
- **Powtórka Białego Testu:** zapisywana jest efektywna wartość (cecha + modyfikatory); test odblokowuje się po punkcie rozwoju albo po zdobyciu nowego modyfikatora.
- **Testy:** 5 nowych — łącznie 81/81 zaliczonych. Zaktualizowano [`MECHANIKA_CECH_BOHATERA.txt`](MECHANIKA_CECH_BOHATERA.txt).

### 2026-12-04 — Chód Fagatki w stylu UE5 i sterowanie jak w UE5 Third Person
- **Proceduralna animacja chodu i truchtu (`src/three/proceduralGait.ts`):**
  - Nowy generator cykli `ue5_walk_fwd` (~1.04 s) i `ue5_jog_fwd` (~0.68 s, z fazą lotu) wzorowanych na standardowym chodzie Manny/Quinn z UE5, wypiekanych do zwykłych `AnimationClip` dla szkieletu `fagatka.glb` (oraz innych humanoidów: Tripo `L_Thigh`, Mixamo, UE `thigh_l`).
  - Nogi z analitycznym IK 2-kostnym: kontakt piętą → stopa płasko → oderwanie pięty → odbicie z palców; stopa podporowa nie ślizga się po podłodze.
  - Ruch miednicy (bob, przenoszenie ciężaru, rotacja i przechył), kontr-rotacja klatki, lekkie pochylenie, stabilna głowa, ręce opuszczone wzdłuż ciała (bez A-pose) z naprzemiennym wymachem, miękkimi łokciami i lekko zgiętymi palcami.
- **Blendspace jak w UE5 (`src/three/customGlbRegistry.ts`):**
  - Dla postaci gracza: Idle (`wait`) ↔ Chód ↔ Trucht, płynnie wg prędkości; chód i trucht dzielą jedną fazę kroku liczoną z przebytego dystansu (distance matching).
  - Kroki (`sound.playStep`) odtwarzane dokładnie w momencie postawienia pięty (`consumeFootstep`).
- **Sterowanie (`src/game/locomotion.ts`, `src/components/TopDown3DViewport.tsx`):**
  - WASD / pełne wychylenie gałki = naturalny chód (~1.41 kafelka/s), Shift / Pad B / L3 / `BIEG` = trucht (~2.89 kafelka/s).
  - Przyspieszanie, hamowanie i skręcanie wzorowane na `CharacterMovement` z UE5 (`stepCharacterVelocity`), obrót postaci w stronę ruchu ze stałą prędkością (`stepYawTowards`), lekki przechył w zakrętach także podczas chodu.
- **Poprawki:** `activeVisualFx` trafia teraz do pętli gry (kopnięcie Melci przy `slap_glitch`); naprawiono typ animatora w prologu (`tsc` bez błędów).
- **Testy:** 7 nowych testów (generator chodu, ruch i obrót postaci) — łącznie 76/76 zaliczonych.
- Zaktualizowano prędkości w [`MECHANIKA_CECH_BOHATERA.txt`](MECHANIKA_CECH_BOHATERA.txt).

### 2026-12-04 — Swobodne obracanie kamery w trybie TPP
- **Obrót kamery 360° (`src/components/TopDown3DViewport.tsx`):**
  - Dodano pełną orbitę kamery TPP (`camYaw` + `camPitch` w zakresie `8°–53°`) z obsługą wielodotyku na ekranie (przeciąganie palcem po scenie równolegle z joystickiem i przyciskiem `BIEG`), prawego drążka na padzie (`lookX` / `lookY`) oraz przeciągania myszą na PC.
  - Dodano centrowanie kamery za plecami Fagatki (`C` na klawiaturze lub `R3` na padzie), a po ręcznym obrocie automatyczne podążanie kamery wstrzymuje się na `1.8 s`, aby nie walczyć z graczem.

## [APK 2026-12-03 (45 MB) — `/storage/emulated/0/Download/CyberBlok4-debug.apk`]

### 2026-12-03 — Dokumentacja mechaniki cech bohatera
- Utworzono [`MECHANIKA_CECH_BOHATERA.txt`](file:///data/user/0/com.agy/files/gra/MECHANIKA_CECH_BOHATERA.txt) — kompletny opis 5 głównych cech, archetypów, statystyk pomocniczych (`PING`, `Kredyty`, `Autonomia`, `HEP %`), debuffów (`Przydziałowe Nuggetsy`, `Julkizacja`), testów 2d6 (Białe/Czerwone/Pasywne), krzywej XP oraz wpływu cech na ruch i dialogi.

### 2026-12-03 — Konsolowe sterowanie TPP, sprint i animacja biegu
- **Kamera i ruch TPP (`src/game/locomotion.ts`, `src/components/TopDown3DViewport.tsx`):**
  - Ustawiono domyślny tryb kamery na **TPP (zza pleców Fagatki)** z automatycznym podążaniem za kierunkiem skrętu (bez ręcznego obracania kamerą i bez zawracania o 180° przy cofaniu).
  - Dodano *spring-arm* (`computeCameraWallClamp`) zapobiegający wchodzeniu kamery za ściany w małych pomieszczeniach (`capsule`, `corridor`, `shed`) oraz dynamiczne poszerzenie FOV podczas biegu.
  - Zachowano przełącznik do widoku izometrycznego (`ISO`) pod `V` / `Pad X` / przyciskiem kamery.
  - Dodano bezwładność rozpędzania/hamowania (`stepLocomotionVelocity`), przechył sylwetki na zakrętach i 3 progi prędkości: powolny chód, marsz i sprint (`Shift` / `Pad B` / `L3` / przycisk `BIEG`).
- **Animacja biegu (`src/three/customGlbRegistry.ts`, `src/three/bundledGlbLoader.ts`):**
  - Dodano `graftAnimationClipBetweenSlots` — przeszczepianie kompatybilnego klipu `run` z `kondzio.glb` na szkielet `fagatka.glb` w locie.
  - Rozszerzono `CustomGlbAnimator` o płynne przejścia `idle ↔ walk ↔ run` z synchronizacją `timeScale` do prędkości ruchu.
- **Sterowanie dotykowe (`src/components/MobileTouchControls.tsx`):**
  - Dodano przycisk **`BIEG`** (multi-touch równolegle z joystickiem) oraz wskaźnik `TPP` / `ISO` na przycisku kamery.
- **Testy (`src/game/rules.test.ts`):**
  - Dodano 3 testy jednostkowe dla matematyki ruchu TPP, progów chód/bieg i kolizji kamery ze ścianami (łącznie 37/37 testów zaliczonych).

### 2026-12-03 — Eksport drzew dialogowych
- Wygenerowano [`DIALOGI_DRZEWKA.md`](file:///data/user/0/com.agy/files/gra/DIALOGI_DRZEWKA.md) ze wszystkimi węzłami `DIALOGUES`, `STREAM_CALLERS` oraz `EPILOGUE_BEATS` (kopia robocza zapisana także w `/storage/emulated/0/Download/CyberBlok4_Dialogi.md`).

### 2026-12-03 — Niema cutscenka prologu 3D
- **Prolog (`src/components/PrologueCutscene.tsx`, `src/three/prologueScene.ts`, `src/game/audio.ts`, `src/App.tsx`, `src/game/types.ts`):**
  - Dodano stan `'prologue'` po kreacji postaci: 7 ujęć 3D (deszczowy CyberBlok 4 → korytarz Level -2 → Kapsuła 4A → Fagatka leżący na łóżku → czerwony błysk w oku z poświatą i wstrząsem → pobudka i przejście do `act1_intro_1`).
  - Dodano dedykowaną ścieżkę audio prologu oraz możliwość pominięcia (`Skip` / `Esc` / `Spacja` / `Pad B`).

### 2026-12-03 — Model Myszki Melci i animacja kopnięcia
- Podmieniono `public/models/melci.glb` na nowy model (`front_kick_02`, `fold_arms`, `angry_01`).
- Dodano obsługę `playOneShot` w `CustomGlbAnimator` i odpalanie kopnięcia na `street_melci` przy efekcie `slap_glitch`.

### 2026-12-03 — Poprawki dopasowania modali na małych ekranach
- Naprawiono rozciąganie poza ekran w `PredictiveLogsModal.tsx` (przypięty nagłówek i stopka, przewijana lista wpisów w `max-h-[90dvh]`) oraz dodano `max-h-[90dvh] overflow-y-auto` w `StatusModals.tsx` i `RouterMinigame.tsx`.

---

## [Wcześniejsze zmiany — zawarte w APK z 2026-12-03 08:25]
- **System relacji i tonów dialogów (`src/game/relationships.ts`, `src/game/script.ts`, `src/components/DialogueBox.tsx`):** dynamiczne `toneVariants` zależne od flag i statystyk oraz dyskretny tag relacji przy zachowaniu surowego klimatu.
- **Optymalizacje Android / WebView (`vite.config.ts`, `src/App.tsx`, `android/`):** R8/ProGuard, EdgeToEdge, podział paczek Rolldown, `React.lazy` dla modali, półrozdzielczościowy bloom i niższe cienie na mobile.
- **Synchronizacja animacji chodu (`src/game/rules.ts`, `src/three/customGlbRegistry.ts`, `src/components/TopDown3DViewport.tsx`):** `BASE_MOVE_SPEED = 2.2`, wygładzanie prędkości po kolizji, dynamiczne `timeScale` animacji `walk`.
- **Minimalistyczny HUD na smartfonie i suwak jasności (`src/game/display.ts`, `src/components/HudOverlay.tsx`, `src/components/DialogueBox.tsx`):** ukryty HUD w trybie dotykowym, regulacja ekspozycji, kompaktowe okno dialogowe mieszczące min. 4 opcje.
