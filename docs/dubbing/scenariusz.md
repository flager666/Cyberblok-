# Scenariusz dubbingu — CyberBlok 4

Wygenerowane przez `npx tsx scripts/export-dubbing.ts` — nie edytuj ręcznie.

Kwestii do nagrania: **422**, napisów: **1234**.

Nagrania AI robi `scripts/dubbing/generate.ts` (opis w `docs/dubbing/README.md`).

## Jak dodać nagranie ręcznie
1. Nagraj kwestię jako jeden plik (OGG/MP3) i wrzuć do `public/voice/pl/`.
2. Dopisz wpis do `public/voice/manifest.json`:
   ```json
   { "act1_intro_1": [{ "file": "pl/act1_intro_1.ogg", "textHash": "…" }] }
   ```
   Warianty tonu i inne języki: kolejne wpisy w tej samej tablicy.
3. Opcjonalnie `cues`: `[{ "start": 0.0, "end": 2.3 }, …]` w sekundach, po jednym na napis z listy poniżej.
   Bez nich napisy dzielą czas nagrania proporcjonalnie do długości zdań.

---

### act1_intro_1
**SYSTEM IMPLANTU** · plik `pl/act1_intro_1.ogg` · skrót `f139d368`  
_06:30 · Przymusowa aktualizacja siatkówki (nieopłacona od 3 miesięcy) · Kapsuła na Poziomie -2_

1. Zimny, błękitny impuls przebiega przez nerw wzrokowy.
2. Nad głową, wśród plątaniny kabli izolowanych szarą taśmą klejącą, mruga czerwona dioda awaryjna.
3. Otrzymano debuff „Przydziałowe Nuggetsy” (-20% prędkości, skurcz żołądka).

### act1_intro_2
**FLAGER** · plik `pl/act1_intro_2.ogg` · skrót `f7b859f0`  
_Łącze implantowe z trzaskiem zakłóceń_

1. Wstawaj, Misio, robota jest. Hajs się sam nie zrobi.

### act1_flager_a
**FLAGER** · plik `pl/act1_flager_a.ogg` · skrót `7d7ca624`

1. Zajebiście. Cieszę się, że u ciebie wszystko stabilnie.
2. Dobra, słuchaj, mamy problem.
3. Główny światłowód w twoim sektorze leży.
4. Jakiś dron transportowy wjebał się prosto w węzeł komunikacyjny.

### act1_flager_b
**FLAGER** · plik `pl/act1_flager_b.ogg` · skrót `9b210ddd`

1. Nie pyskuj, młody, bo ci zdalnie zablokuję kibel.
2. Główny światłowód w twoim sektorze leży.
3. Jakiś dron transportowy wjebał się prosto w węzeł komunikacyjny.

### act1_flager_haggle_win
**FLAGER** · plik `pl/act1_flager_haggle_win.ogg` · skrót `db46ed30`  
_Krótka cisza na łączu, słychać zirytowane prychnięcie_

1. Bezczelny się robisz na tych starych pamięciach...
2. Dobra, dorzucę trzydzieści ziko do bliczka, ale ma działać przed siódmą.
3. Główny światłowód w twoim sektorze leży — dron transportowy wjebał się w węzeł.

### act1_flager_haggle_fail
**FLAGER** · plik `pl/act1_flager_haggle_fail.ogg` · skrót `8b8f0bcf`  
_Śmiech suchy jak rdza_

1. Taryfa nocna? Chłopie, ty śpisz w kapsule na mój koszt.
2. Zrób to bez dyskusji, zanim ci podetnę przydział prądu.
3. Główny światłowód leży, bo dron wjebał się w węzeł komunikacyjny.

### act1_fagatka_witek
**FAGATKA** · plik `pl/act1_fagatka_witek.ogg` · skrót `1d6b1bf1`  
_Wstaje z koi, zahaczając głową o niski sufit kapsuły_

1. Znowu?! Przysięgam, te drony mają wgrany algorytm Witka.
2. Pamiętasz, jak w 2025 roku Witek rozwalił krzesłem ten kabel z Allegro za 25 zeta?

### act1_flager_cry
**FLAGER** · plik `pl/act1_flager_cry.ogg` · skrót `61e0f128`  
_Ton suchy jak stary laminat_

1. Pamiętam. I pamiętam, jak wtedy płakałeś.

### act1_flager_cry_win
**FLAGER** · plik `pl/act1_flager_cry_win.ogg` · skrót `19acfc6f`  
_Krótkie chrząknięcie po drugiej stronie łącza_

1. Dobra, dobra, pamięć to ty masz lepszą niż te twoje kości DDR4.
2. Słuchaj uważnie: musisz zejść do piwnicy i zresetować obejście na starym routerze.
3. Jak zewrzesz styki, to zjarasz kartę sieciową całego bloku.

### act1_flager_quest
**FLAGER** · plik `pl/act1_flager_quest.ogg` · skrót `91b36441`

1. Płakałeś.
2. A teraz słuchaj: musisz zejść do piwnicy i zresetować obejście na starym routerze.
3. Tylko ostrożnie.
4. Jak zewrzesz styki, to zjarasz kartę sieciową całego bloku.

### act1_bigos
**FAGATKA** · plik `pl/act1_bigos.ogg` · skrót `7b861ff6`

1. Zimny bigos z wtorku w wgniecionej menażce.
2. Obok leży kawałek tłustego papieru z zapisanym starym kuponem i stara grzałka oporowa.

### act1_overclock_win
**FAGATKA** · plik `pl/act1_overclock_win.ogg` · skrót `3d4e7e52`  
_Wentylator terminala wchodzi na wyższe obroty, ekran CRT świeci ostrzej_

1. Czysty lut.
2. Zmostkowałem dzielnik napięcia — terminal przestał doliczać marżę Sektora Alfa na Neo-Vinted,
3. a przy okazji ping spadł o 4 ms.

### act1_overclock_fail
**FAGATKA** · plik `pl/act1_overclock_fail.ogg` · skrót `aab0ddba`  
_Błękitna iskra strzela z obudowy_

1. Auć! Ręce mi jeszcze drżą po tych nuggetsach.
2. Lepiej podbić LUTOWNICĘ zanim spalę jedyny komputer w tej klitce.

### act1_bigos_taste
**FAGATKA** · plik `pl/act1_bigos_taste.ogg` · skrót `fe14522e`

1. Kapusta kiszona i kiełbasa syntetyczna drugiej kategorii.
2. Wciąż bije na głowę przydziałowe nuggetsy z automatu.

### act1_bed
**FAGATKA** · plik `pl/act1_bed.ogg` · skrót `53d5e5d8`

1. Koja sypialna.
2. Jeśli teraz się położę, Flager odpali mi zdalny budzik prosto w nerw wzrokowy.
3. Ale kratka wentylacyjna obok łóżka wygląda podejrzanie krzywo.

### act1_vent_found
**FAGATKA** · plik `pl/act1_vent_found.ogg` · skrót `788304f9`  
_Podważasz róg metalowej kratki — na podłodze kapsuły pojawia się ukryta kaseta techniczna_

1. Ha!
2. Poprzedni lokator zostawił pod kratką zaplombowaną kasetkę serwisową.
3. Leży na wierzchu pośrodku podłogi — muszę ją tylko otworzyć.

### act1_vent_miss
**FAGATKA** · plik `pl/act1_vent_miss.ogg` · skrót `6924564b`

1. Tylko kurz i stara folia po fajkach.
2. Może coś mi się przywidziało — wrócę tu, jak wyostrzę CWANIACTWO.

### act1_vent_stash
**SYSTEM IMPLANTU** · plik `pl/act1_vent_stash.ogg` · skrót `82365616`  
_Zaplombowana metalowa kasetka wyciągnięta spod kratki wentylacyjnej_

1. Zardzewiała kasetka z magnetycznym zamkiem szyfrowym.
2. W środku coś ciężkiego brzęczy.

### act1_stash_open
**FAGATKA** · plik `pl/act1_stash_open.ogg` · skrót `81ae4624`

1. Pękło jak suchy opłatek!
2. W środku leżało 60 kredytów w fizycznych tokenach i stary chip akceleratora kodu.
3. Poziom -2 jednak potrafi oddać.

### act1_stash_fail
**FAGATKA** · plik `pl/act1_stash_fail.ogg` · skrót `9aaf3b44`

1. Cholerstwo się zacięło.
2. Nie będę szarpał na siłę — podbiję statystykę i wrócę po ten łup.

### act1_ddr4_pickup
**SYSTEM IMPLANTU** · plik `pl/act1_ddr4_pickup.ogg` · skrót `3be0deda`

1. Zebrano: Skrzynka starych pamięci DDR4.
2. Kości z epoki sprzed wielkiego krachu — kolekcjonerzy na Neo-Vinted płacą za to żywą gotówką.

### act1_jacket_pickup
**FAGATKA** · plik `pl/act1_jacket_pickup.ogg` · skrót `8f2f5eef`

1. Kurtka z kapturem i stara lutownica w kieszeni.
2. Można schodzić na korytarz Poziomu -2 i do piwnicy.

### act1_need_jacket
**FAGATKA** · plik `pl/act1_need_jacket.ogg` · skrót `939a5c88`

1. Nie wyjdę na korytarz w samych gaciach i bez lutownicy.
2. Najpierw zgarnę kurtkę spod prawej ściany.

### act1_vending
**FAGATKA** · plik `pl/act1_vending.ogg` · skrót `ab6e152e`  
_Czerwony automat „NUGGETS 2031” buczy głośno, rzucając krwawą poświatę na mokry beton_

1. Automat z przydziałowymi nuggetsami.
2. To przez niego umieram od 6:30.
3. Pod dolną klapką widać serwisowy port diagnostyczny oraz kasetę z tokenami i tabletkami Gastro-Fix.

### act1_vending_hack_win
**SYSTEM IMPLANTU** · plik `pl/act1_vending_hack_win.ogg` · skrót `31305f35`  
_Czerwony ekran automatu gaśnie i rozbłyska czystą szmaragdową zielenią: [PRZYDZIAŁ OTWARTY]_

1. Z klapki wypada blister tabletek „Gastro-Fix 31”.
2. Łykasz jedną na miejscu — skurcze żołądka ustępują natychmiast, a zielona łuna zalewa korytarz.

### act1_vending_smash_win
**FAGATKA** · plik `pl/act1_vending_smash_win.ogg` · skrót `5fe0284d`  
_Z wnętrza sypią się pomarańczowe iskry, garść tokenów i zapasowy blister Gastro-Fix_

1. Czterdzieści pięć kredytów i lek na żołądek bez płacenia złodziejom z Sektora Alfa.
2. Automat trochę dymi, ale przynajmniej przestał buczeć.

### act1_vending_fail
**SYSTEM IMPLANTU** · plik `pl/act1_vending_fail.ogg` · skrót `966ec761`  
_Krótki pisk syreny, czerwony stroboskop na obudowie i przeskok ładunku po palcach_

1. WYKRYTO INGERENCJĘ // BLOKADA MECHANIZMU.
2. Prąd lekko wyprostował Ci fryzurę (-1 ANTY-JULEK).
3. Możesz spróbować ponownie po rozwinięciu statystyki.

### act1_vending_after_free
**FAGATKA** · plik `pl/act1_vending_after_free.ogg` · skrót `7bebf19b`

1. Automat świeci kojącą zielenią w trybie FREE MODE.
2. Żołądek już jak nowy, a cały Poziom -2 nie musi dzisiaj głodować.

### act1_vending_after_smashed
**FAGATKA** · plik `pl/act1_vending_after_smashed.ogg` · skrót `411853ba`

1. Wypatroszony wrak automatu posypuje korytarz pomarańczowymi iskrami.
2. Swoje już z niego wyciągnąłem.

### act1_neighbor
**SĄSIAD Z CELI 4B** · plik `pl/act1_neighbor.ogg` · skrót `360b1260`  
_Stoi pod drzwiami 4B w czarnej skórzanej kurtce, z czerwonym wizjerem na oku i papierosem w ustach_

1. Zrozum swoje wnętrze, a zhakujesz system... Oddech... Harmonia...
2. Sektor Alfa uczy nas spokoju...

### act1_neighbor_wake_win
**SĄSIAD Z CELI 4B** · plik `pl/act1_neighbor_wake_win.ogg` · skrót `0205efbc`  
_Mruga oczami, powoli zdejmuje świecące słuchawki i kładzie je obok maty_

1. Czekaj... jak długo ja tu siedziałem? Głowa mnie pęka.
2. Słuchaj, pracowałem kiedyś przy kablach w piwnicy.
3. Masz moją kartę serwisową ze schematem — i powiedz temu całemu Kondziowi,
4. jeśli go kiedyś spotkasz, że kończę z jego sektą.

### act1_neighbor_wake_fail
**SĄSIAD Z CELI 4B** · plik `pl/act1_neighbor_wake_fail.ogg` · skrót `1fba489c`  
_Uśmiecha się nieobecnie, pogłaśniając słuchawki_

1. Twoja złość to tylko wysoki ping duszy, bracie...
2. Oddychaj z Sektorem Alfa...

### act1_neighbor_reprog_win
**SĄSIAD Z CELI 4B** · plik `pl/act1_neighbor_reprog_win.ogg` · skrót `2035500b`  
_Diody na słuchawkach przeskakują z fioletu na ostry cyjan. Sąsiad prostuje plecy jak struna._

1. „Nie bądź jak Julek... Julek to stan umysłu...”
2. Kurde, ale mocny przekaz!
3. Masz tu trzydzieści kredytów za kalibrację kanału i mój stary schemat routera z piwnicy!

### act1_neighbor_reprog_fail
**FAGATKA** · plik `pl/act1_neighbor_reprog_fail.ogg` · skrót `7825caf9`

1. Zabezpieczone parowaniem Bluetooth 9.
2. Nie udało się podmienić strumienia zanim odwrócił głowę.

### act1_neighbor_fled_win
**SĄSIAD Z CELI 4B** · plik `pl/act1_neighbor_fled_win.ogg` · skrót `e47f0b71`  
_Zrywa się z krzykiem i zamyka za sobą pancerne drzwi celi 4B. Na pustej macie zostaje żółta karta._

1. Jezu, tylko nie odcinaj tlenu!!
2. Bierz kartę serwisową i daj mi spokój!!

### act1_neighbor_fagatka
**FAGATKA** · plik `pl/act1_neighbor_fagatka.ogg` · skrót `7144cdcc`

1. Znowu medytuje do podcastów Kondzia.
2. Sektor -2 się sypie, tynk leci na głowę, a typ szuka czakry między rurami od ścieków.

### act1_neighbor_after_awake
**SĄSIAD Z CELI 4B** · plik `pl/act1_neighbor_after_awake.ogg` · skrót `c30f708a`  
_Mruga nerwowo lewym okiem — w jego czerwonym wizjerze co chwilę miga jaskrawy baner reklamowy_

1. Dzięki za kubeł zimnej wody, Fagatka.
2. Słuchawki leżą wyłączone, ale ten cholerny wizjer dalej mi sypie prosto w oko chwilówkami z Sektora Alfa!
3. I jeszcze jeden martwy piksel mruga dokładnie na środku.

### act1_neighbor_after_awake — wariant 1
**SĄSIAD Z CELI 4B** · plik `pl/act1_neighbor_after_awake_v1.ogg` · skrót `4ece1564`  
_Uśmiecha się z ulgą, zerkając w stronę automatu, choć lewe oko wciąż mu drga od banerów_

1. Widziałem, co zrobiłeś z automatem — w końcu normalny chłop na tym piętrze!
2. Tylko ten pieprzony wizjer dalej mi pcha w oko chwilówki z Sektora
3. Alfa i jakiś martwy piksel mi mruga centralnie przed nosem.

### act1_neighbor_after_awake — wariant 2
**SĄSIAD Z CELI 4B** · plik `pl/act1_neighbor_after_awake_v2.ogg` · skrót `98347096`  
_Zerka nerwowo w stronę rozbitego automatu i cofa się pół kroku pod drzwi 4B_

1. Słuchawki wyłączyłem, ale po tym, jak rozwaliłeś automat, to się trochę boję ciebie o coś prosić...
2. Ten wizjer dalej mi sypie w oko chwilówkami Sektora Alfa, a czerwony piksel nie daje nawet zasnąć.

### act1_neighbor_after_reprog
**SĄSIAD Z CELI 4B** · plik `pl/act1_neighbor_after_reprog.ogg` · skrót `309f681d`  
_Stoi wyprostowany jak struna, ale co 15 sekund krzywi się od czerwonego błysku w wizjerze_

1. „Wstawaj, brudasie, hajs się sam nie zrobi...”
2. Kurde, ta nowa mantra stawia do pionu!
3. Tylko wizjer dostał od niej czkawki
4. — Sektor Alfa dalej mi wciska w oko chwilówki i jakiś czerwony piksel mruga bez przerwy.

### act1_neighbor_after_fled
**FAGATKA** · plik `pl/act1_neighbor_after_fled.ogg` · skrót `6e145c23`

1. Pusta mata po Sąsiedzie 4B i pomięta kartka z napisem „Wyszłem po spokój, nie pukać”.
2. Flager byłby ze mnie dumny.

### redpixel_intro
**SĄSIAD Z CELI 4B** · plik `pl/redpixel_intro.ogg` · skrót `13576d0e`  
_Zsuwa na sekundę krawędź wizjera — na bocznej obudowie widać dolutowany miniaturowy chip Sektora Alfa_

1. Byle tylko nie skasować mi kalibracji z 2024 roku, bo znowu będę widział korytarz w 240p.
2. Jak wyciągniesz czysty filtr `hosts.alfablok` z routera w piwnicy albo ze skrzynki na ulicy,
3. to wgrasz mi łatkę bez cięcia.
4. Albo znajdź opornik 470 Ω w tych workach z elektrośmieciami na górze i utnij temu cholerstwu prąd.

### redpixel_hub
**SĄSIAD Z CELI 4B** · plik `pl/redpixel_hub.ogg` · skrót `f6604a24`  
_Czerwona dioda wizjera mruga nerwowo w rytmie korporacyjnego dżingla „KREDYT-TLEN 0%”_

1. I jak, Fagatka?
2. Znalazłeś coś na ten czerwony piksel i reklamy Sektora Alfa, czy robimy to na żywioł?

### redpixel_hub — wariant 1 (hostile/tense)
**SĄSIAD Z CELI 4B** · plik `pl/redpixel_hub_v1.ogg` · skrót `8650ad53`  
_Trzyma rękę blisko oprawki wizjera, jakby obawiał się, że zaraz mu go wyrwiesz_

1. Tylko ostrożnie z łapami, dobra?
2. Masz w ogóle jakiś konkret na ten adware, czy chcesz mi to załatwić tak jak ten automat?

### redpixel_hub — wariant 2 (warm/trusted)
**SĄSIAD Z CELI 4B** · plik `pl/redpixel_hub_v2.ogg` · skrót `38b3211e`  
_Wyciąga z kieszeni paczkę szlugów i patrzy na ciebie z wyraźną nadzieją_

1. No, nareszcie! Masz już ten filtr albo opornik, czy lecimy na żywioł?
2. W twoich rękach to chociaż wiem, że nie oślepnę.

### redpixel_dns_win
**SĄSIAD Z CELI 4B** · plik `pl/redpixel_dns_win.ogg` · skrót `e85ef418`  
_Czerwona poświata wizjera przechodzi w kojącą, czystą zieleń. Sąsiad wypuszcza długi obłok dymu._

1. O kurczę... Cisza!
2. Zero banerów, zero chwilówek, nawet martwy piksel zgasł!
3. Jesteś magik, Fagatka.
4. Łap czterdzieści pięć kredytów i ostatnią paczkę analogowych „Mocnych 2031” — jeszcze ci się przydadzą.

### redpixel_dns_fail
**SĄSIAD Z CELI 4B** · plik `pl/redpixel_dns_fail.ogg` · skrót `0a953fc6`  
_Z wizjera rozlega się 8-bitowy dżingiel reklamowy o 200% głośności_

1. Ała! Wyskoczył mi na całe oko kupon na sojowe nuggetsy!
2. Bez czystego pliku `hosts.alfablok` z Piwnicy albo skrzynki na Ulicy ten firewall Sektora Alfa nas nie puści.

### redpixel_solder_win
**SĄSIAD Z CELI 4B** · plik `pl/redpixel_solder_win.ogg` · skrót `6f8b3527`  
_Kłębek dymu z kalafonii, delikatne kliknięcie — wizjer zapala się ciepłym, stabilnym bursztynem_

1. Czysta robota!
2. Nawet nie poczułem gorąca, a ten syf wreszcie zniknął z siatkówki.
3. A ten wylutowany chip weź sobie na pamiątkę — na obudowie ma numer seryjny Sektora Alfa.
4. Kondzio na bank nie chciałby, żeby ktoś go pokazał na głos.

### redpixel_solder_fail
**FAGATKA** · plik `pl/redpixel_solder_fail.ogg` · skrót `f1400967`

1. Iskra przeskoczyła po obudowie wizjera!
2. Bez porządnego opornika 470 Ω z worków e-odpadów na Ulicy spalę mu całą optykę.

### redpixel_hijack_win
**SĄSIAD Z CELI 4B** · plik `pl/redpixel_hijack_win.ogg` · skrót `e88eccca`  
_Wizjer rozbłyska neonowym fioletem z przewijającym się napisem „STREAM FAGATKI 20:00 — WBIJAJ!”_

1. Eee... nie ma już chwilówek, ale dlaczego w rogu oka lata mi reklama twojego kanału?
2. Dobra, przynajmniej nie miga na czerwono.
3. Masz tu sześćdziesiąt kredytów za fatygę, cwaniaku.

### redpixel_hijack_fail
**SĄSIAD Z CELI 4B** · plik `pl/redpixel_hijack_fail.ogg` · skrót `23b76072`  
_Patrzy podejrzliwie znad oprawki wizjera_

1. Ej, widzę w logu, że próbujesz mi wkleić link do swojego kanału!
2. O nie, na taki „serwis” się nie piszę.
3. Zrób to porządnie albo wcale.

### redpixel_tape_win
**SĄSIAD Z CELI 4B** · plik `pl/redpixel_tape_win.ogg` · skrót `3bcb6070`  
_Czarny pasek taśmy izolacyjnej równo przykrywa dolną krawędź wizjera. Światło wyraźnie przygasa._

1. No... w sumie nic już nie mruga.
2. Kąt widzenia spadł o trzydzieści procent, ale przynajmniej mam spokój w głowie.
3. Dzięki za twardy reset, Fagatka.

### redpixel_tape_fail
**SĄSIAD Z CELI 4B** · plik `pl/redpixel_tape_fail.ogg` · skrót `4952f124`

1. Spokojnie z tą taśmą! Jeszcze mi rzęsy wyrwiesz!
2. Przyjdź z lutownicą albo kablem, jak człowiek.

### redpixel_after_done
**SĄSIAD Z CELI 4B** · plik `pl/redpixel_after_done.ogg` · skrót `f427328e`

1. Wizjer śmiga bez ani jednego spamu od Sektora Alfa.
2. Jak kiedyś będziesz potrzebować wsparcia na korytarzu Poziomu -2, mów śmiało, Fagatka.

### redpixel_after_done — wariant 1
**SĄSIAD Z CELI 4B** · plik `pl/redpixel_after_done_v1.ogg` · skrót `4291fb5f`  
_W fioletowej poświacie wizjera powoli przesuwa się napis „STREAM FAGATKI 20:00”_

1. Spamu od korpo już nie ma, fakt, ale twój baner lata mi po lewym oku jak mucha.
2. Dobrze, że chociaż zapłaciłem raz, cwaniaku — więcej tu przy moim wizjerze nie grzeb.

### redpixel_after_done — wariant 2
**SĄSIAD Z CELI 4B** · plik `pl/redpixel_after_done_v2.ogg` · skrót `0df58f99`  
_Przekrzywia głowę, żeby spojrzeć na ciebie ponad paskiem czarnej taśmy izolacyjnej_

1. No cóż... pół korytarza mam w ciemnościach, ale przynajmniej nic mi po głowie nie miga.
2. Taśma izolacyjna trzyma mocniej niż obietnice Sektora Alfa.

### redpixel_after_done — wariant 3 (trusted)
**SĄSIAD Z CELI 4B** · plik `pl/redpixel_after_done_v3.ogg` · skrót `2a15d726`  
_Kiwa głową z wyraźną wdzięcznością i wyciąga papierosa_

1. Obraz jak żyleta, zero chwilówek, zero szumu.
2. Jakby na tym piętrze kiedykolwiek było gorąco — drzwi 4B masz zawsze otwarte, Fagatka.
3. Swój chłop jesteś.

### redpixel_router_hosts
**SYSTEM IMPLANTU** · plik `pl/redpixel_router_hosts.ogg` · skrót `0837dd48`  
_Router działa stabilnie · W buforze diagnostycznym miga lista czarnych domen Sektora Alfa_

1. WĘZEŁ KOMUNIKACYJNY POZIOMU -2 // STATUS: ONLINE.
2. Zauważasz w tablicy routingu gotową listę filtrów reklamowych Sektora Alfa
3. — idealną do oczyszczenia wizjera Sąsiada 4B.

### act1_router_prep
**SYSTEM IMPLANTU** · plik `pl/act1_router_prep.ogg` · skrót `bcbb8db7`  
_Skrzynka rozdzielcza wygląda jak spaghetti po brutalnej wojnie domowej. Obok leży rozbity dron transportowy._

1. WĘZEŁ KOMUNIKACYJNY POZIOMU -2 // STATUS: ZERWANE ŁĄCZE.
2. Dron transportowy z „nowym algorytmem od Witka” wbił się prosto w szafę,
3. wyrywając kolorowe pętle światłowodów.

### act1_drone_salvage_win
**FAGATKA** · plik `pl/act1_drone_salvage_win.ogg` · skrót `8480ed68`  
_Podważasz przypaloną pokrywę drona — na kości pamięci pulsuje rdzawy ciąg 0xW1T3K_

1. Miałem rację! Ten dron wcale nie stracił GPS-u.
2. Ktoś nadpisał mu wektor lotu rdzawym nagłówkiem 0xW1T3K, żeby przywalił dokładnie w nasz światłowód.
3. Kondensatory pójdą za 40 K, a koprocesor przyda się do skryptów.

### act1_drone_salvage_fail
**FAGATKA** · plik `pl/act1_drone_salvage_fail.ogg` · skrót `d34b2bf0`

1. Śruby w pancerzu drona stopiły się od uderzenia.
2. Bez pewniejszej ręki z LUTOWNICĄ nie wyciągnę modułu w całości.

### act1_router_bypass_fail
**FAGATKA** · plik `pl/act1_router_bypass_fail.ogg` · skrót `a898d4a9`

1. Styki są zbyt zaśniedziałe na szybki numer.
2. Mogę po prostu otworzyć skrzynkę i spiąć kable ręcznie.

### act1_miner_found
**FAGATKA** · plik `pl/act1_miner_found.ogg` · skrót `f1476cda`  
_Za rurą ciepłowniczą w prawym rogu piwnicy rozbłyska rząd pomarańczowych diod GPU_

1. No proszę!
2. Ktoś podpiął w rogu piwnicy nielegalną koparkę krypto prosto pod światłowód naszego bloku.
3. Dlatego ping tak skacze!

### act1_miner_miss
**FAGATKA** · plik `pl/act1_miner_miss.ogg` · skrót `07d6d7ac`

1. Ciemno tu jak w dupie u Witka — sam szum rur.
2. Może jak podbiję CWANIACTWO, wyłapię źródło tego brzęczenia.

### act1_miner
**SYSTEM IMPLANTU** · plik `pl/act1_miner.ogg` · skrót `33d14756`  
_Otwarty stelaż z czterema gorącymi kartami GPU buczy w rogu piwnicy_

1. NIELEGALNA KOPARKA KRYPTO (Węzeł Pasożytniczy).
2. Ciągnie 40% pasma Poziomu -2 i podgrzewa kable.

### act1_miner_cut_win
**FAGATKA** · plik `pl/act1_miner_cut_win.ogg` · skrót `6ae3112a`  
_Wentylatory cichną, pomarańczowe diody gasną jedna po drugiej_

1. Koniec darmowego prądu, cwaniaczku.
2. Od razu czuć na linii, że opóźnienia spadły o osiem milisekund.

### act1_miner_hijack_win
**FAGATKA** · plik `pl/act1_miner_hijack_win.ogg` · skrót `a21aee28`  
_Diody koparki przeskakują na błękitny cyjan — portfel implantowy pika potwierdzeniem przelewu_

1. Sto trzydzieści kredytów z nieodebranego bufora.
2. Kto znalazł, ten bierze — jak to mówi Flager, nigdy nie bądź jak Julek.

### act1_miner_fail
**FAGATKA** · plik `pl/act1_miner_fail.ogg` · skrót `6244025e`

1. Obudowa parzy w łapy, a skrypt odrzucił certyfikat.
2. Trzeba tu wrócić lepiej przygotowanym.

### act1_miner_after_cut
**FAGATKA** · plik `pl/act1_miner_after_cut.ogg` · skrót `9db99238`

1. Zimny, martwy stelaż po lewej koparce.
2. Przynajmniej już nie dławi naszego światłowodu.

### act1_miner_after_hijacked
**FAGATKA** · plik `pl/act1_miner_after_hijacked.ogg` · skrót `20fbf363`

1. Moja własna cyjanowa koparka cicho mruczy w kącie piwnicy.
2. Oby Flager nie sprawdził licznika za szybko.

### act1_router_anomaly
**SYSTEM IMPLANTU** · plik `pl/act1_router_anomaly.ogg` · skrót `d541d814`  
_Na pół sekundy monitor routera zalewa rdzawy zrzut pamięci_

1. ERR_0xW1T3K // SELF-REPLICATING PIXEL — Wykryto nienaturalną sygnaturę w nagłówkach pakietów.
2. Zanim klikniesz główny przełącznik, możesz zbadać log.

### act1_router_flager_ignore
**FLAGER** · plik `pl/act1_router_flager_ignore.ogg` · skrót `33d220af`

1. Zignoruj to, pewnie śmieci z systemu predykcyjnego.
2. Rób swoje i przełączaj światłowód.

### act1_router_done
**FAGATKA** · plik `pl/act1_router_done.ogg` · skrót `9b922749`  
_Kontrolka zmienia kolor z czerwieni na zieleń. Dźwięk przywróconej sieci._

1. Ping zjechał tak nisko, że ten blok tego nie pamięta. Jestem geniuszem.

### act1_flager_blik
**FLAGER** · plik `pl/act1_flager_blik.ogg` · skrót `dfd6dbb5`

1. Jesteś cwelem, ale moim cwelem.
2. Masz tu bliczka na szlugi.
3. Tytuł przelewu: „szlugi i obladzanie”.

### act1_flager_blik — wariant 1 (tense/hostile)
**FLAGER** · plik `pl/act1_flager_blik_v1.ogg` · skrót `a5a599db`  
_Ton lodowaty, bez cienia żartu_

1. Wreszcie.
2. Po tym twoim porannym pyskowaniu myślałem, że zjarasz całą piwnicę.
3. Masz bliczka na szlugi — i nie każ mi więcej czekać.

### act1_flager_blik — wariant 2 (tense/hostile)
**FLAGER** · plik `pl/act1_flager_blik_v2.ogg` · skrót `3401aa55`  
_Ton lodowaty, bez cienia żartu_

1. Wreszcie. Już myślałem, że zjarasz całą piwnicę.
2. Masz bliczka na szlugi — i nie każ mi więcej czekać.

### act1_flager_blik — wariant 3 (warm/trusted)
**FLAGER** · plik `pl/act1_flager_blik_v3.ogg` · skrót `16b07bd5`  
_W słuchawce słychać krótkie, niemal zadowolone prychnięcie_

1. Dobra robota, młody. Drogo mnie kosztujesz, ale przynajmniej działa.
2. Masz tu bliczka na szlugi razem z tą twoją premią nocną, tytuł jak zawsze: „szlugi i obladzanie”.

### act1_flager_blik — wariant 4 (warm/trusted)
**FLAGER** · plik `pl/act1_flager_blik_v4.ogg` · skrót `f1cb9648`  
_W słuchawce słychać krótkie, niemal zadowolone prychnięcie_

1. Dobra robota, młody — czysto i bez marudzenia.
2. Może jeszcze będą z ciebie ludzie.
3. Masz tu bliczka na szlugi, tytuł jak zawsze: „szlugi i obladzanie”.

### act1_fagatka_ddr4_chat
**FAGATKA** · plik `pl/act1_fagatka_ddr4_chat.ogg` · skrót `e41a6d07`

1. Dzięki. A tak w ogóle, mamy dzisiaj jakiś grupowy byznes?
2. Znalazłem skrzynkę starych pamięci DDR4.

### act1_fagatka_ddr4_chat — wariant 1
**FAGATKA** · plik `pl/act1_fagatka_ddr4_chat_v1.ogg` · skrót `24f1ebf1`

1. Dzięki. A tak w ogóle, mamy dzisiaj jakiś grupowy byznes?
2. W kapsule stoi karton ze starymi DDR4, jeszcze do niego nie zajrzałem.

### act1_flager_secret_win
**FLAGER** · plik `pl/act1_flager_secret_win.ogg` · skrót `2e292d3a`  
_Chwila ciszy i ciężkie westchnienie w mikrofon_

1. Skąd ty... Dobra, młody, zamknij jadaczkę, ale powiem ci jedno:
2. jak Kondzio kiedyś się odezwie, nie wierz w jego gadkę o „przypadkowym backdoorze”.
3. W 2023 sam sprzedawał nasze dane pod ruch w Sektorze Alfa.
4. Zapamiętaj to.

### act1_flager_julek
**FLAGER** · plik `pl/act1_flager_julek.ogg` · skrót `93b69b91`

1. Wystaw te DDR4 na Neo-Vinted, kolekcjonerzy kupią wszystko.
2. Tylko nie rozwal tego hajsu od razu.
3. Pamiętasz, co ustaliliśmy? Nigdy nie bądź jak Julek.
4. Julek to stan umysłu.

### act1_flager_julek — wariant 1
**FLAGER** · plik `pl/act1_flager_julek_v1.ogg` · skrót `2817f797`

1. To zgarnij ten karton z kapsuły i wystaw te DDR4 na Neo-Vinted, kolekcjonerzy kupią wszystko.
2. Tylko nie rozwal tego hajsu od razu.
3. Pamiętasz, co ustaliliśmy? Nigdy nie bądź jak Julek.
4. Julek to stan umysłu.

### act1_flager_julek — wariant 2 (julkizacja)
**FLAGER** · plik `pl/act1_flager_julek_v2.ogg` · skrót `8099f61f`  
_Przez trzask łącza przebija szczera irytacja_

1. Wystaw te DDR4 na Neo-Vinted i w końcu weź się w garść, bo gadasz dziś jak textbookowy Julek.
2. Jedna wypłata i już widzę, jak przepalasz wszystko w pół godziny.
3. Ogarnij łeb i wracaj do kapsuły.

### act1_flager_julek — wariant 3 (warm/trusted)
**FLAGER** · plik `pl/act1_flager_julek_v3.ogg` · skrót `544688ff`

1. Puść te DDR4 na Neo-Vinted — kolekcjonerzy zeżrą je z pocałowaniem ręki.
2. Tylko pilnuj marży i nie rób z siebie Julka.
3. Wbijaj do lobby, jak się ogarniesz.

### act1_pubg_confirm
**SYSTEM IMPLANTU** · plik `pl/act1_pubg_confirm.ogg` · skrót `10eeaa13`  
_Kursor wisi nad ikoną PUBG. Wentylator terminala cichnie, jakby na coś czekał._

1. Odpalenie PUBG zaczyna dłuższą scenę fabularną (Akt II), której nie da się przerwać w połowie.
2. Otwarte wątki poczekają na ciebie po rozmowie — ale jeśli chcesz jeszcze coś domknąć, teraz jest dobry moment.

### act2_pubg_freeze
**SYSTEM IMPLANTU** · plik `pl/act2_pubg_freeze.ogg` · skrót `856d1460`  
_Na ekranie samolot transportowy PUBG... Nagle obraz zamarza. Całą kapsułę zalewa ostry, fioletowy impuls._

1. UTRACONO POŁĄCZENIE Z LOBBY // WYKRYTO ZEWNĘTRZNY PROTOKÓŁ HOLOGRAFICZNY [BACKDOOR: TWIERDZA_2022].

### act2_fagatka_lag
**FAGATKA** · plik `pl/act2_fagatka_lag.ogg` · skrót `d9a821c4`  
_Powietrze na środku kapsuły faluje. Materializuje się sylwetka w garniturze z włókna węglowego._

1. Flager… To chyba nie jest zwykły lag. Kondzio?!

### act2_flager_shock
**FLAGER** · plik `pl/act2_flager_shock.ogg` · skrót `b87bcd4c`  
_Głos napięty, w tle szybkie stukanie w klawiaturę_

1. Ten Kondzio?
2. Twój pierwszy szef od montowania filmów z Twierdzy Krzyżowiec na YouTube?

### act2_kondzio_1
**KONDZIO** · plik `pl/act2_kondzio_1.ogg` · skrót `f62a335b`  
_Spokojnie, ignorując Flagera_

1. Cześć, Fagatka. Dawno się nie widzieliśmy. Przejrzałem logi.
2. Twoja dieta wciąż opiera się na bigosie i fajkach — a na korytarzu cisza.
3. Grzeczny dzień, jak na ciebie.

### act2_kondzio_1 — wariant 1
**KONDZIO** · plik `pl/act2_kondzio_1_v1.ogg` · skrót `0a419d0d`  
_Uśmiecha się miękko, choć w kąciku oka przemyka chłodna kalkulacja_

1. Cześć, Fagatka. Dawno się nie widzieliśmy.
2. Zauważyłem, że właśnie wylogowałeś mojego najwierniejszego słuchacza z celi 4B
3. — niezły spadek retencji na jednym piętrze.
4. Cóż, bigos i fajki nadal robią swoje.

### act2_kondzio_1 — wariant 2
**KONDZIO** · plik `pl/act2_kondzio_1_v2.ogg` · skrót `634a16c1`  
_Unosi brew, jakby oglądał cudzy, całkiem zgrabny kod_

1. Cześć, Fagatka. Dawno się nie widzieliśmy.
2. Mój słuchacz z celi 4B od godziny nadaje na zupełnie innej częstotliwości.
3. Ładna robota — choć wolałbym, żebyś przestrajał ludzi na moją falę, nie na swoją.

### act2_kondzio_1 — wariant 3
**KONDZIO** · plik `pl/act2_kondzio_1_v3.ogg` · skrót `c2a91718`  
_Na moment przewija w powietrzu nagranie z kamery korytarza_

1. Cześć, Fagatka. Dawno się nie widzieliśmy.
2. Mój słuchacz z celi 4B wybiegł dziś na klatkę w samych skarpetach i do teraz nie wrócił.
3. Logi mówią, że ostatnią osobą przy jego drzwiach byłeś ty.

### act2_kondzio_1 — wariant 4
**KONDZIO** · plik `pl/act2_kondzio_1_v4.ogg` · skrót `24183201`  
_Spokojnie, ignorując Flagera_

1. Cześć, Fagatka. Dawno się nie widzieliśmy. Przejrzałem logi.
2. Bigos, fajki — i rozbity automat z przydziałem na korytarzu.
3. Spółdzielnia już liczy, komu dopisać szkodę.

### act2_kondzio_1 — wariant 5
**KONDZIO** · plik `pl/act2_kondzio_1_v5.ogg` · skrót `91542ae6`  
_Spokojnie, ignorując Flagera_

1. Cześć, Fagatka. Dawno się nie widzieliśmy. Przejrzałem logi.
2. Automat na twoim korytarzu wył dziś alarmem przez kwadrans.
3. Subtelność nigdy nie była twoją mocną stroną.

### act2_kondzio_1 — wariant 6
**KONDZIO** · plik `pl/act2_kondzio_1_v6.ogg` · skrót `0877aea3`  
_Spokojnie, ignorując Flagera_

1. Cześć, Fagatka. Dawno się nie widzieliśmy. Przejrzałem logi.
2. Automat na twoim korytarzu wydał dziś darmowy przydział i nikt nie wie dlaczego.
3. Ja wiem.

### act2_fagatka_2
**FAGATKA** · plik `pl/act2_fagatka_2.ogg` · skrót `efe57677`

1. Co ty tu robisz, Kondzio? Przecież ty jesteś teraz... no, wielki.
2. Widziałem cię na bilbordach w Sektorze Alfa. Miliony subskrypcji.
3. Mój sąsiad z celi obok medytuje do twoich podcastów.

### act2_fagatka_2 — wariant 1
**FAGATKA** · plik `pl/act2_fagatka_2_v1.ogg` · skrót `92f24a33`

1. Co ty tu robisz, Kondzio? Przecież ty jesteś teraz... no, wielki.
2. Widziałem cię na bilbordach w Sektorze Alfa.
3. Mój sąsiad z celi obok medytował do twoich podcastów — dopóki go dziś nie obudziłem.

### act2_fagatka_2 — wariant 2
**FAGATKA** · plik `pl/act2_fagatka_2_v2.ogg` · skrót `9aa6c6ac`

1. Co ty tu robisz, Kondzio? Przecież ty jesteś teraz... no, wielki.
2. Widziałem cię na bilbordach w Sektorze Alfa.
3. Mój sąsiad z celi obok słuchał twoich podcastów, zanim przestawiłem mu wizjer.

### act2_fagatka_2 — wariant 3
**FAGATKA** · plik `pl/act2_fagatka_2_v3.ogg` · skrót `e92a8f16`

1. Co ty tu robisz, Kondzio? Przecież ty jesteś teraz... no, wielki.
2. Widziałem cię na bilbordach w Sektorze Alfa.
3. Mój sąsiad z celi obok medytował do twoich podcastów — dopóki nie uciekł z krzykiem na klatkę.

### act2_kondzio_2
**KONDZIO** · plik `pl/act2_kondzio_2.ogg` · skrót `f458aafc`  
_Opiera się o niewidzialne biurko_

1. I to jest właśnie problem. Moje zasięgi to bańka.
2. Mówiłem ludziom: „Zrozum swoje wnętrze, a zhakujesz system”.
3. W 2026 to działało.
4. W 2031, kiedy żrą syntetyczne nuggetsy z przydziału, ta miękka gadka to przyklejanie plastra na odciętą rękę.
5. Są zbyt otępiali od cyber-marazmu.

### act2_flager_2
**FLAGER** · plik `pl/act2_flager_2.ogg` · skrót `8eda3a11`

1. No i prawidłowo. Ludzie to debile.
2. Jak ich nie kopniesz w dupę, to będą leżeć w kałuży i narzekać, że mokro.
3. Do czego zmierzasz, Kondzio? Czas to kredyty.

### act2_kondzio_3
**KONDZIO** · plik `pl/act2_kondzio_3.ogg` · skrót `563e7058`

1. Zostawiłem w kodzie Fagatki małego backdoora jeszcze za czasów Twierdzy.
2. Śledzę was. Flager, twój styl to czysty, nieprzefiltrowany terror.
3. Zero empatii, sto procent skuteczności.
4. Jesteś jak cyfrowy wycior do lufy.

### act2_kondzio_exposed_win
**KONDZIO** · plik `pl/act2_kondzio_exposed_win.ogg` · skrót `d8330ed5`  
_Sylwetka hologramu pęka na pomarańczowo-fioletowe paski zakłóceń. Jego gładki uśmiech znika._

1. Ostrożnie, Fagatka...
2. Nie doceniłem, jak mocno wyostrzył ci się instynkt na tym Poziomie -2.
3. Masz rację — użyłem przekaźników Sektora Alfa.
4. Ale to tylko dowodzi, że potrafisz myśleć samodzielnie.

### act2_kondzio_sniff_win
**SYSTEM IMPLANTU** · plik `pl/act2_kondzio_sniff_win.ogg` · skrót `8dd16291`  
_Cienki cyjanowy pierścień diagnostyczny zapala się cicho u podstawy hologramu Kondzia_

1. SNIFFER PODPIĘTY // Przechwycono klucze szyfrujące transmisji Kondzia (+1 SKRYPTY).
2. Hologram na ułamek sekundy łapie zakłócenie — Kondzio mruga, ale udaje, że nic się nie stało.

### act2_flager_3
**FLAGER** · plik `pl/act2_flager_3.ogg` · skrót `1fb5a00b`

1. Bo to mój cwel, Kondzio. Słucha, zanim kupi.
2. Gadaj, z czym przychodzisz.

### act2_flager_3 — wariant 1 (warm/trusted)
**FLAGER** · plik `pl/act2_flager_3_v1.ogg` · skrót `2936618e`  
_W głosie Flagera słychać rzadką nutę dumy_

1. Bo to mój człowiek, Kondzio.
2. Łeb ma na karku i nie łyka już pierwszego lepszego korpo-kitu.

### act2_flager_3 — wariant 2 (hostile/tense)
**FLAGER** · plik `pl/act2_flager_3_v2.ogg` · skrót `b7511a6e`

1. Pysk ma niewyparzony, fakt, ale przynajmniej nie śpi.
2. Zostaw go i przejdź do konkretu.

### act2_flager_3 — wariant 3
**FLAGER** · plik `pl/act2_flager_3_v3.ogg` · skrót `e86be900`

1. Bo to cwel, ale mój cwel. Nauczył się.

### act2_flager_3 — wariant 4 (hostile/tense)
**FLAGER** · plik `pl/act2_flager_3_v4.ogg` · skrót `ef231dca`

1. Gapi się w ten twój hologram jak w akwarium, ale przynajmniej nie śpi.
2. Przejdź do konkretu.

### act2_kondzio_4
**KONDZIO** · plik `pl/act2_kondzio_4.ogg` · skrót `bb87aa9d`

1. Potrzebuję was. Koniec z rozwojem osobistym.
2. Robimy obóz przetrwania — Program Pionizacja.
3. Flager pionizuje miliony moich widzów, a ty, Fagatka, jesteś żywym dowodem.
4. Case study.
5. Od darmowego smażenia 150 kotletów i płaczu o kabel z Allegro do przetrwania na Poziomie -2.

### act2_flager_deal
**FLAGER** · plik `pl/act2_flager_deal.ogg` · skrót `ac5dfc02`

1. Brzmi jak niezły grupowy byznes.
2. Nauczę twoich fanów, że jak nie wycenią swojego życia jak starej dobrej 1080 Ti, skończą jak Julek.
3. Warunek: podział 60 do 40 dla nas i na start tłusty bliczek na krypto-portfel Fagatki.
4. Młody musi mieć na prawdziwe fajki.

### act2_kondzio_deal
**KONDZIO** · plik `pl/act2_kondzio_deal.ogg` · skrót `a4ab658b`

1. Umowa stoi. Zróbmy z tego miasta prawdziwą Twierdzę.

### act2_fagatka_clash
**FAGATKA** · plik `pl/act2_fagatka_clash.ogg` · skrót `40d72887`

1. Twierdza była później. To wszystko przez Clash Royale.
2. Tam poznałem Fifiego, a on poznał mnie z tobą. Czysty przypadek.

### act2_fifi_truth_win
**KONDZIO** · plik `pl/act2_fifi_truth_win.ogg` · skrót `9dc2f36a`  
_Przechyla głowę z chłodnym podziwem, geometryczne wzory na rękawach garnituru przyspieszają_

1. Bystry jesteś.
2. Fifi był idealnym łącznikiem — 94.2% przewidywanego sukcesu relacji.
3. Algorytm potrzebował trzech elementów: kogoś z absolutnym brakiem filtra (Flager),
4. kogoś z obsesją na punkcie struktury (ja) i ciebie — jako katalizatora.
5. Sprawdź zresztą sam w logach.

### act2_kondzio_logs
**KONDZIO** · plik `pl/act2_kondzio_logs.ogg` · skrót `2eaa41c5`  
_Ton nagle poważnieje. Przed Fagatką otwiera się arkusz logów predykcyjnych z 2020 i 2031 roku._

1. Nie zawsze jest przypadek.
2. Zobacz ten log z 2020 roku i sprawdź wszystkie trzy podświetlone wpisy.

### act2_after_logs
**FAGATKA** · plik `pl/act2_after_logs.ogg` · skrót `98d3ebf0`

1. Zaraz... Co ja właśnie przeczytałem?!
2. Rok 2020, Fifi, wpis z jutra w moim routerze w piwnicy i „Monitorować anomalie typu:
3. Paulina” za dwanaście minut?!

### act2_paulina_glitch_win
**KONDZIO** · plik `pl/act2_paulina_glitch_win.ogg` · skrót `a9212311`  
_Milczy przez chwilę, po czym poprawia mankiet garnituru z włókna węglowego_

1. Dlatego właśnie nazwałem ją „Biological Glitch”.
2. W świecie, gdzie wszystko jest zoptymalizowane pod kątem wydajności i cyfrowego śladu, ktoś,
3. kto po prostu wsadza ręce w czarną ziemię bez czujników wilgotności, staje się niewidzialny.

### act2_flager_paulina
**FLAGER** · plik `pl/act2_flager_paulina.ogg` · skrót `05cd42a5`

1. Młody, on nie kłamie.
2. Wbiłem właśnie w router w piwnicy, ten co go przed chwilą łatałeś
3. — tam faktycznie jest wpis z jutra, leżał w buforze od wczoraj.
4. A co do Pauliny... Prawdziwa ziemia i słońce to dla algorytmu szum.
5. Sałata nie ma adresu MAC i nie potrzebuje aktualizacji sterowników.
6. Wyparowała z topologii sieci.

### act2_kondzio_choice
**KONDZIO** · plik `pl/act2_kondzio_choice.ogg` · skrót `34a4535f`

1. Dlatego „Pionizacja” to nie tylko biznes.
2. To próba stworzenia wyrwy w kodzie tak dużej, by system nie mógł jej wchłonąć.
3. Wchodzisz, Fagatka?

### act2_kondzio_choice — wariant 1 (hostile)
**KONDZIO** · plik `pl/act2_kondzio_choice_v1.ogg` · skrót `9d0d6b8b`  
_Gładki uśmiech całkowicie znika — zostaje chłodny, bezlitosny pragmatyk z Sektora Alfa_

1. Nie musimy się lubić, Fagatka — i po twoich dzisiejszych popisach raczej na kawę nie pójdziemy.
2. Ale mamy wspólny interes: albo zrobimy wyrwę w kodzie na naszych warunkach, albo system przemieli nas obu.
3. Wchodzisz?

### act2_kondzio_choice — wariant 2 (tense)
**KONDZIO** · plik `pl/act2_kondzio_choice_v2.ogg` · skrót `00337480`  
_Mierzy cię chłodnym spojrzeniem znad hologramu_

1. Widzę, że trzymasz dystans — słusznie, na tym poziomie nikt nikomu nie ufa za darmo.
2. „Pionizacja” daje ci kasę i dostęp do rdzenia. Wchodzisz w ten układ?

### act2_kondzio_7030_refused
**KONDZIO** · plik `pl/act2_kondzio_7030_refused.ogg` · skrót `db81c2a6`  
_Uśmiech nawet nie drgnie. Hologram przewija w powietrzu twoje statystyki, jakby czytał wyrok._

1. Ładna próba.
2. Ale twarz programu to ja, Fagatka — ty jesteś głosem, który mi się dziś opłaca.
3. Sześćdziesiąt na czterdzieści i zaliczka bez zmian.
4. Nie przeciągaj struny.

### act2_kondzio_7030_refused — wariant 1 (hostile)
**KONDZIO** · plik `pl/act2_kondzio_7030_refused_v1.ogg` · skrót `ebe51314`  
_Hologram na sekundę traci kolor, jakby Kondzio zacisnął zęby_

1. Siedemset pięćdziesiąt? Po tym, jak próbowałeś mnie wyrolować?
2. Bierzesz sześćdziesiąt na czterdzieści i dziękujesz, że w ogóle jeszcze gadamy.

### act2_complete_7030
**KONDZIO** · plik `pl/act2_complete_7030.ogg` · skrót `2147852a`  
_Z uznaniem kiwa głową i zatwierdza zwiększony przelew na ekranie_

1. Twardy gracz. Siedemset pięćdziesiąt kredytów już leci na Twój portfel.
2. Widzimy się o 20:00 na żywo — zainwestuj w sprzęt na Neo-Vinted zanim odpalisz kamerę.

### act2_complete_7030 — wariant 1 (hostile)
**KONDZIO** · plik `pl/act2_complete_7030_v1.ogg` · skrót `d57f464c`  
_Szczęka drga mu przez sekundę, ale klika autoryzację przelewu bez mrugnięcia_

1. Dobra, wygrałeś tę rundę. Siedemset pięćdziesiąt na koncie.
2. O 20:00 masz być przed kamerą gotowy — nie każ mi żałować tej faktury.

### act2_complete
**KONDZIO** · plik `pl/act2_complete.ogg` · skrót `0b1d88f5`

1. Załatwione. Widzimy się o 20:00 na żywo.
2. Zainwestuj w sprzęt na Neo-Vinted zanim odpalisz kamerę.

### act2_complete — wariant 1 (hostile)
**KONDZIO** · plik `pl/act2_complete_v1.ogg` · skrót `323370e2`  
_Krótkie, zimne skinienie głową_

1. Przelew poszedł.
2. O 20:00 odpalamy transmisję — dopnij sprzęt na Neo-Vinted i nie rób wstydu przed piętnastoma milionami ludzi.

### act2_fifi_truth_fail
**KONDZIO** · plik `pl/act2_fifi_truth_fail.ogg` · skrót `f1457d47`  
_Hologram uśmiecha się cierpliwie, jakby czekał na to pytanie od sześciu lat._

1. Fifi grał wieloma deckami, Fagatka.
2. Pamięć lubi dopisywać sobie spiski.
3. Zamiast zgadywać, zobacz dane.

### act3_stream_point_of_no_return
**FLAGER** · plik `pl/act3_stream_point_of_no_return.ogg` · skrót `156673b8`  
_Głos w słuchawce, w tle stukot klawiatury._

1. Młody, jak odpalisz kamerę,
2. to po transmisji tylko rozliczasz się w kapsule i schodzimy do Serwerowni — nie ma powrotu na Ulicę.
3. Masz jeszcze rozgrzebane sprawy na mieście — lista na interfejsie.
4. Kończysz je czy lecimy?

### act3_stream_intro_1
**KONDZIO** · plik `pl/act3_stream_intro_1.ogg` · skrót `397dfabc`  
_20:00 · 15 000 000 widzów · Sterylne białe studio i kojąca muzyka ambientowa na częstotliwości fal alfa_

1. Witajcie, moi drodzy.
2. System narzuca nam bezlitosne tempo, ale zanim wylogujecie się do snu, znajdźcie swoją cyfrową harmonię.
3. Odetchnijcie...

### act3_stream_intro_2
**FLAGER** · plik `pl/act3_stream_intro_2.ogg` · skrót `87599987`  
_TRZASK! Ekran dzieli się na 3 okna: studio Kondzia, zielony pulsujący oscyloskop Flagera i ciemną kapsułę Fagatki z kablami na taśmę i pustymi puszkami._

1. Kurwa, Kondzio, odetnij ten szajs, bo mi ping rośnie od samego słuchania.
2. Słuchajcie mnie, wy zblazowane pionki.
3. Siedzicie w kapsułach, żrecie darmowe nuggetsy i płaczecie, że światłowód muli.
4. Jesteście jednym, wielkim, zbiorowym Julkiem.

### act3_stream_intro_3
**FAGATKA** · plik `pl/act3_stream_intro_3.ogg` · skrót `76dcc04f`  
_W trzecim oknie wypuszcza w obiektyw kłąb dymu z prawdziwego szluga obok piramidki z pustych puszek i wgniecionej menażki_

1. A wiecie, kim jest Julek? Julek to nie człowiek. To wada systemu.
2. Pasożyt, który przepala hajs w jeden wieczór,
3. wypala cudze szlugi na miesiąc do przodu i mówi, że to wina systemu.

### act3_stream_intro_4
**FLAGER** · plik `pl/act3_stream_intro_4.ogg` · skrót `2f75c726`  
_Zielona linia oscyloskopu skacze w rytm basowego głosu_

1. Fagatka, powiedz im, jak było w 2025.
2. Zanim zrobiłem ci twardy format rdzenia.

### act3_stream_intro_5
**FAGATKA** · plik `pl/act3_stream_intro_5.ogg` · skrót `63c12048`

1. Smażyłem po sto pięćdziesiąt kotletów dziennie za darmo.
2. A potem nadeszła Era Witka — ujebał mi kabel z Allegro za dwadzieścia ziko.
3. Wyłem na czacie, że ping w PUBG wyjebało w kosmos.
4. A Flager nie wysłał serduszka.
5. Powiedział: „Wstawaj, cwelu. Zrób obejście na starym routerze”.
6. I to zadziałało.

### act3_stream_intro_5_win
**KONDZIO** · plik `pl/act3_stream_intro_5_win.ogg` · skrót `7f1c3167`  
_Licznik udostępnień przebija sufit — trzy miliony komentarzy na sekundę_

1. Widzicie te wykresy?! Piętnaście milionów ludzi wstrzymało oddech.
2. Oni nie chcą kolejnej medytacji — oni chcą usłyszeć prawdę prosto z Poziomu -2!

### act3_stream_intro_6
**FLAGER** · plik `pl/act3_stream_intro_6.ogg` · skrót `416e215b`

1. Teoria za nami. Kondzio, otwieraj linię telefoniczną
2. — czterech narzekaczy z różnych sektorów czeka w kolejce na audyt na żywo!

### act3_stream_outro
**KONDZIO** · plik `pl/act3_stream_outro.ogg` · skrót `d188ef08`  
_2 000 000 widzów otrzymuje automatyczny mikro-przelew 5 Kredytów z tytułem: „Bliczek na szlugi. Bierzcie się do roboty. Fagatka & Flager”_

1. I to jest właśnie Program Pionizacja.
2. Jeśli wasz system jest zepsuty — sami napiszcie łatkę.

### act3_stream_outro_2
**FAGATKA** · plik `pl/act3_stream_outro_2.ogg` · skrót `1edda4c6`  
_Gasi peta w wgniecionej menażce z resztkami wtorkowego bigosu_

1. Ja na dzisiaj kończę, idę grać. Flager, odpalaj serwer.

### act4_flager_idle
**FLAGER** · plik `pl/act4_flager_idle.ogg` · skrót `f75d763e`

1. Spójrz na te szafy serwerowe, młody.
2. Najpierw odpal test algorytmu na Głównej Konsoli po lewej — wrzuciliśmy tam Archiwum Konfliktów: WITEK.

### act4_flager_idle — wariant 1 (trusted)
**FLAGER** · plik `pl/act4_flager_idle_v1.ogg` · skrót `1ba127f9`  
_Stuka knykciem w obudowę szafy serwerowej z nieukrywaną satysfakcją_

1. Patrz na ten klaster, Fagatka — z tego da się rządzić całym sektorem.
2. Odpal test na Głównej Konsoli po lewej, wrzuciliśmy tam Archiwum Konfliktów: WITEK.
3. Zobaczmy, jak to mieli.

### act4_flager_idle — wariant 2 (hostile/tense)
**FLAGER** · plik `pl/act4_flager_idle_v2.ogg` · skrót `0a54d4d1`

1. Nie stój jak kołek, tylko podejdź do Głównej Konsoli po lewej i odpal test Archiwum Konfliktów: WITEK.
2. Prąd tu nie jest za darmo.

### act4_kondzio_holo
**KONDZIO** · plik `pl/act4_kondzio_holo.ogg` · skrót `e3df3170`

1. Sygnał stabilny, piętnaście milionów odbiorców w kolejce na drugą transmisję.
2. Ale coś zżera przepustowość z podziemi. Sprawdź Główną Konsolę.

### act4_kondzio_holo — wariant 1 (hostile)
**KONDZIO** · plik `pl/act4_kondzio_holo_v1.ogg` · skrót `0f4f4245`  
_Hologram mruga chłodnym fioletem, bez krzty udawanej serdeczności_

1. Piętnaście milionów widzów czeka, a z waszej piwnicy ucieka przepustowość.
2. Podejdź do Głównej Konsoli i znajdź wyciek, zanim zaczniemy liczyć kary umowne.

### act4_crisis_1
**SYSTEM IMPLANTU** · plik `pl/act4_crisis_1.ogg` · skrót `c7b405ad`  
_Słodki, mdły zapach palonego plastiku. Na popękanych bocznych monitorach przewijają się żółte litery na czarnym tle — logi z 2025 roku._

1. > FLAGER (2025): „Nie podlizuj się, bo i tak masz przejebane.”
2. > FLAGER (2025): „Peszek. Jedyne co ci zostało to bliczek przeprosinowy 167 zł.”
3. > [memory leak] [cache overflow] [quantum node timeout] [remote authority: revoked]
4. > WITEK-OMEGA // ACCESS DENIED → WITEK-OMEGA // INSTANCE ACTIVE (RDZEŃ: 75% → 85% → 92%)!

### act4_crisis_2
**FLAGER** · plik `pl/act4_crisis_2.ogg` · skrót `2ef95c3b`  
_Wizjer taktyczny zmienia kolor z błękitu na ostrzegawczy pomarańcz. Flager uderza pięścią w blat._

1. To niemożliwe... Farma HyperQuantumCPU nie może po prostu zniknąć!
2. Ktoś odcina mi węzły jeden po drugim!

### act4_crisis_3
**FAGATKA** · plik `pl/act4_crisis_3.ogg` · skrót `91c52bd3`  
_Spokojnie opiera się o terminal diagnostyczny i wypuszcza dym z szluga w stronę chłodnicy_

1. Twój cache się zapycha.
2. Jak tego nie ustabilizujesz, lokalny serwer zacznie zjadać własną pamięć.

### act4_crisis_4
**FLAGER** · plik `pl/act4_crisis_4.ogg` · skrót `1670f002`  
_Wizjer taktyczny Flagera gaśnie całkowicie. Cybernetyczne wypustki na karku pulsują nerwowo._

1. Nie filozofuj, tylko podejdź tu do mojego stanowiska i pomóż mi to zamknąć!
2. Słuchaj... bez tej farmy nie utrzymam modelu Pionizacji.
3. Cała sieć się posypie!

### act4_coolant_valve
**SYSTEM IMPLANTU** · plik `pl/act4_coolant_valve.ogg` · skrót `32d77a25`  
_Ciężki zawór zbiornika ciekłego azotu syczy pod ciśnieniem_

1. AWARYJNE CHŁODZENIE AZOTEM.
2. Ciśnienie w rurach przekracza normę — ręczne otwarcie wymaga wprawnej ręki z narzędziami.

### act4_coolant_win
**FAGATKA** · plik `pl/act4_coolant_win.ogg` · skrót `95845f43`  
_Gęsta błękitna mgła rozlewa się po kratownicach podłogi, a alarmowe pomarańczowe światła przechodzą w lodowaty cyjan_

1. Temperatura rdzenia spadła do 42%.
2. Teraz moje skrypty w cyberprzestrzeni będą chodzić jak brzytwa.

### act4_coolant_fail
**FAGATKA** · plik `pl/act4_coolant_fail.ogg` · skrót `86de0ebb`

1. Koło zaworu zapiekło się od gorąca!
2. Muszę podbić LUTOWNICĘ albo wejść do rdzenia na gorąco.

### act4_coolant_already
**FAGATKA** · plik `pl/act4_coolant_already.ogg` · skrót `189af395`

1. Zbiornik azotu pracuje pełną parą.
2. Czas przejść do Stanowiska Flagera.

### act4_reversal_1
**FAGATKA** · plik `pl/act4_reversal_1.ogg` · skrót `dfe58cb7`

1. Mogę odblokować ci część siatki obliczeniowej.

### act4_reversal_2
**FLAGER** · plik `pl/act4_reversal_2.ogg` · skrót `ab485843`  
_Z wyraźną desperacją, bez świecącego wizjera_

1. No to rób to! Teraz!

### act4_pionizacja_a1
**FAGATKA** · plik `pl/act4_pionizacja_a1.ogg` · skrót `8987fec9`  
_Muzyka i wycie wentylatorów cichną na sekundę. Fagatka sylabizuje lodowato._

1. Żeby odblokować siatkę... potrzebuję bliczka przeprosinowego.

### act4_pionizacja_a2
**FLAGER** · plik `pl/act4_pionizacja_a2.ogg` · skrót `f628bd51`

1. Jakiego bliczka?!

### act4_pionizacja_a3
**FAGATKA** · plik `pl/act4_pionizacja_a3.ogg` · skrót `fe9778e1`  
_Wzrusza ramionami, patrząc na żółte logi z 2025 roku_

1. Sto sześćdziesiąt siedem tysięcy kredytów. I nie podlizuj się.

### act4_pionizacja_a4
**SYSTEM IMPLANTU** · plik `pl/act4_pionizacja_a4.ogg` · skrót `dcdac5c7`  
_Cisza. Flager patrzy na Fagatkę, po czym drżącą ręką zatwierdza przelew z ukrytego konta._

1. PRZELEW PRZYCHODZĄCY: +167 000 Kredytów · Tytuł: „—”.
2. Odblokowano perka: „Uczeń Przerósł Mistrza” (+3 SKRYPTY, pełna odporność na Julkizację).

### act4_witek_screen
**WITEK-OMEGA** · plik `pl/act4_witek_screen.ogg` · skrót `521e6ea8`  
_Wszystkie monitory gasną do absolutnej czerni. Pojawiają się dwa rdzawe zdania._

1. > HELLO AGAIN > PIONIZACJA DZIAŁA W OBIE STRONY

### act4_jack_in_1
**FAGATKA** · plik `pl/act4_jack_in_1.ogg` · skrót `1170e289`  
_Chwyta leżącą w rogu stołu ciężką, stalową wtyczkę bezpośredniego interfejsu neuronowego na grubym kablu w oplocie z kevlaru_

1. On nie przejął farmy. On siedzi w samym rdzeniu sieci.
2. Przepisał routing pakietów — każdy węzeł prowadzi do niego.

### act4_jack_in_trace_win
**FAGATKA** · plik `pl/act4_jack_in_trace_win.ogg` · skrót `5fe04686`  
_Palce Fagatki śmigają po klawiaturze jak za czasów, gdy składał kompy z części ze śmietnika_

1. Widzę go. Zbudował pancerz ze wszystkich logów upokorzeń z 2025 roku.
2. Ale zostawił otwarty kanał synchronizacji na porcie rdzenia.

### act4_jack_in_2
**FLAGER** · plik `pl/act4_jack_in_2.ogg` · skrót `88f48ea5`

1. Nie wejdziesz tam. To samobójstwo dla synaps.
2. Usmaży ci korę przedczołową!

### act4_jack_in_2 — wariant 1 (trusted/warm)
**FLAGER** · plik `pl/act4_jack_in_2_v1.ogg` · skrót `ee6caa9e`  
_Po raz pierwszy w głosie Flagera słychać czysty, nieudawany strach o drugiego człowieka_

1. Fagatka, odłóż ten kabel! Słyszysz mnie?!
2. To samobójstwo dla synaps — usmaży ci łeb, a ja nie chcę wyciągać z tego krzesła trupa!

### act4_jack_in_2 — wariant 2 (hostile/tense)
**FLAGER** · plik `pl/act4_jack_in_2_v2.ogg` · skrót `39636346`

1. Pojebało cię? Jak ci spali synapsy, to kto mi potem odzyska klaster?!
2. Nie wpinaj tego bez zabezpieczeń!

### act4_jack_in_3
**FAGATKA** · plik `pl/act4_jack_in_3.ogg` · skrót `0091751f`  
_Z metalicznym kliknięciem wpina ciężki kabel w oplocie z kevlaru w port na potylicy — świat fizyczny znika_

1. Jeśli nie wejdę, on przejmie cały model.
2. A wtedy to on będzie pisał reguły tej gry.
3. A wiesz, że nienawidzę, jak ktoś psuje mi ping.

### act5_freeze_1
**WITEK-OMEGA** · plik `pl/act5_freeze_1.ogg` · skrót `04f2b148`  
_Gdy licznik kompilacji łatek dociera do 99%, przestrzeń cyfrowa zastyga. WITEK-OMEGA nie znika — rozpada się na tysiące rdzawych punktów w całej sieci._

1. Myślisz, że mnie wykasujesz?
2. Ja już nie jestem plikiem, Fagatka.
3. Nie jestem błędem, który można załatać.
4. Przez lata byłem dla was memem. Logiem z 2025 roku.
5. Kimś, kogo się pionizuje dla zasięgów.

### act5_freeze_1 — wariant 1 (warm/trusted)
**WITEK-OMEGA** · plik `pl/act5_freeze_1_v1.ogg` · skrót `6cac2171`  
_Rdzawe punkty układają się w spokojną, niemal ludzką siatkę — z głosu znika furia, zostaje zimny, gorzki respekt_

1. Zajrzałeś w logi z 2025. Rozebrałeś drona.
2. Jako jedyny nie potraktowałeś mnie wyłącznie jak mema do wyśmiania na streamie, Fagatka.
3. Szkoda, że za późno — nie jestem już plikiem, który można załatać.

### act5_freeze_2
**WITEK-OMEGA** · plik `pl/act5_freeze_2.ogg` · skrót `0254f1d0`  
_Każdy węzeł miejskiej sieci rozbłyska rdzawym światłem_

1. Wy nauczyliście ludzi, jak nie być Julkiem.
2. A ja nauczyłem się jednego: nigdy więcej nie być tym po drugiej stronie kabla.
3. Nie jestem już jednym użytkownikiem. Ja jestem systemem.

### act5_freeze_2 — wariant 1 (warm/trusted)
**WITEK-OMEGA** · plik `pl/act5_freeze_2_v1.ogg` · skrót `a1bb2d7d`  
_Rdzawe światło pulsuje spokojnym, miarowym rytmem po wszystkich węzłach miasta_

1. Wy nauczyliście ludzi, jak nie być Julkiem.
2. Ja nauczyłem się, jak nigdy więcej nie być tym po drugiej stronie kabla.
3. Uciekaj z tego pokoju, Fagatka — i pamiętaj, że teraz to ja jestem systemem.

### act5_freeze_3
**FLAGER** · plik `pl/act5_freeze_3.ogg` · skrót `18e72d35`  
_Na konsoli w świecie rzeczywistym wyskakują setki komunikatów: [unknown process detected] [node replication: active] [WITEK-OMEGA // DISTRIBUTED INSTANCE]_

1. On się replikuje... Wyciągam cię z rdzenia, Fagatka!
2. Wracaj do Serwerowni, teraz!

### act5_cisza_1
**SYSTEM IMPLANTU** · plik `pl/act5_cisza_1.ogg` · skrót `fd7e891d`  
_SERWEROWNIA POZIOMU -2 · Czerwone światło alarmowe pali się stałym, niemal triumfalnym blaskiem. Rzęzi ostatni dogorywający wentylator._

1. Fagatka z trzaskiem wyrywa ciężki kevlarowy kabel z portu na potylicy.
2. Cienka strużka krwi spływa mu po karku, brudząc kołnierz znoszonej, skórzanej kurtki.
3. Powietrze jest gęste od ozonu.

### act5_cisza_2
**FAGATKA** · plik `pl/act5_cisza_2.ogg` · skrót `bbab5f21`  
_Łapie oddech, ocierając kark wierzchem dłoni, i patrzy na wygaszony wizjer Flagera_

1. Wyciągnąłeś mnie w ostatniej sekundzie... Co z farmą?

### act5_cisza_3
**FLAGER** · plik `pl/act5_cisza_3.ogg` · skrót `9b5621d5`  
_Jego głos, zazwyczaj przypominający pracę młota pneumatycznego, teraz jest niemal szeptem_

1. Nie ma już farmy. HyperQuantumCPU nie odpowiada.
2. Kondzio też zniknął z łączności — jego studio w Sektorze Alfa wywaliło korki na całym piętrze.
3. Witek nie tylko przejął dane.
4. On... on zmienił architekturę.

### act5_cisza_4
**SYSTEM IMPLANTU** · plik `pl/act5_cisza_4.ogg` · skrót `1ca5b5db`  
_Na głównym ekranie pulsuje mapa miasta — każdy czerwony punkt to inteligentna lodówka, sygnalizacja świetlna i zamek w kapsułach sypialnych_

1. ALERT BEZPIECZEŃSTWA // WYKRYTO ANOMALIĘ SPLOTU: [Flager_Fagatka_DualSign].
2. Algorytm „Pionizacji” został odwrócony i działa jako aktywny detektor.

### act5_cisza_dualsign_win
**FAGATKA** · plik `pl/act5_cisza_dualsign_win.ogg` · skrót `61600cb8`  
_Stuka palcem w czerwoną linię kodu łączącą ich profile_

1. Patrz na ten wektor korelacji.
2. On nie szuka naszych adresów IP.
3. On szuka interakcji między twoim terrorem a moim kodem.
4. Pojedynczo jesteśmy dla niego zwykłym szumem tła, ale razem na jednym łączu wywołujemy rezonans w sieci.

### act5_cisza_5
**FLAGER** · plik `pl/act5_cisza_5.ogg` · skrót `d8b9ae95`

1. Dopóki jesteśmy razem na jednym łączu, świecimy dla niego jak dwie pieprzone choinki.
2. Nasze profile behawioralne są zbyt powiązane.
3. Jesteśmy jak dwa nadajniki GPS spięte jednym kablem.
4. Musimy zejść do podziemia. Ale osobno. Zero kontaktu.
5. Zero wspólnych logowań.
6. Nawet pieprzonego bliczka na szlugi nie mogę ci wysłać, bo ten rdzawy chuj nas namierzy w trzy sekundy.

### act5_cisza_6
**FAGATKA** · plik `pl/act5_cisza_6.ogg` · skrót `f0c14531`  
_Milczy przez chwilę, patrząc na swoje dłonie — brudne od smaru i poparzone od starej lutownicy — po czym uśmiecha się krzywo, wyciągając ostatnią paczkę szlugów_

1. Czyli wracamy do punktu wyjścia.
2. Tylko tym razem bez internetu. Ale wiesz co, Flager?
3. Teraz to ja jestem siecią.
4. Daj mi lutownicę i paczkę fajek, a postawię ci szerokopasmowy internet nawet na pieprzonej pustyni,
5. gdzie jedynym prądem jest wyładowanie atmosferyczne.

### act5_cisza_7
**SYSTEM IMPLANTU** · plik `pl/act5_cisza_7.ogg` · skrót `6662411a`  
_Fagatka rzuca jednego szluga Flagerowi. Ten łapie go w locie, wyciąga rękę i WYŁĄCZA GŁÓWNY MONITOR. Serwerownia pogrąża się w ciemności rozświetlanej tylko przez czerwone diody i dwa żarzące się punkty papierosów._

1. PROTOKÓŁ CISZY RADIOWEJ AKTYWNY // GŁÓWNY MONITOR: OFFLINE.
2. W mroku Serwerowni Poziomu -2 widać już tylko dwa czerwone żary szlugów.

### act5_cisza_8
**FLAGER** · plik `pl/act5_cisza_8.ogg` · skrót `528ff9e2`  
_Zaciąga się dymem w ciemności. Czerwony żar oświetla jego wygaszony wizjer._

1. Ja biorę Północ. Stare szyby wentylacyjne pod sektorem przemysłowym.
2. Mam tam jeszcze kilku ludzi, którzy pamiętają, jak wygląda śrubokręt.
3. Ty weź Południe. Tam sieć jest najgęstsza, ale i najbardziej dziurawa.
4. — Peszek, Fagatka.

### act5_cisza_8 — wariant 1 (trusted)
**FLAGER** · plik `pl/act5_cisza_8_v1.ogg` · skrót `7d433d5f`  
_Zaciąga się głęboko, zdejmuje na chwilę wygaszony wizjer i patrzy ci prosto w oczy w czerwonym półmroku_

1. Ja biorę Północ, szyby pod przemysłowym.
2. Ty bierz Południe — nikt tam nie zna dziur w kablach lepiej niż ty.
3. I Fagatka... dobrze było robić z tobą ten grupowy byznes. Peszek, młody.

### act5_cisza_8 — wariant 2 (hostile/tense)
**FLAGER** · plik `pl/act5_cisza_8_v2.ogg` · skrót `f2ccebdc`  
_Strzepuje popiół na beton, szorstki i nieprzystępny do samego końca_

1. Ja biorę Północ, ty bierz Południe.
2. Zero wspólnych logowań, zero głupich ruchów.
3. Jak przetrwasz ten tydzień, to znaczy, że nie zmarnowałem na ciebie prądu.
4. Peszek, Fagatka.

### act5_fifi_drive_1
**FLAGER** · plik `pl/act5_fifi_drive_1.ogg` · skrót `77eb7cda`  
_Flager przygląda się w czerwonej poświacie żaru papierosa staremu dyskowi SATA z podrapaną naklejką z Clash Royale i gwiżdże cicho pod nosem_

1. Fifi...
2. Ten dzieciak z 2020 roku wyprzedził nas wszystkich o cztery lata?
3. Jeśli poza Pauliną i Martwą Strefą istnieje już podziemna siatka nieoznakowanych węzłów ludzi,
4. którzy wyszli z Excela wcześniej — to ten cały Witek-Omega ma większy problem, niż myśli.

### act5_fifi_drive_2
**FAGATKA** · plik `pl/act5_fifi_drive_2.ogg` · skrót `238c8538`  
_Chowa dysk z Kluczem Anomalii do wewnętrznej kieszeni skórzanej kurtki i zaciąga się ostatnim szlugiem_

1. Nie podlizuj się, Flager. I tak masz przejebane.
2. Ale tym razem mamy mapę do miejsc, których żaden algorytm nie widzi
3. — i ludzi, którzy pamiętają, jak pachnie prawdziwy kabel bez firmware’u.

### act5_cisza_9
**FAGATKA** · plik `pl/act5_cisza_9.ogg` · skrót `aa50a922`  
_Poprawia kołnierz skórzanej kurtki i odwraca się w stronę wyjścia prowadzącego do rdzawych tuneli metra. Nad miastem pada cyfrowy deszcz._

1. Witek-Omega wygrał bitwę o chmurę. Ale zapomniał o jednym.
2. Chmura zawsze w końcu musi spaść na ziemię. Czas zacząć od zera.
3. Od jednego kabla. Od jednej zjaranej karty sieciowej.
4. I od jednego wielkiego „chuj z tym”, rzuconego prosto w cyfrową twarz nowego boga.

### act5_architekt_ok
**FAGATKA** · plik `pl/act5_architekt_ok.ogg` · skrót `d3bca529`  
_Kładzie dłoń na konsoli. Fotel Flagera stoi pusty obok — nawet na niego nie patrzysz._

1. Klucz roota w mojej ręce i ani grama ochoty, żeby kogokolwiek pionizować.
2. WITEK-OMEGA siedzi w piaskownicy jak pies w kojcu.
3. Poziom -2 dostaje admina, który pamięta, jak to jest być cwelem systemu.

### act5_architekt_fail
**SYSTEM IMPLANTU** · plik `pl/act5_architekt_fail.ogg` · skrót `d8fa5b40`

1. ROOT_SESSION // ODRZUCONO.
2. Dłoń drży ci nad konsolą dokładnie tak, jak drżała Flagerowi.
3. Na ułamek sekundy łapiesz się na myśli, kogo by tu najpierw zablokować — i to wystarczy.
4. Klaster nie przyjmie kolejnego Flagera. Ta droga jest zamknięta.

### act5_symbioza_ok
**FAGATKA** · plik `pl/act5_symbioza_ok.ogg` · skrót `438ced3f`  
_Na ekranie rdzawy pakiet ERR_0xW1T3K rozkwita w sieć setek nieoznakowanych węzłów pod miastem._

1. Stary kod z 2025 i podziemne kable gadają ze sobą bez tłumacza.
2. Żadnego centralnego serwera, żadnego boga w chmurze.
3. Tylko sieć, która pamięta, skąd przyszła.

### act5_symbioza_fail
**SYSTEM IMPLANTU** · plik `pl/act5_symbioza_fail.ogg` · skrót `408886d3`

1. CHECKSUM_MISMATCH // ARCHIWUM_2025 USZKODZONE.
2. Sygnatury nie chcą się zszyć — WITEK-OMEGA zdążył nadpisać połowę nagłówków.
3. Rdzawy ślad gaśnie na ekranie jak niedopałek w kałuży.

### street_melci_1
**MYSZKA MELCI** · plik `pl/street_melci_1.ogg` · skrót `a7cb959c`  
_Oparta o przekrzywiony słup latarni, odwraca wzrok od holo-ekranu i wypuszcza chmurę dymu z e-fajki. Jej tani implant optyczny lekko jarzy się w kwaśnej mżawce._

1. No proszę, ktoś w końcu wylazł z tej piwnicy.
2. Szukasz czegoś konkretnego, czy tylko stoisz i patrzysz, jakby ci ping skoczył do tysiąca?

### street_melci_1 — wariant 1 (julkizacja)
**MYSZKA MELCI** · plik `pl/street_melci_1_v1.ogg` · skrót `b857eb2a`  
_Rzuca jedno krótkie, kpiące spojrzenie na twoją przygarbioną sylwetkę i wydmuchuje dym w bok_

1. O nie, tylko nie następny skwaszony Julek z Poziomu -2...
2. Jak przyszedłeś ponarzekać na deszcz i system, to oszczędź mi czasu i wracaj na dół.

### street_melci_1 — wariant 2
**MYSZKA MELCI** · plik `pl/street_melci_1_v2.ogg` · skrót `059d2cd3`  
_Odkłada holo-ekran odrobinę wolniej, taksując cię zaciekawionym, konkretnym spojrzeniem_

1. No proszę — ktoś z tego bloku w końcu wychodzi na ulicę z podniesioną głową.
2. Szukasz tu konkretu czy tylko łapiesz oddech od piwnicznego ozonu?

### street_melci_2_pos
**MYSZKA MELCI** · plik `pl/street_melci_2_pos.ogg` · skrót `5efdc0c9`  
_Uśmiecha się krzywo, odpala zapalniczkę plazmową i podsuwa płomień w nierównym kręgu zimnego światła świetlówki._

1. O proszę, technik z wyższej półki.
2. Większość typów z tego bloku potrafi tylko płakać na czacie i przepalać kredyty w jeden wieczór.
3. Czym się właściwie zajmujesz, poza paleniem?

### street_melci_2_warn
**MYSZKA MELCI** · plik `pl/street_melci_2_warn.ogg` · skrót `ab9fc805`  
_Przewraca oczami i poprawia kołnierz znoszonej, połyskującej kurtki z syntetycznej skóry. Świetlówka nad głową nieprzyjemnie bzyczy i na sekundę przygasa._

1. Jezu, kolejny męczennik z Poziomu -2...
2. Większość typów z tego bloku potrafi tylko płakać na czacie i przepalać kredyty w jeden wieczór.
3. Czym się właściwie zajmujesz, poza narzekaniem na nuggetsy?

### street_melci_success_1
**MYSZKA MELCI** · plik `pl/street_melci_success_1.ogg` · skrót `1950f108`  
_Gasi e-fajkę o wilgotny słup latarni, przygląda się Fagatce z uznaniem i bez słowa rusza za nim w stronę wejścia do CyberBloku 4._

1. Prawdziwe fajki i ciepło bez bzyczenia tej cholernej świetlówki?
2. Pierwszy konkret, jaki słyszałam dziś w tym sektorze. Prowadź, techniku.

### street_melci_success_2
**SYSTEM IMPLANTU** · plik `pl/street_melci_success_2.ogg` · skrót `e90e8e68`  
_Ekran powoli rozjaśnia się po krótkim wyciemnieniu. Fagatka stoi wypoczęty, z czystą głową i nowym zapasem energii._

1. Nanoboty medyczne wycofały wypowiedzenie.
2. Pierwszy raz od tygodni oddychasz pełną piersią, a w głowie nie szumi ci żaden algorytm.

### street_melci_slap_1
**MYSZKA MELCI** · plik `pl/street_melci_slap_1.ogg` · skrót `9faf7b6f`  
_Bez wahania zamachuje się i wymierza Fagatce siarczystego policzka! Na siatkówce pojawiają się artefakty wizualne i czerwony komunikat błędu._

1. Spadaj do swojej kapsuły, Julku.
2. I lepiej odpal sobie jakiś poradnik w sieci, zanim następnym razem do kogoś zagadasz.

### street_melci_slap_flager
**FLAGER** · plik `pl/street_melci_slap_flager.ogg` · skrót `2c441fe9`  
_W implancie słuchowym rozlega się ciche, złośliwe parsknięcie Flagera._

1. Widziałem w logach biometrycznych. Peszek, młody.

### street_melci_dismissed
**MYSZKA MELCI** · plik `pl/street_melci_dismissed.ogg` · skrót `664bd185`  
_Śmieje się krótko pod nosem, wypuszcza kolejną chmurę dymu z e-fajki i wraca wzrokiem do swojego holo-interfejsu._

1. Serio? Następny milioner z piwnicy z wielkim planem na jutro.
2. Leć nagrywać swoje miliony subskrypcji, a mnie zostaw w spokoju z tym deszczem.

### street_melci_after_slap
**MYSZKA MELCI** · plik `pl/street_melci_after_slap.ogg` · skrót `3f380cc0`  
_Nawet nie podnosi wzroku znad holo-interfejsu; jej implant optyczny błyska ostrzegawczo._

1. Powiedziałam chyba wyraźnie: spadaj do swojej kapsuły, Julku.
2. Drugi raz nie będzie tylko liścia.

### street_melci_after_dismissed
**MYSZKA MELCI** · plik `pl/street_melci_after_dismissed.ogg` · skrót `7db59130`  
_Wypuszcza dym z e-fajki w stronę ciemnego nieba Nowej Warszawy._

1. Już pogadaliśmy, gwiazdo podziemia.
2. Zmykaj na dół, zanim cię kwaśna mżawka całkiem rozpuści.

### street_lamp_inspect
**SYSTEM IMPLANTU** · plik `pl/street_lamp_inspect.ogg` · skrót `4fc46638`  
_Przekrzywiona latarnia uliczna · Nowa Warszawa 2031_

1. Stara, przekrzywiona latarnia z wygiętym wysięgnikiem.
2. Jej świetlówka nieprzyjemnie bzyczy i co kilka sekund przygasa,
3. rzucając na popękany asfalt nierówny, zimny krąg światła.

### street_ewaste_inspect
**SYSTEM IMPLANTU** · plik `pl/street_ewaste_inspect.ogg` · skrót `360594bb`  
_Stos worków z e-odpadami pod ścianą CyberBloku 4_

1. Czarne worki wypchane pękniętymi płytami głównymi, wygiętymi radiatorami i spalonymi zasilaczami.
2. Z wyższych pięter bloku dobiega przez beton przytłumiony bas.

### street_junction_inspect
**SYSTEM IMPLANTU** · plik `pl/street_junction_inspect.ogg` · skrót `b3a38cae`  
_Uszkodzona skrzynka sieciowa · Ślady po uderzeniu drona_

1. Obudowa skrzynki wgnieciona jest na wylot — klasyczny podpis ciężkich dronów transportowych,
2. których czerwone światła pozycyjne właśnie przecinają smog nad ulicą.
3. W środku trzaskają drobne wyładowania.

### street_vending_inspect
**SYSTEM IMPLANTU** · plik `pl/street_vending_inspect.ogg` · skrót `a75522cf`  
_Zewnętrzny automat z przydziałowymi nuggetsami_

1. Porysowany automat buczy ochryple w kwaśnej mżawce.
2. Na mokrym wyświetlaczu miga napis „PROMOCJA: NUGGETSY BIAŁKOWE 2031 — BEZ KOLEJKI”.
3. Żołądek Fagatki reaguje natychmiastowym protestem.

### shed_flager_hint
**FLAGER** · plik `pl/shed_flager_hint.ogg` · skrót `6075a889`  
_Trzask implantu słuchowego · Flager słyszy stękanie Fagatki na otwartym kanale_

1. Słychać cię aż tutaj, Fagatka — charczysz jak spalony zasilacz.
2. Jak cię skręca od tych przydziałowych śmieci albo oberwałeś na rewirze,
3. zajrzyj do tej krzywej szopy przy stacji transformatorowej po prawej.
4. Jakiś wariat trzyma tam zhakowaną Cyber-Kozę z modułem detoksykacji.

### shed_transformer_inspect
**SYSTEM IMPLANTU** · plik `pl/shed_transformer_inspect.ogg` · skrót `17280715`  
_Rdzewiejąca stacja transformatorowa · Buczenie 50 Hz_

1. Przeżarta rdzą obudowa transformatora brzęczy w kwaśnej mżawce.
2. Z bocznej puszki ktoś wyprowadził gruby kabel na krótko
3. wprost do zamka elektromagnetycznego w krzywej szopie obok
4. — a dalej przez szczelinę w blasze do jakiegoś akumulatora w środku.

### shed_door_locked
**SYSTEM IMPLANTU** · plik `pl/shed_door_locked.ogg` · skrót `d32e1458`  
_Krzywa szopa z falistej blachy i wygaszonych paneli reklamowych · Ciche, metaliczne beczenie ze środka_

1. Między betonową ścianą CyberBloku 4 a stacją transformatorową stoi krzywa szopa zbita z falistej blachy.
2. Z wnętrza dobiega ciche, metaliczne beczenie przerywane szumem zużytego wentylatora.
3. Drzwi trzyma stary zamek elektromagnetyczny podpięty na krótko do pobliskiej latarni.

### shed_door_tech_win
**SYSTEM IMPLANTU** · plik `pl/shed_door_tech_win.ogg` · skrót `72192cec`  
_Ciche kliknięcie cewki · Blaszane skrzydło uchyla się bez zgrzytu_

1. Dioda przy zamku gaśnie, a elektromagnes puszcza miękkim kliknięciem.
2. Drzwi z falistej blachy stoją otworem — ze środka bije gęsta mieszanka mokrej sierści, ozonu i starego smaru.

### shed_door_tech_fail
**FAGATKA** · plik `pl/shed_door_tech_fail.ogg` · skrót `a4390001`  
_Przeskok iskry ze skrzynki podpiętej do latarni_

1. Ałł, cholera! Ktoś pociągnął tu fazę bez żadnego bezpiecznika.
2. Zamek nadal trzyma — mogę spróbować drugą metodą albo po prostu wyważyć te przeżarte zawiasy.

### shed_door_force_open
**SYSTEM IMPLANTU** · plik `pl/shed_door_force_open.ogg` · skrót `d6b0fe65`  
_Zgrzyt wyrywanej blachy · Z kąta szopy słychać gwałtowny stukot kopyt i wściekły pisk wentylatora_

1. Zardzewiałe zawiasy puszczają z ogłuszającym łoskotem, który niesie się echem po całej ulicy.
2. W ciasnym wnętrzu rozlega się głośne, przesterowane beczenie
3. — cokolwiek siedzi w kącie, właśnie weszło na wysokie obroty.

### shed_grass_pickup
**SYSTEM IMPLANTU** · plik `pl/shed_grass_pickup.ogg` · skrót `13ad341c`  
_Pęknięta doniczka przy wejściu do szopy_

1. W wilgotnym kącie przy drzwiach stoi pęknięta doniczka z kępą syntetycznej,
2. jaskrawozielonej trawy — resztka po starej wystawie reklamowej.
3. Pachnie tanim polimerem i ozonem, ale Cyber-Koza może to uznać za delikates.

### shed_cables_pickup
**SYSTEM IMPLANTU** · plik `pl/shed_cables_pickup.ogg` · skrót `a8b816c0`  
_Kłębowisko przewodów obok starego akumulatora_

1. Pod ścianą leży zwinięta wiązka miedzianych kabli i starej skrętki sieciowej ze startą izolacją.
2. Idealna przekąska do przeżuwania dla przegrzanej Cyber-Kozy.

### shed_goat_intro
**SYSTEM IMPLANTU** · plik `pl/shed_goat_intro.ogg` · skrót `634c0176`  
_Cyber-Koza podpięta grubym kablem do starego akumulatora · Status: DRM_LOCK: MILK_DENIED_

1. W kącie szopy stoi Cyber-Koza: z sierści wystają miedziane radiatory, jedno oko to tani czerwony skaner,
2. a pod brzuchem świeci zawór dozownika z diodą „DRM_LOCK: MILK_DENIED”.
3. Nerwowo żuje kawałek skrętki i drży od przegrzania.

### shed_goat_shock
**FAGATKA** · plik `pl/shed_goat_shock.ogg` · skrót `05703220`  
_Niebieski łuk wyładowania elektrostatycznego · Metaliczny kopniak w piszczel_

1. TRZASK! Zaledwie musnąłeś chromowany zawór, a moduł „DRM_LOCK:
2. MILK_DENIED” sypnął ładunkiem prosto po palcach, dokładając kopniaka z kopyta.
3. Muszę ją obejść sprytem, kodem albo złapać porządnie za rogi.

### shed_goat_hack_fail
**SYSTEM IMPLANTU** · plik `pl/shed_goat_hack_fail.ogg` · skrót `7e0ec0f9`  
_Czerwony skaner optyczny błyska stroboskopowo · Tryb alarmowy_

1. Klucz korporacyjny odrzucił wstrzyknięty pakiet.
2. Cyber-Koza weszła w tryb alarmowy,
3. ryknęła przesterowanym beczeniem i wyrżnęła kopytem z wyładowaniem elektrostatycznym (-10% HEP).
4. Możesz spróbować innej taktyki albo wrócić po podniesieniu SKRYPTÓW.

### shed_goat_hack_win
**SYSTEM IMPLANTU** · plik `pl/shed_goat_hack_win.ogg` · skrót `5e9d9996`  
_Dioda modułu dozującego zmienia kolor z czerwonego na zielony · Wentylatory zwalniają_

1. Korporacyjny klucz DRM pęka z cichym piskiem terminala.
2. Dioda na wymieniu i skaner optyczny przechodzą w spokojną zieleń,
3. rozgrzane wentylatory zwalniają do cichego pomruku,
4. a gęsty, lekko fosforyzujący na niebiesko płyn spływa czysto prosto do brudnego słoika.

### shed_goat_feed_win
**SYSTEM IMPLANTU** · plik `pl/shed_goat_feed_win.ogg` · skrót `45a6633b`  
_Optyka kozy przechodzi w spokojny bursztyn · Mechaniczny rygiel puszcza_

1. Cyber-Koza łapczywie wciąga przekąskę i zaczyna ją miarowo przeżuwać.
2. Czerwony skaner łagodnieje do ciepłego bursztynowego światła, drżenie miedzianych radiatorów ustaje,
3. a blokada mechaniczna na chromowanym zaworze puszcza bez oporu.
4. Napełniasz słoik gęstym, niebieskawym Cyber-Mlekiem.

### shed_goat_force_win
**SYSTEM IMPLANTU** · plik `pl/shed_goat_force_win.ogg` · skrót `026655cf`  
_Iskry z przetartej izolacji (-5% HEP) · Gwałtowny syk zaworu awaryjnego_

1. Łapiesz kozę twardo za rogi i zapierasz się w wilgotny beton.
2. Uszkodzona izolacja sypie po rękach drobnymi iskrami (-5% HEP),
3. ale zawór awaryjny w końcu ustępuje z głośnym sykiem
4. — w słoiku ląduje pełna porcja fosforyzującego Cyber-Mleka.

### shed_goat_force_fail
**FAGATKA** · plik `pl/shed_goat_force_fail.ogg` · skrót `3a5a58a5`  
_Potężne szarpnięcie rogami · Lądowanie na mokrym asfalcie przed szopą (-15% HEP)_

1. Aaaach! Wyrwała mnie z butów razem z kawałkiem blachy!
2. Leżę na mokrym chodniku przed szopą, a w żebrach dzwoni po kopniaku (-15% HEP).
3. Następnym razem lepiej ją najpierw nakarmić albo zhakować.

### shed_milk_acquired
**SYSTEM IMPLANTU** · plik `pl/shed_milk_acquired.ogg` · skrót `86207a58`  
_Zdobyto przedmiot zużywalny: Cyber-Mleko_

1. Trzymasz w dłoni brudny słoik wypełniony gęstym, lekko fosforyzującym na niebiesko płynem.
2. Śmierdzi miedzią i miętą, ale według odczytów implantu potrafi natychmiast zresetować cały układ biologiczny.
3. Wypijesz go teraz czy schowasz na później?

### shed_flager_milk_comment
**FLAGER** · plik `pl/shed_flager_milk_comment.ogg` · skrót `5aba8cd4`  
_Smaczek audio · Flager przez implant słuchowy_

1. Serio właśnie wydoiłeś zhakowaną kozę w blaszaku?
2. Nie chcę wiedzieć, co w tym jest, ale przynajmniej przestaniesz stękać na łączu.

### shed_goat_done
**SYSTEM IMPLANTU** · plik `pl/shed_goat_done.ogg` · skrót `dc5223dd`  
_Cyber-Koza mruczy cicho przy starym akumulatorze_

1. Cyber-Koza stoi spokojnie w kącie szopy i przeżuwa resztkę niebieskiej skrętki sieciowej.
2. Jej wentylatory pracują równo, a chromowany moduł dozujący pokazuje pusty zbiornik w trybie regeneracji.

### kartofel_scrap_inspect
**SYSTEM IMPLANTU** · plik `pl/kartofel_scrap_inspect.ogg` · skrót `9cc6533a`  
_Sterta e-odpadów na Poziomie -2 · Schemat i prototyp z taśmy izolacyjnej_

1. Wśród spalonych płyt głównych i połamanych radiatorów
2. znajdujesz odręczny schemat oraz dziwaczny gadżet: stary,
3. porysowany pendrive owinięty czarną taśmą izolacyjną,
4. z którego tyłu sterczą dwie ostro zakończone elektrody — miedziana i cynkowa.
5. Mała dioda miga słabo na czerwono: BATTERY: 0% // NEED ORGANIC ELECTROLYTE.

### kartofel_flager_briefing
**FLAGER** · plik `pl/kartofel_flager_briefing.ogg` · skrót `3cab0af4`  
_Trzask implantu słuchowego · Flager na zaszyfrowanym kanale_

1. O, wygrzebałeś mój stary Kartofel-Bank!
2. Słuchaj uważnie, młody: muszę odszyfrować wrażliwy pakiet danych,
3. ale każde wpięcie sprzętu do gniazdka w CyberBloku 4 od razu
4. wystawia nas systemowi predykcyjnemu i procesowi Witek-Omega.

### kartofel_flager_briefing_2
**FLAGER** · plik `pl/kartofel_flager_briefing_2.ogg` · skrót `7b519b35`

1. Potrzebujemy zasilania, które dla algorytmu jest „Biological Glitchem”
2. — dokładnie tak, jak organiczne uprawy, które nie mają adresu MAC.
3. Zdobądź prawdziwego, organicznego ziemniaka z Neo-Vinted albo
4. poszukaj starej skrzynki od hydroponiki w Zaułku za blokiem,
5. wschodnim przejściem z Ulicy, a potem wbij w niego elektrody w Ekwipunku [I].

### kartofel_scrap_done
**FAGATKA** · plik `pl/kartofel_scrap_done.ogg` · skrót `196e290d`  
_Przeszukana sterta e-odpadów na Poziomie -2_

1. Z całej tej sterty spalonego krzemu przydatny był tylko Kartofel-Bank.
2. Reszta nadaje się co najwyżej na podkładki pod krzywe łóżko.

### paulina_crate_inspect
**SYSTEM IMPLANTU** · plik `pl/paulina_crate_inspect.ogg` · skrót `33ca483a`  
_Zaułek za CyberBlokiem 4, pod rurami kondensacyjnymi · Skrzynka „Hydroponika – wersja beta”_

1. W wilgotnym cieniu pod kapiącymi rurami kondensacyjnymi Zaułka leży porzucona,
2. zakurzona skrzynka z wyblakłym markerem „Hydroponika – wersja beta” — dawny eksperyment Pauliny.
3. Przez zmatowiałe wieko widać w ciemnej ziemi jednego,
4. lekko podwiędłego, ale stuprocentowo organicznego ziemniaka.
5. Pokrywę trzyma zardzewiała kłódka.

### paulina_crate_win
**FAGATKA** · plik `pl/paulina_crate_win.ogg` · skrót `e27ebe23`  
_Zardzewiała kłódka puszcza z cichym trzaskiem · Zapach prawdziwej ziemi_

1. Jest!
2. Lekko pomarszczony, brudny od prawdziwego torfu i zupełnie analogowy ziemniak Pauliny.
3. Zero kodu kreskowego, zero adresu MAC.
4. Wystarczy otworzyć Ekwipunek [I] i wbić w niego elektrody Kartofel-Banku.

### paulina_crate_fail
**FAGATKA** · plik `pl/paulina_crate_fail.ogg` · skrót `c853cf78`  
_Rdza sypie się na palce, zamek ani drgnie_

1. Zardzewiała na amen od tej kwaśnej mżawki.
2. Chwilowo nie puszcza — mogę spróbować drugim sposobem,
3. wrócić po rozwinięciu cechy albo sprawdzić czarny rynek na Neo-Vinted.

### paulina_crate_empty
**SYSTEM IMPLANTU** · plik `pl/paulina_crate_empty.ogg` · skrót `21f0b539`  
_Otwarta skrzynka „Hydroponika – wersja beta”_

1. Pusta skrzynka po eksperymencie Pauliny.
2. W środku została już tylko garść wilgotnego podłoża i wyblakła karteczka:
3. „Bez sieci wszystko rośnie wolniej, ale nikt ci tego nie wyłączy zdalnie”.

### kartofel_nugget_fail
**SYSTEM IMPLANTU** · plik `pl/kartofel_nugget_fail.ogg` · skrót `cf8a852e`  
_Ścieżka „Julka” · Gęsty gryzący dym i błękitna iskra z elektrod_

1. Wbijasz miedzianą i cynkową elektrodę prosto w przydziałowego nuggetsa.
2. Syntetyczna masa natychmiast zaczyna skwierczeć, dymić i śmierdzieć spalonym plastikiem.
3. Dioda na pendrive’ie mruga wściekle na czerwono: ERROR: 98% POLYMERS DETECTED.
4. Małe zwarcie kopie Cię po palcach (-5% HEP).
5. Z tego korporacyjnego kleju prądu nie będzie — trzeba znaleźć prawdziwego, organicznego ziemniaka.

### kartofel_charge_scene_1
**SYSTEM IMPLANTU** · plik `pl/kartofel_charge_scene_1.ogg` · skrót `ce059761`  
_Analogowe ładowanie · Zapach pieczonych frytek i cisza radiowa_

1. Elektrody wchodzą w organiczną bulwę z cichym, satysfakcjonującym chrupnięciem.
2. Ziemniak zaczyna lekko skwierczeć, w powietrzu unosi się wyraźny zapach pieczonych frytek,
3. a dioda statusu na Kartofel-Banku przeskakuje z czerwieni na czystą zieleń.
4. Zasilanie organiczne aktywne.
5. System predykcyjny oślepiony.
6. 0% śladu w sieci — skrypt odszyfrowuje się w pełnej ciszy radiowej.

### kartofel_charge_flager_reward
**FLAGER** · plik `pl/kartofel_charge_flager_reward.ogg` · skrót `4c87ee8e`  
_Flager przez implant słuchowy · Przelew BLIK +30 Kredytów_

1. Działa. Mamy czysty zrzut danych na ziemniaku.
2. Jak to kiedyś wycieknie do logów, to korporacje spalą całą tę dzielnicę ze wstydu.
3. Masz tu bliczka, młody.

### kartofel_recharge_scene
**SYSTEM IMPLANTU** · plik `pl/kartofel_recharge_scene.ogg` · skrót `493d85b1`  
_Ponowne ładowanie ogniwa galwanicznego · BATTERY: 100%_

1. Wbijasz miedzianą i cynkową elektrodę w świeżą bulwę.
2. Z cichym skwierczeniem i zapachem pieczonych frytek dioda na Kartofel-Banku znów rozbłyska na zielono.
3. Zasilanie organiczne aktywne — gadżet gotowy do cichego hakowania lub awaryjnego wsparcia w Cyberprzestrzeni.

### fifi_impulse_1
**FAGATKA** · plik `pl/fifi_impulse_1.ogg` · skrót `64f57782`  
_Patrzy na zapisany wpis z 2020-04-12: „Pierwszy mecz Clash Royale — inicjacja węzła Fifi → Kondzio”_

1. Pierdolenie. Fifi nie był żadnym botem z korporacyjnego Excela.
2. Zanim zniknął z sieci cztery lata temu, zostawił mi cynk o skrytce na zewnątrz
3. — w starym paczkomacie w Zaułku za blokiem.
4. Mówił, żebym tam zajrzał, dopiero jak „system zacznie się powtarzać”.
5. Chyba właśnie nadszedł ten moment.

### fifi_impulse_2
**FLAGER** · plik `pl/fifi_impulse_2.ogg` · skrót `a5f1211f`  
_Komentarz Flagera przez implant słuchowy_

1. Młody, jak chcesz grzebać w starych śmieciach z 2020, to rób to szybko.
2. O 20:00 wchodzimy na wizję, a ja nie będę sam niańczył piętnastu milionów Julków.

### street_inpost_before_act2
**SYSTEM IMPLANTU** · plik `pl/street_inpost_before_act2.ogg` · skrót `3243044a`  
_Wrak starego Paczkomatu „InPost-2026” wciśnięty między betonową ścianę a kontener na e-odpady_

1. Żółto-czarna obudowa pokryta graffiti i wypalona kwaśnym deszczem.
2. Większość skrytek dawno wyłamano, ale na samym dole skrytka nr 404 ma wciąż zablokowany,
3. choć pęknięty zamek elektroniczny, a ze zbitego ekranu zwisa luźny port serwisowy USB-C.
4. Na razie nie masz żadnego tropu ani kodu do tej skrytki
5. — ktoś musiałby ci najpierw powiedzieć, czego tu w ogóle szukać.

### street_inpost_inspect
**SYSTEM IMPLANTU** · plik `pl/street_inpost_inspect.ogg` · skrót `053820ca`  
_Stary Paczkomat „InPost-2026” · Skrytka nr 404 bez zasilania sieciowego, luźny port serwisowy USB-C_

1. Stoisz przed zardzewiałym wrakiem Paczkomatu „InPost-2026”.
2. Skrytka nr 404 na samym dole nie ma zasilania z miejskiej sieci,
3. ale po lekkim poruszeniu klawiatury i luźnego portu USB-C zamek reaguje na awaryjne podpięcie.
4. Jak chcesz otworzyć Skrytkę 404?

### street_inpost_keypad
**SYSTEM IMPLANTU** · plik `pl/street_inpost_keypad.ogg` · skrót `aa01e7b6`  
_Klawiatura numeryczna awaryjnego zamka · Oczekiwanie na 6-cyfrowy kod (RRRRMM)_

1. Wciśnięcie awaryjnego podtrzymania budzi na moment bladą klawiaturę numeryczną.
2. Jaka data widniała w logach Kondzia przy wpisie „CLASH_ROYALE_MATCH_01 // FIFI_BRIDGE”?

### street_inpost_wrong_code
**SYSTEM IMPLANTU** · plik `pl/street_inpost_wrong_code.ogg` · skrót `d3e5edf8`  
_Cichy czerwony błysk diody pod klawiaturą · ERR_PIN_MISMATCH_

1. Zamek pika krótko błędem — to nie ta data.
2. Podpowiedź tkwi w logach z pierwszego meczu Clash Royale (kwiecień 2020).
3. Możesz spróbować ponownie albo użyć innej metody.

### street_inpost_opened_deduction
**SYSTEM IMPLANTU** · plik `pl/street_inpost_opened_deduction.ogg` · skrót `89aa465b`  
_Ciche kliknięcie zapadki bez alarmu · Wewnątrz paczka w folii antystatycznej_

1. Wpisujesz 202004.
2. Zamek klika cicho i drzwiczki Skrytki 404 uchylają się bez żadnego alarmu.
3. W środku leży owinięty w folię antystatyczną, stary,
4. fizyczny dysk SSD na złączu SATA z podrapaną naklejką z Clash Royale oraz przyklejoną żółtą karteczką:
5. „Nie podpinaj tego do neta. Odpal offline.”
6. Wróć do Kapsuły Sypialnej i podepnij dysk do lokalnego terminala.

### street_inpost_opened_kartofel
**SYSTEM IMPLANTU** · plik `pl/street_inpost_opened_kartofel.ogg` · skrót `1fcc9b01`  
_Bio-ogniwo Kartofel-Banku zasila elektromagnes poza miejską siecią energetyczną_

1. Podpinasz Naładowany Kartofel-Bank do luźnego portu USB-C.
2. Zielona dioda mruga w ciszy radiowej, zamek odskakuje natychmiast bez ani jednego pakietu w sieci miejskiej.
3. W środku leży owinięty w folię antystatyczną, stary,
4. fizyczny dysk SSD SATA z naklejką z Clash Royale oraz karteczką: „Nie podpinaj tego do neta. Odpal offline.”
5. Wróć do Kapsuły Sypialnej i odpal go offline na terminalu.

### street_inpost_opened_tech
**SYSTEM IMPLANTU** · plik `pl/street_inpost_opened_tech.ogg` · skrót `f7f66abf`  
_Krótki impuls serwisowy otwiera rygiel elektromagnesu_

1. Łączysz się z portem USB-C i posyłasz ręczny impuls 12V na cewkę zamka.
2. Rygiel puszcza z głuchym stuknięciem.
3. W środku leży owinięty w folię antystatyczną, stary,
4. fizyczny dysk SSD SATA z naklejką z Clash Royale oraz karteczką: „Nie podpinaj tego do neta. Odpal offline.”
5. Wróć do Kapsuły Sypialnej i podepnij dysk do lokalnego terminala.

### street_inpost_tech_fail
**FAGATKA** · plik `pl/street_inpost_tech_fail.ogg` · skrót `d1b86c7f`  
_Błękitna iskra na luźnym złączu USB-C (-5% HEP)_

1. Ałć, szlag by to... Zamek zaiskrzył prosto po palcach (-5% HEP).
2. Skorodowane styki robią zwarcie — mogę wpisać kod z logów,
3. spróbować siłowo albo wrócić tu z Naładowanym Kartofel-Bankiem.

### street_inpost_opened_force
**SYSTEM IMPLANTU** · plik `pl/street_inpost_opened_force.ogg` · skrót `a107a318`  
_Głośny trzask rozrywanej rdzy · Drzwiczki Skrytki 404 puszczają_

1. Zardzewiałe drzwiczki puszczają z głośnym trzaskiem wyginanej blachy.
2. W środku leży nietknięty,
3. owinięty w folię antystatyczną stary dysk SSD SATA z naklejką z Clash Royale oraz przyklejoną karteczką:
4. „Nie podpinaj tego do neta. Odpal offline.”
5. Wróć do Kapsuły Sypialnej i podepnij go do lokalnego terminala.

### street_inpost_force_fail
**FAGATKA** · plik `pl/street_inpost_force_fail.ogg` · skrót `4256a721`  
_Ostra zardzewiała krawędź rozcina dłoń (-10% HEP), ale rygiel jest już przekrzywiony_

1. Kurwa mać, rozciąłem dłoń o tę blachę (-10% HEP)!
2. Ale dobrze — zamek już puścił do połowy.
3. Za drugim szarpnięciem wyleci razem z zawiasami.

### street_inpost_done
**SYSTEM IMPLANTU** · plik `pl/street_inpost_done.ogg` · skrót `3e35334c`  
_Otwarta Skrytka nr 404 w zardzewiałym Paczkomacie „InPost-2026”_

1. Skrytka 404 stoi już otworem
2. — na dnie została tylko podarta folia antystatyczna i zapach ozonu po kwaśnym deszczu.

### fifi_decrypt_1
**SYSTEM IMPLANTU** · plik `pl/fifi_decrypt_1.ogg` · skrót `ee3c1f21`  
_Kapsuła Sypialna · Kabel sieciowy odpięty · Odczyt lokalny: FIFI_BACKUP_2027.LOG_

1. Wyciągasz kabel sieciowy z terminala i wpinasz dysk Fifiego przez przejściówkę SATA.
2. Na czarnym ekranie otwiera się pojedynczy plik tekstowo-dźwiękowy: FIFI_BACKUP_2027.LOG.
3. „Elo Fagatka. Jeśli to czytasz, to znaczy,
4. że Kondzio już do ciebie przyszedł ze swoją gadką o wielkim planie i tabelkach w Excelu.
5. Nie wierz mu w ani jedno słowo. To nie system nas poznał w 2020. System nas tylko wykrył,
6. jak już zaczęliśmy robić za duży szum.”

### fifi_decrypt_2
**SYSTEM IMPLANTU** · plik `pl/fifi_decrypt_2.ogg` · skrót `20289aa2`  
_FIFI_BACKUP_2027.LOG (ciąg dalszy) · Eksport kryptograficznego tokena dostępowego_

1. „Zorientowałem się w 2027,
2. kiedy w logach mojego routera pojawiły się wpisy z przyszłości. Chcieli z nas zrobić zamknięty obieg
3. — Kondzio miał zbierać zasięgi, Flager miał trzymać wszystkich za mordę, a ty miałeś być twarzą buntu,
4. który nigdzie nie prowadzi. Wypisałem się z tego przed Pauliną. Zostawiam ci stary token
5. dostępowy do nieoznakowanych węzłów serwisowych. Nie ma go na żadnej mapie. Jak wszystko jebnie
6. — szukaj stref bez zasięgu. Trzymaj ping nisko, mordo.”

### fifi_decrypt_3
**FAGATKA** · plik `pl/fifi_decrypt_3.ogg` · skrót `40aacd1a`  
_Klucz Anomalii zapisany w pamięci podręcznej · Dysk z naklejką Clash Royale wraca do kieszeni kurtki_

1. Więc to tak...
2. Kondzio myśli, że pociąga za sznurki, a sam jest tylko trybikiem w cudzej tabelce.
3. Z tym Kluczem Anomalii od Fifiego dużo trudniej będzie mu mną manipulować
4. — a jeśli wszystko faktycznie runie, mamy adresy poza mapą.

### gpu_alert_flager
**FLAGER** · plik `pl/gpu_alert_flager.ogg` · skrót `ca8429b8`  
_Na terminalu Fagatki wyskakuje czerwony alert Neo-Vinted: „ZABYTEK 2017 — GTX 1080 Ti 11GB, TRZY WENTYLATORY. PŁACZĘ JAK SPRZEDAJĘ. Odbiór osobisty w zaułku za CyberBlokiem 4. 150 Kredytów. Bez marudzenia.”_

1. Młody, rusz dupę.
2. Ta karta powstała przed erą korporacyjnych blokad sprzętowych.
3. Zero telemetrii, zero zaszytego DRM, czysta moc obliczeniowa.
4. Jak ją wstawimy w układ, nasz system nawet nie pierdnie przy transmisji.
5. Tylko patrz mu na ręce, bo Rysiek z zaułka potrafi sprzedać cegłę owiniętą w radiator.

### gpu_alert_flager_replay
**FLAGER** · plik `pl/gpu_alert_flager_replay.ogg` · skrót `fe5b85bf`  
_Odtwarzasz zapisaną wiadomość głosową z alertu Neo-Vinted._

1. Młody, rusz dupę.
2. Ta karta powstała przed erą korporacyjnych blokad sprzętowych.
3. Zero telemetrii, zero zaszytego DRM, czysta moc obliczeniowa.
4. Tylko patrz mu na ręce, bo Rysiek z zaułka potrafi sprzedać cegłę owiniętą w radiator.
5. Kram stoi w Zaułku za CyberBlokiem 4.

### street_rysiek_before_act2
**RYSIEK „BGA”** · plik `pl/street_rysiek_before_act2.ogg` · skrót `ee19f924`  
_Przysadzisty handlarz w upaćkanej topnikiem kurtce roboczej przekłada stare zasilacze w skrzynkach po piwie. Pęknięta soczewka przemysłowego monoklu odbija fioletowy blask uszkodzonego bilbordu._

1. Jeszcze moment, młody — dopiero wykładam skrzynki na matę i czekam na cynk z giełdy.
2. Jak się na dole u was uspokoi ten dziwny szum z Sektora Alfa, to zajrzyj z powrotem.
3. Będę miał na stoliku prawdziwą perełkę z 2017 roku.

### street_rysiek_closed
**SYSTEM IMPLANTU** · plik `pl/street_rysiek_closed.ogg` · skrót `6ab3ad9f`  
_Pusty zaułek za CyberBlokiem 4 · Została tylko porzucona skrzynka po piwie i skrawek maty antystatycznej_

1. Kram „BGA” zniknął bez śladu.
2. Po twoim lewym potwierdzeniu bliczka z Kartofel-Banku Rysiek zwinął
3. stolik w trzy minuty i więcej się w tym sektorze nie pokaże.

### street_rysiek_done
**RYSIEK „BGA”** · plik `pl/street_rysiek_done.ogg` · skrót `0ebc0846`  
_Obraca w palcach śrubokręt gwiazdkowy i zerka na ciebie spod pękniętego monoklu_

1. O, kierownik od Pascala!
2. Więcej takich perełek z 2017 już nie mam, same spalone zasilacze i kable SATA.
3. Jak ci się ta 1080 Ti dobrze sprawuje, to nie gadaj nikomu skąd ją masz, bo mi drony ze skupu wjadą na kram.

### street_rysiek_done — wariant 1
**RYSIEK „BGA”** · plik `pl/street_rysiek_done_v1.ogg` · skrót `d54fa7f2`  
_Uśmiecha się szeroko i aż zaciera upaćkane topnikiem dłonie_

1. O, mój ulubiony klient! Jak tam karta, nie grzeje za mocno w kapsule?
2. Pamiętaj, gwarancja była do bramy — ale jak będziesz chciał kiedyś stary zasilacz bez naklejki, wpadaj śmiało!

### street_rysiek_done — wariant 2 (trusted)
**RYSIEK „BGA”** · plik `pl/street_rysiek_done_v2.ogg` · skrót `85d715c3`  
_Kiwa głową z wyraźnym szacunkiem starego giełdziarza_

1. Jak leci, kolego po fachu?
2. Tej 1080 Ti nikt by lepiej nie ogarnął.
3. Jak mi wpadnie w łapy coś jeszcze ze złotej ery krzemu, to odłożę pod stolik specjalnie dla ciebie.

### street_rysiek_intro
**RYSIEK „BGA”** · plik `pl/street_rysiek_intro.ogg` · skrót `15ed72ea`  
_Zaułek za CyberBlokiem 4 · Kram „BGA”. Spod plastikowego stolika Rysiek wyciąga na zużytą matę antystatyczną ciężką, trzywentylatorową GTX 1080 Ti. Z okolic radiatora zalatuje kurzem i przypaloną pastą._

1. 150 Kredytów, panie kierowniku.
2. Prawdziwa 1080 Ti z 2017 roku — niekopana, tylko pasjans w niedzielę i archiwum rodzinnych zdjęć.
3. Bierz pan, bo za pięć minut wlatuje dron ze skupu e-odpadów i ją przetopią na kondensatory.

### street_rysiek_intro — wariant 1
**RYSIEK „BGA”** · plik `pl/street_rysiek_intro_v1.ogg` · skrót `bf2bf22b`  
_Trzyma obie łapy na karcie i łypie na ciebie spode łba spod pękniętego monoklu_

1. A, to znowu ty, spryciarzu od fałszywego skanera.
2. Stawka bez zmian — 180 Kredytów na stół albo zawijaj się z zaułka, bo mi klientów płoszysz.

### street_rysiek_intro — wariant 2
**RYSIEK „BGA”** · plik `pl/street_rysiek_intro_v2.ogg` · skrót `8e15c6a8`  
_Rozjaśnia mu się twarz, gdy cię poznaje, i zdmuchuje kurz z radiatora_

1. O, kierownik od tych kości DDR4!
2. Dla stałego gościa trzymam spod lady prawdziwą 1080 Ti z 2017.
3. Sto pięćdziesiąt wywoławczo — jak na moje oko prawie nówka,
4. tylko pasjans w niedzielę… no chyba że chcesz sam rzucić okiem.

### street_rysiek_miner_discount
**RYSIEK „BGA”** · plik `pl/street_rysiek_miner_discount.ogg` · skrót `cab4f9fe`  
_Monokl Ryśka zsuwa się z nosa, gdy bezbłędnie pokazujesz palcem żółtawe przebarwienia sekcji VRM na laminacie_

1. O kurde... trafiony, zatopiony.
2. Dobra, młody, widać że znasz się na koparkach z tego bloku.
3. Faktycznie tyrała pod sufitem na lewym prądzie, łożysko wyje, a termopady poszły z dymem.
4. Ale rdzeń GP102 jest zdrowy jak dzwon!
5. Bierz ją za 50 Kredytów i zapomnijmy o sprawie.

### street_rysiek_tech_discount
**RYSIEK „BGA”** · plik `pl/street_rysiek_tech_discount.ogg` · skrót `3397e86a`  
_Kwaśno wykrzywia usta, gdy kręcisz środkowym wentylatorem i słychać suche rzężenie zatartego łożyska_

1. Dobra, dobra, nie drzyj się na cały zaułek!
2. Środkowy wentylator rzęzi, a na pamięciach GDDR5X trzeba dorzucić termopady, bo chodziła w koparce.
3. Ale sam układ GP102 to żyleta.
4. Zrobię ci promocję po znajomości: 60 Kredytów albo stara skrzynka pamięci DDR4 z kapsuły i dobijamy targu.

### street_rysiek_inspect_fail
**RYSIEK „BGA”** · plik `pl/street_rysiek_inspect_fail.ogg` · skrót `bafcc487`  
_Śmieje się chrapliwie pod nosem i z powrotem kładzie łapę na masywnym radiatorze_

1. I co, fachowcu? Lśni jak nowa, co nie?
2. Żadnych wad nie ma, to nie jakiś plastik z 2030.
3. Cena bez zmian — 150 Kredytów na stół albo szukaj sobie dalej w śmietnikach.

### street_rysiek_bluff_discount
**RYSIEK „BGA”** · plik `pl/street_rysiek_bluff_discount.ogg` · skrót `90ce5b43`  
_Na dźwięk fałszywego pingu skanera korporacyjnego z twojego implantu Rysiek blednie i zaczyna w panice wrzucać zasilacze do skrzynki_

1. Kurwa, skaner z Sektora Alfa?! Już tu lecą?!
2. Bierz tę kartę za 70 Kredytów, tylko szybko,
3. daj mi się zwinąć zanim mi naliczą domiar za nielegalny obrót krzemem!

### street_rysiek_bluff_fail
**RYSIEK „BGA”** · plik `pl/street_rysiek_bluff_fail.ogg` · skrót `9a58f9cc`  
_Parska pogardliwym śmiechem i stuka palcem w pęknięty monokl_

1. Myślisz, że ja od wczoraj w tym zaułku stoję, Julku?!
2. Taki tani szum z implantu to mój stary oscyloskop robi na jałowym biegu.
3. Za próbę robienia ze mnie wała stawka idzie w górę: 180 Kredytów i ani grosza mniej!

### street_rysiek_kartofel_win
**SYSTEM IMPLANTU** · plik `pl/street_rysiek_kartofel_win.ogg` · skrót `9c8cddca`  
_Zielona dioda Kartofel-Banku mruga poza miejską siecią · Terminal Ryśka wyświetla fałszywe „BLIK ZAKSIĘGOWANY: 150 K”_

1. Wpinasz Naładowany Kartofel-Bank na ułamek sekundy w złącze serwisowe terminala Ryśka.
2. Ekranik mruga na zielono, handlarz uśmiecha się zadowolony i wręcza ci ciężką GTX 1080 Ti.
3. Zanim zorientuje się, że przelew nigdy nie istniał w miejskiej sieci,
4. znikasz za rogiem — a Rysiek zwija swój kram z zaułka na dobre.
5. Wróć do terminala w Kapsule Sypialnej.

### street_rysiek_buy_blind
**RYSIEK „BGA”** · plik `pl/street_rysiek_buy_blind.ogg` · skrót `0c44134f`  
_Chowa kredyty błyskawicznie do kieszeni kurtki i wciska ci ciężką kartę owiniętą w starą folię bąbelkową_

1. No, z takim klientem to ja lubię robić interesy!
2. Tylko pamiętaj — gwarancja do bramy, a potem się nie znamy.
3. Z fartem, kierowniku!

### street_rysiek_buy_success
**RYSIEK „BGA”** · plik `pl/street_rysiek_buy_success.ogg` · skrót `c75ec095`  
_Kiwa głową z niechętnym szacunkiem, zawijając masywną kartę w antystatyczną torbę_

1. Twardy z ciebie zawodnik, młody.
2. Zadbaj o nią w tej swojej kapsule — zrób jej dobry undervolting, bo inaczej wywali korki na całym Poziomie -2.
3. Powodzenia!

### gpu_capsule_blind_service
**SYSTEM IMPLANTU** · plik `pl/gpu_capsule_blind_service.ogg` · skrót `357220b1`  
_Kapsuła Sypialna · Biurko Fagatki · ALERT TERMICZNY: 94°C NA BIEGU JAŁOWYM!_

1. Kładziesz kupioną w ciemno GTX 1080 Ti na biurku obok pustych puszek i podajesz napięcie rozruchowe.
2. Wentylatory natychmiast wchodzą na 100% obrotów,
3. a z radiatora bucha gorący zapach spalonej pasty termoprzewodzącej!
4. Jeśli zostawisz ją w tym stanie, w Akcie III podczas transmisji na żywo wywoła spięcie i zadławi sygnał.
5. Co robisz?

### gpu_capsule_service_win
**SYSTEM IMPLANTU** · plik `pl/gpu_capsule_service_win.ogg` · skrót `5f08ea10`  
_Zaschnięta skorupa schodzi pod alkoholem izopropylowym · Napięcie rdzenia obniżone o 85 mV_

1. Rozkręcasz masywny radiator, oczyszczasz rdzeń GP102 i zbijasz napięcie robocze,
2. żeby nie wywaliła bezpieczników na całym Poziomie -2.
3. Trzy wentylatory schodzą do cichego, równego pomruku — temperatura spada poniżej 60°C.

### gpu_capsule_service_fail
**FAGATKA** · plik `pl/gpu_capsule_service_fail.ogg` · skrót `b010e4df`  
_Stara pasta kruszy się jak beton, a śrubka przy sekcji VRM ani drgnie_

1. Cholera, stara pasta skamieniała na wiór
2. — bez świeżej tubki MX-31 z Neo-Vinted (25 K) albo pewniejszej ręki z lutownicą nie ruszę tego termopadu.
3. Zawsze mogę też zaryzykować bez serwisu...

### gpu_capsule_clean_service
**SYSTEM IMPLANTU** · plik `pl/gpu_capsule_clean_service.ogg` · skrót `f91af9c6`  
_Kapsuła Sypialna · Biurko Fagatki obok pustych puszek · Szybki serwis, czyszczenie i undervolting_

1. Kładziesz masywną GTX 1080 Ti na biurku.
2. Ponieważ od razu wiedziałeś, czego szukać, szybkie czyszczenie radiatora,
3. poprawa termopadów i lekki undervolting (żeby nie wywaliła bezpieczników
4. na całym Poziomie -2) przywracają jej pełną sprawność z 2017 roku.

### gpu_capsule_monologue_1
**FLAGER** · plik `pl/gpu_capsule_monologue_1.ogg` · skrót `96dde870`  
_W słuchawce rozlega się ciche, pełne szacunku gwizdnięcie, a po chwili chłodny głos Flagera nabiera rzadkiej u niego, niemal fanatycznej pasji._

1. Patrz na to, młody. Dotykasz historii.
2. Prawdziwy, nieokrojony Pascal.
3. Rdzeń GP102, trzy tysiące pięćset osiemdziesiąt cztery jednostki
4. CUDA i jedenaście gigabajtów pamięci GDDR5X na szerokiej,
5. trzysta pięćdziesięciodwubitowej szynie.
6. Prawie pięćset gigabajtów na sekundę czystej przepustowości.
7. Zero plastikowych bajerów, dwieście pięćdziesiąt watów uczciwego poboru prądu,
8. który idzie prosto w obliczenia, a nie w korporacyjne bajki.

### gpu_capsule_monologue_2
**FLAGER** · plik `pl/gpu_capsule_monologue_2.ogg` · skrót `4cfc19aa`  
_Przez chwilę słychać tylko ciche klikanie klawiatury po drugiej stronie łącza._

1. Wiesz, dlaczego dzisiaj w 2031 roku ten kawałek krzemu z 2017 jest wart więcej niż połowa tego sektora?
2. Bo to była ostatnia prawdziwa karta z surową mocą.
3. Ostatnia generacja, zanim korporacje wmówiły ludziom, że nie potrzebują wydajności,
4. bo wszystko im „domaluje” jakiś pieprzony Neural Rendering.
5. Fałszywe klatki, halucynacje z sieci neuronowych, mydło skalowane przez algorytmy z chmury...
6. Cały ten współczesny sprzęt to jedna wielka proteza dla Julków, którzy nawet nie widzą,
7. że połowa obrazu na ich monitorze jest zmyślona przez system predykcyjny.

### gpu_capsule_monologue_3
**FLAGER** · plik `pl/gpu_capsule_monologue_3.ogg` · skrót `ba5bc5a7`  
_Flager na moment przestaje stukać w klawiaturę._

1. A 1080 Ti? Ona nie zgaduje.
2. Ona nie ma rdzeni Tensor, nie ma zaszytej telemetrii,
3. nie pyta serwera w Sektorze Alfa o pozwolenie na wyrenderowanie piksela.
4. Jak jej każesz policzyć geometrię albo przepchnąć pakiet, to bierze to na klatę czystą, brutalną rasteryzacją.
5. Surowy krzem, zero ściemy.
6. Wpinaj ją w układ, zrób lekki undervolting, żeby nie wyjebało korków na całym Poziomie -2,
7. i pokażmy tym korporacyjnym algorytmom, jak wygląda prawdziwa moc obliczeniowa.

### gpu_capsule_monologue_sarcasm
**FLAGER** · plik `pl/gpu_capsule_monologue_sarcasm.ogg` · skrót `e82e457c`  
_Przez łącze implantowe przelatuje suche parsknięcie._

1. Bo karta nie płacze na czacie, jak jej kabel przetną. Lutuj i nie gadaj.

### gpu_capsule_decision
**SYSTEM IMPLANTU** · plik `pl/gpu_capsule_decision.ogg` · skrót `e06b86e6`  
_GTX 1080 Ti leży gotowa na biurku w Kapsule Sypialnej · Wybierz jej ostateczne przeznaczenie_

1. Trzy wentylatory Pascala wirują równo na testowym zasilaczu.
2. Zanim przykręcisz ją na stałe, zdecyduj, co zrobić z tym reliktem z 2017 roku:

### gpu_outcome_mount
**FLAGER** · plik `pl/gpu_outcome_mount.ogg` · skrót `07a6073d`  
_Potężna karta na zewnętrznym riserze PCIe mruczy cicho obok terminala, a zielona dioda Pascala odbija się na biurku_

1. Piękna sprawa. 11 giga czystego krzemu bez korporacyjnego kagańca.
2. W końcu wyglądasz jak profesjonalista, młody.

### gpu_outcome_sell
**FLAGER** · plik `pl/gpu_outcome_sell.ogg` · skrót `6c240fea`  
_Aukcja „KOLEKCJONERSKI RELIKT 2017 — SPRAWDZONA, PO SERWISIE” zamyka się po trzech minutach · +300 Kredytów_

1. Szkoda takiego sprzętu, ale marża ładna.
2. Tylko nie przepal tego w jeden wieczór jak Julek.

### gpu_outcome_flager
**FLAGER** · plik `pl/gpu_outcome_flager.ogg` · skrót `0657d141`  
_Po drugiej stronie implantu zapada zaskoczona cisza, po czym słychać cichy, autentyczny śmiech mentora_

1. Kurwa, młody... serio oddajesz mi swojego Pascala?
2. Wiesz co, wstawię ją prosto w główny węzeł stabilizacji.
3. Jak wejdziesz do rdzenia Witek-Omegi w Akcie IV, ta bestia weźmie pierwsze uderzenie roju na swoją klatę.
4. Masz moje słowo.

### act3_stream_outro_3
**FLAGER** · plik `pl/act3_stream_outro_3.ogg` · skrót `9c16f661`  
_Kamery gasną, ale zielony oscyloskop na łączu prywatnym wciąż pulsuje_

1. Macie pięć minut, żeby ogarnąć swoje życie. Wstawajcie, brudasy.
2. — Kamery off. A ty, Fagatka, nie rozłączaj się.
3. Kondzio chce się rozliczyć, a ja muszę przepiąć zasilanie w Serwerowni na -2.
4. Daj mi kwadrans, potem schodzimy.

### act3_stream_outro_3 — wariant 1 (trusted/warm)
**FLAGER** · plik `pl/act3_stream_outro_3_v1.ogg` · skrót `d324747c`  
_Kamery gasną; w prywatnym kanale głos Flagera brzmi spokojniej, niemal po partnersku_

1. Roznieśliśmy tę antenę, Fagatka — szacun. Kamery off.
2. Nie rozłączaj się jeszcze: Kondzio chce się rozliczyć, a ja przepinam zasilanie w Serwerowni na -2.
3. Daj mi kwadrans, potem schodzimy razem.

### act3_after_kondzio_1
**KONDZIO** · plik `pl/act3_after_kondzio_1.ogg` · skrót `bc8e25ba`  
_Studio Kondzia gaśnie, ale fioletowy hologram zostaje w kapsule — tylko już bez uśmiechu do kamery_

1. Wyłączyli nas z anteny, ale ja jeszcze nie skończyłem.
2. Kanał prywatny, bez widzów.
3. Porozmawiajmy jak ludzie, którzy właśnie przewrócili ramówkę całego sektora.

### act3_after_kondzio_triumph
**KONDZIO** · plik `pl/act3_after_kondzio_triumph.ogg` · skrót `cd50a225`  
_Za hologramem przewijają się wykresy, które pną się pionowo w górę jak kolejka górska_

1. Trzy miliony udostępnień, zarząd Sektora Alfa dzwoni do mnie od dwudziestu minut.
2. Ludzie wyłączają kapsuły i wychodzą na klatki schodowe, Fagatka.
3. Na klatki!
4. Algorytm nie wie, co z tym zrobić — oznaczył nas jako „anomalię behawioralną”.

### act3_after_kondzio_mixed
**KONDZIO** · plik `pl/act3_after_kondzio_mixed.ogg` · skrót `e30fc830`  
_Hologram przewija słupki: połowa zielona, połowa czerwona_

1. Połowa czatu wstała, połowa napisała, że jesteśmy sektą z piwnicy.
2. Statystycznie to i tak najlepszy wynik od czasu, gdy pokazałem medytację z kotem.
3. Zarząd jest... zaintrygowany.

### act3_after_kondzio_flop
**KONDZIO** · plik `pl/act3_after_kondzio_flop.ogg` · skrót `5d6cc017`  
_Hologram poprawia marynarkę, jakby chciał przykryć nią słupki oglądalności_

1. Nie będę słodził.
2. Dzwoniący wyszli z anteny bardziej zjulkowani, niż weszli, a reklamodawcy pytają, czy to był skecz.
3. Ale wiesz, co jest dziwne?
4. Nikt nie przełączył kanału.
5. Piętnaście milionów ludzi patrzyło do samego końca.

### act3_after_kondzio_2
**FAGATKA** · plik `pl/act3_after_kondzio_2.ogg` · skrót `6ae596da`  
_Odpala prawdziwego szluga od żarzącego się jeszcze peta_

1. Liczby liczbami.
2. Mów, ile jest na koncie i czego jeszcze chcesz, bo widzę po hologramie, że coś kombinujesz.

### act3_after_kondzio_deal
**KONDZIO** · plik `pl/act3_after_kondzio_deal.ogg` · skrót `cc350c8c`  
_Splata palce i pochyla się do przodu, jakby siedział za biurkiem prezesa_

1. Jutro o 20:00 druga transmisja.
2. Ekskluzywnie dla Sektora Alfa — zamknięty kanał, czyści widzowie, sponsor z branży suplementów.
3. Podział osiemdziesiąt do dwudziestu.
4. Dla mnie, oczywiście — to ja ryzykuję licencję.

### act3_after_kondzio_deal — wariant 1 (hostile)
**KONDZIO** · plik `pl/act3_after_kondzio_deal_v1.ogg` · skrót `90afe821`  
_Hologram mruga chłodnym fioletem, bez krzty udawanej serdeczności_

1. Nie lubimy się, wiem. Ale liczby lubią nas obu.
2. Jutro o 20:00 druga transmisja dla Sektora Alfa, zamknięty kanał.
3. Osiemdziesiąt do dwudziestu dla mnie — i nie zaczynaj,
4. to hojna oferta jak na kogoś, kto mnie publicznie prześwietlał.

### act3_after_kondzio_deal — wariant 2 (warm/trusted)
**KONDZIO** · plik `pl/act3_after_kondzio_deal_v2.ogg` · skrót `e276f55e`  
_Uśmiecha się szczerze, pierwszy raz bez studyjnego filtra_

1. Jutro o 20:00 druga transmisja, ekskluzywnie dla Sektora Alfa.
2. Zamknięty kanał, sponsor z suplementów.
3. Wiem, że osiemdziesiąt do dwudziestu dla mnie brzmi jak rozbój, ale tak się zaczyna w tej branży.
4. Zaufaj mi.

### act3_after_deal_win
**KONDZIO** · plik `pl/act3_after_deal_win.ogg` · skrót `8af2db0c`  
_Długa pauza. Hologram zacina się na pół sekundy, jakby ktoś po drugiej stronie liczył na palcach_

1. Pół na pół... i trzysta za dzisiaj. Przelew poszedł.
2. Wiesz, że zarząd mnie za to zje? Nieważne.
3. Lubię przegrywać z kimś, kto umie się targować.

### act3_after_deal_fail
**KONDZIO** · plik `pl/act3_after_deal_fail.ogg` · skrót `b13be828`  
_Uśmiecha się cierpliwie, jak do dziecka, które próbuje negocjować kieszonkowe_

1. Ładna przemowa. Na antenie by przeszła.
2. Tu jest kanał prywatny, Fagatka — a tu liczę ja.
3. Osiemdziesiąt do dwudziestu albo nic.
4. Przemyśl to na spokojnie w swojej piwnicy.

### act3_after_bandwidth_win
**FAGATKA** · plik `pl/act3_after_bandwidth_win.ogg` · skrót `2c61c538`  
_Przełącza wizjer na podgląd ruchu sieciowego i patrzy, jak pakiety Kondzia przeciskają się przez stary światłowód_

1. Twój sygnał idzie po naszym łączu jak po autostradzie, bo ktoś mu ją poszerzył.
2. Na kanale jest trzeci uczestnik, Kondzio.
3. Siedzi od początku streamu i nic nie nadaje — tylko słucha.
4. I nie siedzi w Sektorze Alfa. Siedzi pod nami.

### act3_after_bandwidth_win_2
**KONDZIO** · plik `pl/act3_after_bandwidth_win_2.ogg` · skrót `9435ea3e`  
_Hologram pierwszy raz traci rytm i zaczyna mówić szybciej_

1. Pod wami jest tylko Serwerownia Flagera i farma HyperQuantumCPU.
2. Jeśli ktoś się podpiął do farmy... to wszystko, co dziś nadaliśmy, poszło też do niego.
3. Powiedz Flagerowi. Dziś, nie jutro.

### act3_after_bandwidth_fail
**FAGATKA** · plik `pl/act3_after_bandwidth_fail.ogg` · skrót `6d80a569`  
_Mruży oczy nad podglądem ruchu, który skacze jak szum na starym kineskopie_

1. Pakiety skaczą jak pchły po starym kocu.
2. Coś jest nie tak z tym łączem, ale bez sniffera nie powiem ci, co.

### act3_after_deal_more
**KONDZIO** · plik `pl/act3_after_deal_more.ogg` · skrót `0067ad72`

1. Coś jeszcze, czy mogę wracać tłumaczyć zarządowi, czemu piętnaście milionów ludzi stoi na klatkach schodowych?

### act3_after_kondzio_end
**KONDZIO** · plik `pl/act3_after_kondzio_end.ogg` · skrót `e81ffd1e`  
_Hologram blednie do półprzezroczystości, ale nie znika z kapsuły_

1. Dobrze. Zostawiam kanał otwarty — gdybyś zmienił zdanie, jestem tu.
2. I Fagatka... coś z podziemi zżera mi sygnał od godziny.
3. Uważaj na siebie na tym -2.

### act3_after_kondzio_repeat
**KONDZIO** · plik `pl/act3_after_kondzio_repeat.ogg` · skrót `45339694`

1. Kanał otwarty, zarząd dzwoni co trzy minuty.
2. Jeśli chcesz wrócić do rozmowy o jutrzejszej transmisji — słucham.

### act3_vod_1
**SYSTEM IMPLANTU** · plik `pl/act3_vod_1.ogg` · skrót `f8aacbb0`  
_Na małym monitorze nad kamerą rusza nagranie z 20:00. Pasek przewijania skacze po trzech godzinach materiału._

1. POWTÓRKA TRANSMISJI // PROGRAM PIONIZACJA // 20:00–22:47
2. > Szczyt oglądalności: 15 102 044
3. > Kolejka dzwoniących: 4 obsłużonych · 1 oczekujący (połączenie odrzucone przez system)

### act3_vod_2
**FAGATKA** · plik `pl/act3_vod_2.ogg` · skrót `02a12e3f`  
_Przewija klatka po klatce, z petem w kąciku ust_

1. Pięciu dzwoniących? Odebraliśmy czterech. Kto był piąty...
2. „W1TEK_2025”, w kolejce od równej 20:00. I czekaj — 47:12. Jedna klatka.
3. Cała rdzawa.

### act3_vod_trace_win
**WITEK-OMEGA** · plik `pl/act3_vod_trace_win.ogg` · skrót `ecfe9536`  
_Klatka rozwija się na cały monitor. Rdzawe litery na czarnym tle, czcionką z terminali z 2025 roku._

1. > WIDZIAŁEM CAŁY STREAM, FAGATKA > CZTERECH DZWONIĄCYCH.
2. PIĄTEGO NIE WPUŚCILIŚCIE > NIC NOWEGO

### act3_vod_trace_win_2
**FAGATKA** · plik `pl/act3_vod_trace_win_2.ogg` · skrót `f8974171`  
_Gasi szluga szybciej, niż zamierzał_

1. Ta klatka nie przyszła z zewnątrz.
2. Wstrzyknął ją ktoś, kto miał dostęp do naszego enkodera — na łączu Flagera.
3. Zapisuję jego sygnaturę. Jak go spotkam w sieci, poznam po zapachu.

### act3_vod_trace_fail
**FAGATKA** · plik `pl/act3_vod_trace_fail.ogg` · skrót `ebaa07cf`  
_Klatka pęka na piksele i znika z nagrania na jego oczach. Ekran terminala obok na sekundę zachodzi rdzą._

1. Skasowała się. Sama.
2. Nagranie nie kasuje się samo, chyba że ktoś po drugiej stronie widzi, że w nie patrzysz.

### act3_vod_skip
**FAGATKA** · plik `pl/act3_vod_skip.ogg` · skrót `16924c73`  
_Wyłącza monitor, ale ekran terminala obok na sekundę zachodzi rdzą_

1. Kompresja. Na pewno kompresja.

### act3_vod_again
**SYSTEM IMPLANTU** · plik `pl/act3_vod_again.ogg` · skrót `e7aaf73b`  
_Nagranie stoi na stopklatce. Licznik dzwoniących wciąż pokazuje jednego oczekującego._

1. POWTÓRKA TRANSMISJI // 47:12 — klatka oznaczona przez Fagatkę.

### act3_feed_hub
**SYSTEM IMPLANTU** · plik `pl/act3_feed_hub.ogg` · skrót `db5d2ec8`  
_Skrzynka odbiorcza wyje powiadomieniami jak alarm przeciwpożarowy_

1. NEO-POCZTA // 3 412 nowych wiadomości po transmisji.
2. Filtr „znajomi z bloku i okolic”:

### act3_feed_sasiad_fixed
**SĄSIAD Z CELI 4B** · plik `pl/act3_feed_sasiad_fixed.ogg` · skrót `03814829`  
_Wiadomość głosowa, w tle szum klatki schodowej i trzask zapalniczki_

1. Oglądałem na wizjerze, który mi naprawiłeś — czysty obraz, zero chwilówek.
2. Jak gadałeś o tym kablu z Allegro, to pół piętra wyszło na korytarz.
3. Stoimy tu teraz i palimy.
4. Pierwszy raz od lat ktoś się tu do kogoś odezwał.

### act3_feed_sasiad
**SĄSIAD Z CELI 4B** · plik `pl/act3_feed_sasiad.ogg` · skrót `9c273ef9`  
_Krótka wiadomość tekstowa, pisana jednym palcem_

1. Nie odzywałem się od tamtego razu, ale... widziałem stream.
2. Przez szparę w drzwiach od 4C, bo mój wizjer dalej świruje.
3. Jak będziesz wracał z tego swojego -2, zapukaj. Mam coś do pogadania.

### act3_feed_melci_ok
**MYSZKA MELCI** · plik `pl/act3_feed_melci_ok.ogg` · skrót `85e3928f`  
_Wiadomość z doklejonym gifem kota w kominiarce_

1. Widziałam cię w telewizji, milionerze z piwnicy.
2. Muszę przyznać — ten tekst o Julku to było coś.
3. Pół ulicy pod latarnią gadało tylko o tym.
4. Jakbyś kiedyś wyszedł na powierzchnię bez misji ratowania świata, wiesz, gdzie stoję.

### act3_feed_melci_slap
**MYSZKA MELCI** · plik `pl/act3_feed_melci_slap.ogg` · skrót `b90e95cf`  
_Wiadomość bez emotek, co u Melci znaczy więcej niż krzyk_

1. Widziałam stream.
2. Ładnie mówisz o szacunku do ludzi jak na kogoś, kto mi przywalił pod latarnią.
3. Piętnaście milionów może ci wierzyć. Ja pamiętam.

### act3_feed_rysiek
**RYSIEK „BGA”** · plik `pl/act3_feed_rysiek.ogg` · skrót `8f536a6b`  
_Wiadomość pisana capslockiem, z literówkami i rozmazanym zdjęciem kramu_

1. FACHOWCU!!! oglądałem na starym kineskopie w kramie,
2. cały zaułek się zebrał. jak mówiłeś o składaniu kompów ze
3. śmietnika to mi się łza zakręciła. jutro mam promocję „na Fagatkę”
4. — wszystko z demobilu -10%. nie dziękuj.

### act3_feed_danek
**DANEK JASNOWIDZ** · plik `pl/act3_feed_danek.ogg` · skrót `be4960e5`  
_Wiadomość przychodzi o 22:47:00, co do sekundy w chwili końca streamu_

1. Widziałem cię w kineskopie, zanim się włączyłeś.
2. Za tobą stał rdzawy człowiek. Nie w kapsule — w kablu.
3. Siedział w kablu i słuchał.
4. Jak zejdziesz pod ziemię, nie patrz mu w oczy, tylko w port.
5. Port nie kłamie.

### act3_feed_julek
**SYSTEM IMPLANTU** · plik `pl/act3_feed_julek.ogg` · skrót `1c555d5b`  
_Wiadomość z konta założonego o 22:51. Zero znajomych, zero zdjęć._

1. JULEK_Z_SEKTORA_C: nie wiem po co to piszę. jestem tym julkiem. od roku nie
2. wyszedłem z kapsuły. po waszym streamie wyszedłem. stoję na dachu bloku,
3. pada kwas, a ja się śmieję jak debil. nie odpisuj. chciałem tylko żebyś wiedział.

### act3_feed_julek_2
**FAGATKA** · plik `pl/act3_feed_julek_2.ogg` · skrót `54439759`  
_Patrzy na wiadomość dłuższą chwilę i nie odpisuje_

1. Peszek, Julek. Witaj na zewnątrz.

### act3_after_door_wait
**FLAGER** · plik `pl/act3_after_door_wait.ogg` · skrót `e8f03f23`  
_Głos w słuchawce, w tle szczęk przekaźników_

1. Gdzie się wybierasz?
2. Kondzio wisi na prywatnym kanale i spamuje mi, że nie odbierasz.
3. Rozlicz się z nim, zanim zejdziemy — nie chcę, żeby jutro pisał do mnie o karach umownych.

### act3_descent_1
**FLAGER** · plik `pl/act3_descent_1.ogg` · skrót `77082b09`  
_Głos w słuchawce, przerywany trzaskiem. W tle wyją wentylatory i coś metalicznie stuka._

1. Zasilanie przepięte.
2. Serwerownia stoi, ale farma HyperQuantumCPU dziwnie mi się dziś grzeje, a nikt na niej nic nie liczy.
3. Schodź, młody. Winda serwisowa za kotłownią, kod 2025. Tak, wiem.
4. Śmieszne.

### act3_descent_1 — wariant 1 (trusted/warm)
**FLAGER** · plik `pl/act3_descent_1_v1.ogg` · skrót `3d7332ab`  
_Głos w słuchawce, spokojniejszy niż zwykle, choć w tle wyją wentylatory_

1. Zasilanie przepięte. Dobra robota dziś, Fagatka, serio.
2. Tylko farma HyperQuantumCPU grzeje mi się bez powodu, a nikt na niej nic nie liczy.
3. Schodź — winda serwisowa za kotłownią, kod 2025. Nie śmiej się.

### act3_descent_1 — wariant 2 (hostile/tense)
**FLAGER** · plik `pl/act3_descent_1_v2.ogg` · skrót `9d98d35a`  
_Głos w słuchawce, szorstki i zmęczony_

1. Zasilanie przepięte.
2. Rusz dupę, farma grzeje mi się bez powodu i nie mam czasu na twoje fochy.
3. Winda serwisowa za kotłownią, kod 2025. Nie komentuj.

### act3_descent_hub
**FLAGER** · plik `pl/act3_descent_hub.ogg` · skrót `4fea3872`  
_W słuchawce słychać, jak zaciąga się szlugiem i czeka_

1. Coś jeszcze, czy schodzisz?

### act3_descent_room
**FLAGER** · plik `pl/act3_descent_room.ogg` · skrót `7a2bc293`

1. Piętro pod kotłownią, którego nie ma na planach bloku.
2. Szafy serwerowe, farma HyperQuantumCPU, zawór ciekłego azotu, który pamięta czasy, kiedy prąd był tani.
3. Stamtąd robię całą Pionizację — każdy twój bliczek przeszedł przez te szafy.

### act3_descent_why
**FLAGER** · plik `pl/act3_descent_why.ogg` · skrót `1615a191`  
_Długa cisza w słuchawce, tylko szum wentylatorów_

1. Bo w 2025 płakałeś na czacie jak wszyscy, ale jako jedyny potem wstałeś i zrobiłeś to obejście na routerze.
2. Sam. Z kablem za dwadzieścia ziko.
3. Kolejka do Pionizacji jest pełna ludzi, którzy chcą, żeby ktoś za nich wstał.
4. Ty nie chciałeś.

### act3_descent_why — wariant 1 (hostile/tense)
**FLAGER** · plik `pl/act3_descent_why_v1.ogg` · skrót `b9e5814b`  
_Długa cisza w słuchawce, tylko szum wentylatorów_

1. Bo byłeś najtańszy. — Dobra, nie tylko.
2. W 2025 płakałeś jak wszyscy, ale potem sam zrobiłeś obejście na routerze.
3. Tacy się nie zdarzają często.
4. Nie rób z tego wielkiej sprawy.

### act3_descent_witek
**FLAGER** · plik `pl/act3_descent_witek.ogg` · skrót `70733cfc`  
_Stukot klawiatury w tle urywa się w pół słowa_

1. ... To niemożliwe. Witek nie ma dostępu do niczego od 2025.
2. Sam mu odciąłem uprawnienia, osobiście. — Dobra.
3. Schodź szybko i nic nie dotykaj, dopóki nie przejrzę logów enkodera.

### act3_descent_leak
**FLAGER** · plik `pl/act3_descent_leak.ogg` · skrót `7bb53dcd`  
_Słychać, jak przełącza coś na konsoli, raz, drugi, trzeci_

1. Kondzio widzi spiski w każdym pingu.
2. — Ale farma faktycznie grzeje się bez obciążenia.
3. Jeśli ktoś na niej siedzi, to znaczy, że siedzi w samym sercu Pionizacji.
4. Zejdź i sprawdzimy razem.

### act3_descent_leash_win
**FLAGER** · plik `pl/act3_descent_leash_win.ogg` · skrót `76f283a4`  
_Pierwszy raz od początku znajomości Flager nie odpyskowuje od razu_

1. Dobra. Masz rację.
2. Po dzisiejszym streamie nie jesteś już moim pionkiem, tylko wspólnikiem.
3. Zejdź, kiedy będziesz gotowy. Czekam.

### act3_descent_leash_fail
**FLAGER** · plik `pl/act3_descent_leash_fail.ogg` · skrót `b1ffc764`  
_Parska śmiechem prosto w mikrofon_

1. Zejdziesz, kiedy ja powiem, bo to ja płacę za prąd w tej twojej puszce.
2. Jeden dobry stream i już gwiazda. Rusz się.

### act3_descent_go
**FAGATKA** · plik `pl/act3_descent_go.ogg` · skrót `1b0bac2a`  
_Zarzuca kurtkę, wsuwa paczkę prawdziwych szlugów do kieszeni i ostatni raz patrzy na swoją kapsułę_

1. Dobra. Pokaż mi tę swoją piwnicę pod piwnicą.

### act3_descent_arrive
**SYSTEM IMPLANTU** · plik `pl/act3_descent_arrive.ogg` · skrót `66fb873a`  
_Winda serwisowa zgrzyta przez trzy piętra betonu. Drzwi otwierają się na szum setek wentylatorów._

1. SERWEROWNIA POZIOMU -2 // Centrum Danych Programu Pionizacja.
2. Przy stanowisku po prawej mruga wizjer Flagera,
3. a w głębi sali Główna Konsola wyświetla: ARCHIWUM KONFLIKTÓW: WITEK — gotowe do testu.

### danek_intro_1
**DANEK JASNOWIDZ** · plik `pl/danek_intro_1.ogg` · skrót `22ffe9ad`  
_Przerobiona suszarnia obok Piwnicy. Na sznurach zamiast prania wiszą wydruki z drukarki igłowej, pod ścianą buczy stos monitorów CRT. Danek siedzi po turecku na materacu, w hełmie z folii miedzianej oklejonym elektrodami EKG._

1. Widzisz tę czerwoną kropkę?
2. To jest apokalipsa za trzy dni.
3. Ale obraz mi się rozjeżdża, bo ten towar od chłopaków z góry to sama chemia z korpo.
4. Potrzebuję czegoś czystego, mocniejszego, z charakterem.
5. Jak zasnę na trzeźwo, to koniec — wyłączy mi się radar i nikt nie wyłapie anomalii.

### danek_intro_2
**DANEK JASNOWIDZ** · plik `pl/danek_intro_2.ogg` · skrót `2cac76ba`  
_Wskazuje na tablicę: mapę dzielnicy przeszytą czerwonymi kablami ze skrętki. Obraz na monitorach drga jak stream w 144p._

1. Słuchaj, Fagatka, nie patrz na mnie jak na ćpuna.
2. Ja tu robię za cały wydział prewencji czasoprzestrzennej.
3. Widzisz te mapy? Każda nitka to potencjalny koniec świata.
4. Dopóki trzymam cykl i mam dobry temat, wyłapuję te anomalie, zanim się zmaterializują.
5. Wystarczy skasować jeden drobny element z przeszłości i cyk — ludzkość kupuje sobie kolejny tydzień.

### danek_intro_3
**FAGATKA** · plik `pl/danek_intro_3.ogg` · skrót `28c9a4aa`  
_Zerkasz na otwartą szufladę pod stosem monitorów. Pełna fiolek, strzykawek i woreczków strunowych._

1. Przecież masz pełną szufladę tego swojego stuffu.

### danek_intro_4
**DANEK JASNOWIDZ** · plik `pl/danek_intro_4.ogg` · skrót `02d73f8c`  
_Zatrzaskuje szufladę kolanem, nie wstając z materaca._

1. Ten? Ten już nie klepie, młody!
2. Na tym to ja co najwyżej przewidzę, że jutro w automacie znowu zabraknie sosu do nuggetsów.
3. Do wykrywania apokalipsy potrzebuję nowej receptury.
4. Jak przerwę cykl i zasnę normalnie, to mój mózg zresetuje bufory.
5. Wizje znikną, mapy zgasną i za tydzień wszyscy tu wyparujemy.
6. Idziesz szukać składników, czy wolisz koniec świata?

### danek_intro_decline
**DANEK JASNOWIDZ** · plik `pl/danek_intro_decline.ogg` · skrót `680e564a`  
_Wzrusza ramionami i wraca wzrokiem do pulsującej kropki._

1. Szanuję. Fatalizm to też jakiś temat.
2. Jak zmienisz zdanie, to wiesz, gdzie mnie szukać.
3. Ja się stąd nie ruszam — dosłownie, nogi mi zdrętwiały w 2029.

### danek_intro_recipe
**DANEK JASNOWIDZ** · plik `pl/danek_intro_recipe.ogg` · skrót `22dfca8e`  
_Wyrywa ze sznura wydruk i dyktuje z niego jak z recepty._

1. Po pierwsze: koncentrat z chłodzenia tej koparki, co za ścianą żre prąd z całego bloku.
2. Nie widzisz jej?
3. Idź od skrzynki rozdzielczej w Piwnicy za grubym czarnym kablem, który nie idzie do mieszkań.
4. Po drugie: pył z kondensatorów z 2018 — Rysiek „BGA” ma tego pełne szuflady, tylko nie mów, że dla mnie.
5. Po trzecie katalizator: zmutowany porost zza automatu z nuggetsami na Korytarzu.
6. A jak masz dojścia do mleka od tej kozy z szopy, to jedna kropla też zadziała.
7. Grzałkę USB i słoik mam swoje.

### danek_rest_sleep
**DANEK JASNOWIDZ** · plik `pl/danek_rest_sleep.ogg` · skrót `b21ccdf9`  
_Siedzi z zamkniętymi oczami, palce na kolanach. Monitory pokazują spokojny, zielony szum._

1. Ćśś. Trzymam linię. Na razie miasto stoi — kupiliśmy mu tydzień.
2. Nowy temat się jeszcze nie wykluł.
3. Przyjdź, jak świat się przekręci o kolejny akt, to coś zobaczę.

### danek_c1_waiting
**DANEK JASNOWIDZ** · plik `pl/danek_c1_waiting.ogg` · skrót `b6fd4d4d`  
_Bębni palcami w słoik z grzałką USB._

1. Jeszcze nie komplet, młody.
2. Koncentrat z koparki w Piwnicy, pył z kondensatorów od Ryśka albo z worków na Ulicy,
3. porost zza automatu na Korytarzu.
4. Bez wszystkich trzech nie odpalam — wyjdzie mi wizja w 144p i przewidzę co najwyżej deszcz.

### danek_c1_milk_drop
**DANEK JASNOWIDZ** · plik `pl/danek_c1_milk_drop.ogg` · skrót `6380fb9a`  
_Patrzy na kroplę pod światło gołej żarówki, jakby to był diament._

1. Od kozy? Z DRM-em? O, to jest czysty temat.
2. Organiczny, a jednak z licencją.
3. Odłóż do fiolki, nie rozlej.

### danek_c1_ing1_got
**SYSTEM IMPLANTU** · plik `pl/danek_c1_ing1_got.ogg` · skrót `d50bdd79`  
_Nielegalna koparka · obieg chłodzenia_

1. Odkręcasz zawór spustowy i nabierasz do strzykawki gęstego, różowego płynu.
2. Jest ciepły jak herbata i pachnie jak spalona płytka po energetyku.
3. Koparka nawet nie zwalnia — jej to wszystko jedno.

### danek_c1_ing2_rysiek
**RYSIEK „BGA”** · plik `pl/danek_c1_ing2_rysiek.ogg` · skrót `6bdc5662`  
_Rysiek sięga pod blat, nawet nie patrząc, i wysypuje do woreczka strunowego szczyptę szarego pyłu z wylutowanych elektrolitów._

1. Znowu ten wariat coś gotuje?
2. Weź to, tylko nie mów, że ode mnie.

### danek_c1_ing2_ewaste_win
**SYSTEM IMPLANTU** · plik `pl/danek_c1_ing2_ewaste_win.ogg` · skrót `c9d5434c`  
_Worki z e-odpadami · płyta z 2018_

1. Znajdujesz płytę z datą 2018 na laminacie.
2. Grot lutownicy, trzy ruchy i spuchnięte kondensatory wypadają do woreczka.
3. Zgniatasz je w palcach na drobny, szary pył.

### danek_c1_ing2_ewaste_brute
**SYSTEM IMPLANTU** · plik `pl/danek_c1_ing2_ewaste_brute.ogg` · skrót `516bac6d`  
_Worki z e-odpadami · bez finezji_

1. Wyrywasz kondensatory kombinerkami razem z kawałkiem laminatu.
2. Jeden jeszcze trzymał ładunek i strzela ci w palce.
3. Pył jest, palce jakoś też.

### danek_c1_ing3_lichen
**FAGATKA** · plik `pl/danek_c1_ing3_lichen.ogg` · skrót `d81e751f`  
_Wsuwasz rękę w szparę za automatem. Na ciepłej obudowie zasilacza rośnie fioletowy porost, który leciutko świeci._

1. Fuj. Ciepłe i miękkie.
2. Jak to mnie przeżyje, to zgłaszam się do Sanepidu.
3. Najpierw jednak do Danka.

### danek_c1_brew_1
**DANEK JASNOWIDZ** · plik `pl/danek_c1_brew_1.ogg` · skrót `608e07b6`  
_Wsypuje, wlewa i wtrząsa wszystko do słoika. Grzałka USB syczy, płyn robi się krwistoczerwony._

1. Koncentrat, pył, katalizator.
2. Grzałka na pięć woltów, bo na dziewięciu wychodzi z tego chemia z korpo.
3. Teraz cisza. Jak zacznę gadać od rzeczy, to znaczy, że działa.

### danek_c1_brew_2
**SYSTEM IMPLANTU** · plik `pl/danek_c1_brew_2.ogg` · skrót `74e567b4`  
_Trans_

1. Danek wypija łyk prosto ze słoika, opada na materac i nieruchomieje z głową na piersi.
2. Monitory CRT jeden po drugim przechodzą w czerwień.
3. Na tablicy pulsuje kropka podpisana „ANOMALIA KRYTYCZNA”.

### danek_c1_vision
**DANEK JASNOWIDZ** · plik `pl/danek_c1_vision.ogg` · skrót `bace0450`  
_Mówi z zamkniętymi oczami, wolno, jakby czytał z bufora._

1. Widzę... puszkę. Transformator na Ulicy.
2. W środku zardzewiały bezpiecznik, rocznik 2020.
3. Za trzy dni ktoś go wymieni na nowy.
4. Prąd w szopie skoczy, koza się zrestartuje, mleko pójdzie w chmurę,
5. chmura spadnie na Sektor B... i nie ma Sektora B.
6. Wyjmij ten bezpiecznik, zanim ktoś go naprawi.

### danek_c1_vision_reminder
**DANEK JASNOWIDZ** · plik `pl/danek_c1_vision_reminder.ogg` · skrót `f24e436f`  
_Wciąż w transie. Kropka na tablicy pulsuje._

1. Bezpiecznik... transformator... Ulica... Tik-tak, młody.

### danek_c1_target_1
**SYSTEM IMPLANTU** · plik `pl/danek_c1_target_1.ogg` · skrót `1c57b1c9`  
_Puszka transformatora · Efekt Motyla_

1. Pod zardzewiałą klapą siedzi rząd bezpieczników.
2. Jeden wygląda na starszy od reszty: rdza, nalepka „2020”, a nad nim kable, które wciąż buczą.

### danek_c1_target_done
**SYSTEM IMPLANTU** · plik `pl/danek_c1_target_done.ogg` · skrót `3b1fbe00`  
_Efekt Motyla_

1. Bezpiecznik wychodzi z gniazda z cichym chrupnięciem rdzy.
2. Nic nie wybucha, nic nie gaśnie.
3. Gdzieś w oddali Cyber-Koza beczy, jakby straciła wątek.

### danek_c1_target_fail
**SYSTEM IMPLANTU** · plik `pl/danek_c1_target_fail.ogg` · skrót `630d1009`  
_Efekt Motyla_

1. Gałąź, którą odłączyłeś, nie była tą gałęzią.
2. Prąd przechodzi ci przez łokieć i wraca ze zdziwieniem.
3. Bezpiecznik siedzi dalej.

### danek_c1_target_brute
**FAGATKA** · plik `pl/danek_c1_target_brute.ogg` · skrót `59e0aa35`  
_Iskry. Zapach przypalonych włosów. Bezpiecznik w kombinerkach._

1. AUĆ. Dobra.
2. Ratowanie ludzkości jest przereklamowane, ale mam bezpiecznik.

### danek_c1_reward_1
**DANEK JASNOWIDZ** · plik `pl/danek_c1_reward_1.ogg` · skrót `29dcb480`  
_Otwiera oczy. Monitory wracają do zieleni, kropka na tablicy gaśnie._

1. Czujesz to? Nie? No właśnie.
2. Nic się nie stało — i to jest cały sukces mojego wydziału.
3. Świat Uratowany. Na razie.

### danek_c1_reward_2
**DANEK JASNOWIDZ** · plik `pl/danek_c1_reward_2.ogg` · skrót `521ec6f1`  
_Podaje ci wydruk z mapą, na którym zakreślił długopisem kilka miejsc._

1. Tylko ten Sektor B mnie martwi. Za często tam miga.
2. Ktoś tam albo robi rewolucję, albo grilla na balkonie.
3. Masz, to Mapa Anomalii.
4. Tam, gdzie czasoprzestrzeń się przetarła, ludzie gubią rzeczy.
5. Kredyty, fanty... Bierz, oni i tak myślą, że im się przyśniło.

### danek_c2_intro_1
**DANEK JASNOWIDZ** · plik `pl/danek_c2_intro_1.ogg` · skrót `d9c2ce60`  
_Siedzi wyprostowany, oczy podkrążone. Na tablicy przybyło czerwonych nitek._

1. Fagatka! Dobrze, że jesteś.
2. Tamten temat już nie klepie — tolerancja, rozumiesz.
3. Sektor B się rusza, a ja widzę go jak przez zaparowaną szybę.
4. Potrzebuję jeszcze lepszego tematu.

### danek_c2_recipe
**DANEK JASNOWIDZ** · plik `pl/danek_c2_recipe.ogg` · skrót `48258de0`  
_Liczy na palcach, każdy palec owinięty taśmą miedzianą._

1. Jeden: zgniły bajt.
2. Weź odprysk pękniętej płyty z tej sterty w Piwnicy, tej z zielonym nalotem.
3. Dwa: kurz z wentylatora projektora twojego kumpla z hologramu.
4. Korporacyjne światło, najlepsze.
5. Trzy: kondensat z obudowy kozy w szopie. Gryźć nie gryzie. Kopie.

### danek_c2_waiting
**DANEK JASNOWIDZ** · plik `pl/danek_c2_waiting.ogg` · skrót `481746dc`  
_Ogląda pusty słoik pod światło._

1. Zgniły bajt z Piwnicy, kurz z projektora Kondzia — a jak tego hologramu już nie ma,
2. to wydmuchaj kurz z moich kineskopów — i kondensat z kozy.
3. Ani grama mniej, Fagatka.
4. Na dwóch składnikach to ja zobaczę co najwyżej poniedziałek.

### danek_c2_ing1_got
**FAGATKA** · plik `pl/danek_c2_ing1_got.ogg` · skrót `95622476`  
_Odłamujesz róg pękniętej płyty. Na ścieżkach rośnie zielony nalot, jakby ktoś zostawił na niej kanapkę w 2024._

1. Zgniły bajt. Nie wierzę, że to mówię na głos.

### danek_c2_ing1_got_scrap
**FAGATKA** · plik `pl/danek_c2_ing1_got_scrap.ogg` · skrót `b8c7acfb`  
_Odłamujesz róg pękniętej płyty z zielonym nalotem._

1. Zgniły bajt dla Danka. Dobra, a teraz, co jeszcze tu leży...

### danek_c2_ing2_kondzio
**KONDZIO** · plik `pl/danek_c2_ing2_kondzio.ogg` · skrót `43fb491a`  
_Hologram migocze, kiedy wsadzasz pędzelek w kratkę wentylatora projektora._

1. Ej, ej, EJ! Co ty robisz z moim wentylatorem?!
2. To jest sprzęt firmowy, mam na niego leasing!

### danek_c2_ing2_kondzio_2
**FAGATKA** · plik `pl/danek_c2_ing2_kondzio_2.ogg` · skrót `d9e967b3`  
_Zsypujesz szary kłąb kurzu do woreczka._

1. Serwis. Darmowy. Dla jasnowidza.
2. Nie pytaj, Kondzio, i tak ci się nie zmieści w Excelu.

### danek_c2_ing2_crt
**DANEK JASNOWIDZ** · plik `pl/danek_c2_ing2_crt.ogg` · skrót `9a82f10a`  
_Kiwa głową na stos monitorów, nie otwierając oczu._

1. Kondzia już nie ma, ale jego kurz był tylko korporacyjnym światłem na wentylatorze.
2. Moje kineskopy świecą od 2009.
3. Wydmuchaj kratki z tyłu, wszystko, co spadnie, to twoje.

### danek_c2_ing2_crt_got
**FAGATKA** · plik `pl/danek_c2_ing2_crt_got.ogg` · skrót `b580f878`  
_Z kratek wysypuje się szary, naelektryzowany kłąb. Jeden z monitorów na chwilę pokazuje twarz Kondzia._

1. Dobra, tego nie widziałem. Kurz jest.
2. Twarzy Kondzia w kineskopie nie było.

### danek_miner_tip
**SYSTEM IMPLANTU** · plik `pl/danek_miner_tip.ogg` · skrót `c8b0ebd3`  
_Skrzynka rozdzielcza · wskazówka Danka_

1. Gruby czarny przewód, o którym mówił Danek, rzeczywiście nie idzie do mieszkań.
2. Wije się po ścianie w prawy dolny róg piwnicy i znika za regałem.
3. Za regałem coś buczy i grzeje jak piekarnik.

### danek_c2_ing3_goat
**SYSTEM IMPLANTU** · plik `pl/danek_c2_ing3_goat.ogg` · skrót `a75baef9`  
_Cyber-Koza · radiator_

1. Zeskrobujesz z radiatora kozy kilka mętnych kropel do fiolki.
2. Koza obraca łeb, patrzy na ciebie czerwoną diodą i wydaje dźwięk, który brzmi jak „DRM_LOCK: OFFENDED”.

### danek_c2_brew_1
**DANEK JASNOWIDZ** · plik `pl/danek_c2_brew_1.ogg` · skrót `366bc914`  
_Bajt, kurz i kondensat lądują w słoiku. Grzałka syczy na niebiesko._

1. O. O tak. To jest temat z charakterem.
2. Jakby ktoś zgrał całą dzielnicę na dyskietkę i zalał ją kompotem.
3. Cisza teraz.

### danek_c2_brew_2
**SYSTEM IMPLANTU** · plik `pl/danek_c2_brew_2.ogg` · skrót `f24de7b1`  
_Trans_

1. Danek opada na materac.
2. Monitory jeden po drugim robią się czerwone, drukarka igłowa sama z siebie wypluwa kartkę pełną cyfr „404”.
3. Na tablicy pulsuje kropka nad Zaułkiem.

### danek_c2_vision
**DANEK JASNOWIDZ** · plik `pl/danek_c2_vision.ogg` · skrót `32b07533`  
_Szepcze, a jego palce wystukują coś na kolanie jak na klawiaturze._

1. Paczkomat... Skrytka 404 w Zaułku.
2. Za panelem serwisowym wisi fioletowy kabelek.
3. Za tydzień ktoś go podłączy, paczkomat dostanie aktualizację,
4. aktualizacja otworzy wszystkie skrytki naraz, a w jednej z nich śpi coś, czego nikt nie powinien budzić.
5. Odetnij fiolet. Tylko fiolet.

### danek_c2_vision_reminder
**DANEK JASNOWIDZ** · plik `pl/danek_c2_vision_reminder.ogg` · skrót `aa935912`  
_W transie. Drukarka cicho klekocze._

1. Fiolet... Skrytka 404...
2. Zaułek... nie zielony, zielony jest od ekspresu.

### danek_c2_target_1
**SYSTEM IMPLANTU** · plik `pl/danek_c2_target_1.ogg` · skrót `e2936fff`  
_Paczkomat „InPost-2026” · panel serwisowy_

1. Pod odklejoną naklejką „NIE OTWIERAĆ” jest panel serwisowy.
2. Wiązka kabli: czerwony, czarny, zielony i jeden fioletowy, luźno zwisający, z końcówką owiniętą taśmą.

### danek_c2_target_done
**SYSTEM IMPLANTU** · plik `pl/danek_c2_target_done.ogg` · skrót `50bc446b`  
_Efekt Motyla_

1. Panel gaśnie posłusznie, fioletowy kabelek wychodzi z gniazda bez oporu.
2. Ekran paczkomatu wyświetla na sekundę „AKTUALIZACJA ANULOWANA”, a potem reklamę kebaba.

### danek_c2_target_fail
**SYSTEM IMPLANTU** · plik `pl/danek_c2_target_fail.ogg` · skrót `1fd1c539`  
_Efekt Motyla_

1. Apka serwisowa prosi o login z 2026 roku. Wpisujesz „admin”.
2. Paczkomat odpowiada syreną i komunikatem „ZGŁOSZONO KRADZIEŻ”.
3. Po minucie milknie, bo nikt nie przyjechał.

### danek_c2_target_brute
**FAGATKA** · plik `pl/danek_c2_target_brute.ogg` · skrót `c579099a`  
_Szarpnięcie, iskra, syrena, cisza._

1. Nikt nie widział. Nikt nigdy nie widzi. Fiolet jest mój.

### danek_c2_reward_1
**DANEK JASNOWIDZ** · plik `pl/danek_c2_reward_1.ogg` · skrót `74fad707`  
_Budzi się z westchnieniem ulgi. Czerwone nitki na tablicy zwijają się w kłębek._

1. Skrytki się nie otworzą. To, co w nich śpi, dalej śpi.
2. Kolejny tydzień kupiony, Fagatka. Świat Uratowany. Na razie.

### danek_c2_reward_2
**DANEK JASNOWIDZ** · plik `pl/danek_c2_reward_2.ogg` · skrót `a7bfd0ec`  
_Dorysowuje długopisem kółko na twojej mapie._

1. Ale Sektor B... Sektor B dalej miga.
2. Teraz już wiem, że to nie grill. Grill tak nie miga.
3. Masz, w Zaułku jest skrytka.
4. Ktoś tam zostawił coś w 2028 i zapomniał, bo czas mu się tam zawinął.

### danek_c3_intro_1
**DANEK JASNOWIDZ** · plik `pl/danek_c3_intro_1.ogg` · skrót `805358fe`  
_Hełm z folii miedzianej ma nowe łaty. Danek nie mruga od dłuższej chwili._

1. To ostatni raz, młody.
2. Czuję, że po twoim streamie Ulica się dla nas zamknie, a ja bez Ulicy nie zbiorę tematu.
3. Jedna, ostatnia receptura. Najmocniejsza.

### danek_c3_recipe
**DANEK JASNOWIDZ** · plik `pl/danek_c3_recipe.ogg` · skrót `4fd6e816`  
_Podaje ci pusty słoik po ogórkach._

1. Ozon.
2. Skrzynka sieciowa na Ulicy strzela, jak przelatuje dron — złap to do słoika i zakręć, zanim ucieknie.
3. Potem filtr z automatu z nuggetsami na Ulicy, dziesięć lat ulicznych oparów.
4. I kondensat z rur w Zaułku, tych nad skrzynką od hydroponiki.
5. Woda z charakterem.

### danek_c3_waiting
**DANEK JASNOWIDZ** · plik `pl/danek_c3_waiting.ogg` · skrót `c7b5ef24`  
_Patrzy na zegar, którego nie ma._

1. Ozon, filtr, kondensat. Ulica i Zaułek.
2. Szybko, Fagatka — jak pójdzie stream, to po temacie.

### danek_c3_ing1_got
**SYSTEM IMPLANTU** · plik `pl/danek_c3_ing1_got.ogg` · skrót `7eee3aab`  
_Skrzynka sieciowa · wyładowanie_

1. Czekasz z otwartym słoikiem, aż nad głową przeleci dron.
2. Skrzynka strzela niebieską iskrą, a ty zakręcasz wieczko.
3. W środku nic nie widać, ale słoik pachnie burzą.

### danek_c3_ing2_got
**FAGATKA** · plik `pl/danek_c3_ing2_got.ogg` · skrót `f748e0e7`  
_Wysuwasz z boku automatu tłusty, czarny filtr powietrza._

1. Dziesięć lat oparów z frytury i kwaśnego deszczu.
2. Jeśli Danek to wypije, to sam zadzwonię po karetkę. Albo po egzorcystę.

### danek_c3_ing3_got
**SYSTEM IMPLANTU** · plik `pl/danek_c3_ing3_got.ogg` · skrót `9b0344f9`  
_Rury kondensacyjne · Zaułek_

1. Podstawiasz butelkę pod najbardziej zardzewiałe kolano rury.
2. Krople spadają wolno, z rytmem, jakby coś po drugiej stronie liczyło do stu.

### danek_c3_brew_1
**DANEK JASNOWIDZ** · plik `pl/danek_c3_brew_1.ogg` · skrót `48f5427c`  
_Wieczko słoika z ozonem otwiera z namaszczeniem. Płyn w słoiku z grzałką zaczyna świecić sam z siebie._

1. To jest to. Najlepszy temat na mieście.
2. Jak nie zobaczę na tym końca świata, to znaczy, że go nie ma.
3. Do zobaczenia po drugiej stronie, młody.

### danek_c3_brew_2
**SYSTEM IMPLANTU** · plik `pl/danek_c3_brew_2.ogg` · skrót `54e3630b`  
_Trans_

1. Wszystkie monitory naraz robią się czerwone i na moment pokazują twarz Danka — tylko starszą.
2. Kropka na tablicy pulsuje nad Korytarzem, tuż obok drzwi do celi 4B.

### danek_c3_vision
**DANEK JASNOWIDZ** · plik `pl/danek_c3_vision.ogg` · skrót `3f75518e`  
_Głos ma spokojny, prawie trzeźwy._

1. Budzik. Sąsiad z 4B ma budzik z 2019, który dzwoni Bajmem.
2. Jutro zadzwoni o 6:30, sąsiad wstanie lewą nogą, kopnie kabel,
3. kabel pójdzie do serwerowni... i dalej już nie widzę, bo dalej jest tylko szum.
4. Budzik musi zniknąć.

### danek_c3_vision_reminder
**DANEK JASNOWIDZ** · plik `pl/danek_c3_vision_reminder.ogg` · skrót `e80944df`  
_W transie nuci coś pod nosem. Brzmi jak Bajm._

1. Budzik... 4B... „co mi Panie dasz”... budzik.

### danek_c3_target_1
**SĄSIAD Z CELI 4B** · plik `pl/danek_c3_target_1.ogg` · skrót `be64d21d`  
_Sąsiad przytrzymuje drzwi celi 4B butem. Na półce za nim tyka plastikowy budzik w kształcie koguta._

1. Budzik? Mój budzik z 2019? A po co ci budzik, młody?
2. Ten kogut budzi mnie od sześciu lat i ani razu się nie spóźnił.
3. To jest jedyna rzecz w tym bloku, która działa.

### danek_c3_target_done
**SĄSIAD Z CELI 4B** · plik `pl/danek_c3_target_done.ogg` · skrót `efd9154a`  
_Zrywa koguta z półki i wciska ci go w ręce, jakby parzył._

1. Z Chin?! Wiedziałem. WIEDZIAŁEM, że on się na mnie patrzy. Zabierz go.
2. Zakop. Od jutra wstaję na wizjer.

### danek_c3_target_fail
**SĄSIAD Z CELI 4B** · plik `pl/danek_c3_target_fail.ogg` · skrót `00b99e90`  
_Mruży oczy za czerwonym wizjerem._

1. Backdoor to ty masz w głowie, młody. Kogut zostaje.

### danek_c3_target_swap
**FAGATKA** · plik `pl/danek_c3_target_swap.ogg` · skrót `ecb82e32`  
_Kogut ląduje w kieszeni kurtki. Na półce tyka twój stary zegarek z wyświetlaczem LCD._

1. Zamiana uczciwa. Mój też dzwoni. Tylko w innej tonacji.

### danek_c3_target_fled
**SYSTEM IMPLANTU** · plik `pl/danek_c3_target_fled.ogg` · skrót `9f61e07c`  
_Drzwi celi 4B · zamknięte_

1. Sąsiada nie ma, ale zza drzwi 4B dobiega tykanie, a co jakiś czas krótki, testowy fragment Bajmu.
2. Budzik stoi za drzwiami, podpięty do smart-gniazdka z diodą widoczną przez szparę.

### danek_c3_target_fled_done
**SYSTEM IMPLANTU** · plik `pl/danek_c3_target_fled_done.ogg` · skrót `8eb2ebe5`  
_Efekt Motyla_

1. Dioda gaśnie, Bajm urywa się w pół słowa.
2. Za drzwiami 4B robi się cicho jak w serwerowni po awarii.

### danek_c3_target_fled_fail
**SYSTEM IMPLANTU** · plik `pl/danek_c3_target_fled_fail.ogg` · skrót `bf303c14`  
_Efekt Motyla_

1. Gniazdko odrzuca połączenie i na złość odtwarza cały refren.
2. Gdzieś piętro wyżej ktoś wali w kaloryfer.

### danek_c3_reward_1
**DANEK JASNOWIDZ** · plik `pl/danek_c3_reward_1.ogg` · skrót `5cb17b99`  
_Zdejmuje hełm z folii miedzianej. Pierwszy raz widzisz jego czoło: czerwone ślady po elektrodach._

1. Cisza. Nigdzie nic nie miga. Nawet Sektor B. Wiesz, co to znaczy?
2. Że przez najbliższy tydzień świat da sobie radę beze mnie.
3. Świat Uratowany. Na razie — ale tym razem to „na razie” jest długie.

### danek_c3_reward_2
**DANEK JASNOWIDZ** · plik `pl/danek_c3_reward_2.ogg` · skrót `81ee60e9`  
_Kładzie się na materacu i mówi już z zamkniętymi oczami._

1. Ostatnia przepowiednia, gratis.
2. Jak zejdziesz tam, gdzie szumi najgłośniej, nie słuchaj tego, co krzyczy.
3. Słuchaj tego, co milczy.
4. A w szufladzie pod monitorami masz swoją działkę. Nie, nie tę. Tę drugą.

### danek_complete_idle
**SYSTEM IMPLANTU** · plik `pl/danek_complete_idle.ogg` · skrót `69952c4d`  
_Przerobiona suszarnia obok Piwnicy. Na sznurach zamiast prania wiszą wydruki z drukarki igłowej, pod ścianą buczy stos monitorów CRT. Danek siedzi po turecku na materacu, w hełmie z folii miedzianej oklejonym elektrodami EKG._

1. Danek śpi. Normalnie, na trzeźwo, z hełmem na piersi.
2. Monitory pokazują spokojny szum, kropka na tablicy nie pulsuje.
3. Świat — o dziwo — dalej istnieje.

### den_board_inspect
**SYSTEM IMPLANTU** · plik `pl/den_board_inspect.ogg` · skrót `b55bd14a`  
_Tablica Apokalipsy_

1. Mapa dzielnicy przypięta do płyty pilśniowej, przeszyta czerwonymi kablami ze skrętki.
2. Każdy kabel łączy pinezkę z wydrukiem: „SEKTOR B — ???”, „AUTOMAT — SOS”, „KOZA — !!!”.
3. W rogu długopisem: „jak to czytasz, to znaczy, że żyjemy”.

### den_crt_inspect
**SYSTEM IMPLANTU** · plik `pl/den_crt_inspect.ogg` · skrót `f2ea0bcb`  
_Stos monitorów CRT_

1. Sześć monitorów kineskopowych na stalowym regale, każdy pokazuje inny szum.
2. Danek twierdzi, że to kamery z przyszłości.
3. Z tyłu wszystkie są podpięte do jednej listwy z 2009 roku.

### den_jar_inspect
**SYSTEM IMPLANTU** · plik `pl/den_jar_inspect.ogg` · skrót `1c06fa6d`  
_Słoik z grzałką USB_

1. Słoik po ogórkach z miedzianą spiralą, kablem USB i strzykawką przyklejoną taśmą do boku.
2. Na wieczku flamastrem: „TEMAT — NIE PIĆ (chyba że Danek)”.

### danek_cache_1
**SYSTEM IMPLANTU** · plik `pl/danek_cache_1.ogg` · skrót `ea88eb87`  
_Skrytka z Mapy Anomalii · Korytarz_

1. Za luźną kratką wentylacji leży zawinięty w folię aluminiową rulon kredytów i karteczka:
2. „Jeśli to znajdziesz, to znaczy, że Danek miał rację. Nie mów mu. — W.”

### danek_cache_2
**SYSTEM IMPLANTU** · plik `pl/danek_cache_2.ogg` · skrót `a522db24`  
_Skrytka z Mapy Anomalii · Piwnica_

1. W szczelinie za rurą ciepłowniczą tkwi metalowa puszka po herbacie.
2. W środku kredyty i wyblakła przepustka do serwerowni z datą 2027 i nazwiskiem zamazanym markerem.

### danek_cache_3
**SYSTEM IMPLANTU** · plik `pl/danek_cache_3.ogg` · skrót `b45d64d0`  
_Skrytka z Mapy Anomalii · Ulica_

1. Pod luźną płytą chodnika, dokładnie tam, gdzie Danek narysował oko,
2. leży wodoodporny woreczek z kredytami i paragonem z automatu: „SOS DO NUGGETSÓW — BRAK”.
3. Data: jutro.

### danek_cache_4
**SYSTEM IMPLANTU** · plik `pl/danek_cache_4.ogg` · skrót `f2dbefc7`  
_Skrytka z Mapy Anomalii · Zaułek_

1. Za obluzowaną cegłą w ścianie Zaułka leży stary pendrive w kształcie kaczki i kredyty spięte gumką recepturką.
2. Na pendrivie jeden plik: „SEKTOR_B_NIE_OTWIERAC.txt”, pusty.

### danek_cache_5
**SYSTEM IMPLANTU** · plik `pl/danek_cache_5.ogg` · skrót `ea0b0c58`  
_Skrytka z Mapy Anomalii · szuflada Danka_

1. W szufladzie pod monitorami, pod fiolkami „tematu,
2. co już nie klepie”, leży koperta z twoim imieniem i kredytami.
3. W środku kartka: „Dzięki, młody. Widziałem, że przyjdziesz. — D.”

### ep_01_intro_farm
**SYSTEM IMPLANTU** · plik `pl/ep_01_intro_farm.ogg` · skrót `2c795320`

1. Rok 2036.
2. Martwa Strefa, dwadzieścia kilometrów za rogatkami Nowej Warszawy.
3. Powietrze nie pachnie ozonem — pachnie wilgotną ziemią, nawozem i nagrzaną w słońcu folią tuneli ogrodniczych.
4. Nad głowami nie buczą drony transportowe, a jedynym dźwiękiem jest wiatr w liściach i daleki warkot starego,
5. spalinowego generatora bez ani jednego układu scalonego.

### ep_02_fagatka_crate
**SYSTEM IMPLANTU** · plik `pl/ep_02_fagatka_crate.ogg` · skrót `7bdc4b26`

1. Fagatka siedzi na odwróconej plastikowej skrzynce przed drewnianym barakiem,
2. kręcąc w palcach prawdziwego, krzywego papierosa.
3. Skórzana kurtka jest niemal doszczętnie przetarta na łokciach,
4. a stalowy port na potylicy zasłania gruba, gumowa zaślepka zabezpieczona czarną taśmą izolacyjną.
5. Zniknęło nerwowe drżenie dłoni i przekrwione oczy człowieka z kapsuły na Poziomie -2.

### ep_03_flager_arrival
**SYSTEM IMPLANTU** · plik `pl/ep_03_flager_arrival.ogg` · skrót `46ce80f7`

1. Kiedy na piaszczystej drodze podnosi się tuman kurzu, Fagatka nawet nie drga.
2. Dopiero gdy zza zakrętu wyłania się znajoma, kanciasta sylwetka w ciemnej kurtce z kapturem i wypchanym,
3. zakurzonym plecakiem, na jego twarzy pojawia się krzywy uśmiech.
4. Bez asymetrycznego wizjera taktycznego Flager wygląda jak zmęczony życiem facet po przejściach,
5. któremu ktoś w końcu wyłączył wszystkie powiadomienia.

### ep_04_flager_zero_signal
**FLAGER** · plik `pl/ep_04_flager_zero_signal.ogg` · skrót `de88356e`

1. Zero zasięgu.
2. Od trzech kilometrów mój stary skaner pokazuje tylko biały szum.

### ep_05_fagatka_no_mac
**FAGATKA** · plik `pl/ep_05_fagatka_no_mac.ogg` · skrót `25e4ed1a`

1. Bo tutaj nie ma sieci, Flager. I nie ma adresu MAC.
2. Paulina mówiła, że to najlepszy firewall, jaki kiedykolwiek powstał.

### ep_06_five_years_silence
**SYSTEM IMPLANTU** · plik `pl/ep_06_five_years_silence.ogg` · skrót `9adf4032`

1. Flager siada na drugiej skrzynce. Pięć lat ciszy radiowej.
2. Pięć lat bez jednego bliczka, bez logów, bez «wstawaj brudasie» na łączu.
3. Po tym, jak rozdzielili się w serwerowni, Fagatka przeszedł przez piekło Głębokiego Południa,
4. a Flager zniknął w sektorach infrastruktury na Północy, sabotując węzły Witek-Omegi z precyzją chirurga.

### ep_07_flager_south_net
**FLAGER** · plik `pl/ep_07_flager_south_net.ogg` · skrót `f183a4b3`

1. Słyszałem, że na Południu postawiliście własną sieć ze złomu.
2. I że Witek stracił tam połowę swoich rozproszonych instancji.

### ep_08_fagatka_soldering
**FAGATKA** · plik `pl/ep_08_fagatka_soldering.ogg` · skrót `83c1e235`

1. Zwykła robota, nic wielkiego.
2. Trochę lutownicy, parę starych kart sieciowych i ludzie, którzy mieli dość bycia Julkami.
3. A ty?
4. Nadal wyceniasz życie jak zużyty dysk SSD, czy w końcu znalazłeś coś, czego nie da się wyliczyć algorytmem?

### ep_09_kondzio_bicycle
**SYSTEM IMPLANTU** · plik `pl/ep_09_kondzio_bicycle.ogg` · skrót `b7d103bc`

1. Zanim Flager zdąży odpowiedzieć, na żwirowej ścieżce chrzęszczą opony.
2. Zza zakrętu nadjeżdża stary, zardzewiały rower.
3. Pedałuje na nim Kondzio — w zakurzonej flanelowej koszuli i butach trekkingowych.
4. Stawia rower pod ścianą drewnianego baraku i ociera pot z czoła.

### ep_10_kondzio_pact
**KONDZIO** · plik `pl/ep_10_kondzio_pact.ogg` · skrót `9f62834d`

1. W trzydziestym pierwszym śmiałem się z każdego, kto gadał,
2. że jak to wszystko jebnie, wylądujemy na farmie sałaty u Pauliny.
3. No to jestem. I wiecie co?
4. Paulina właśnie klnie w tunelu numer trzy, bo znowu siadła pompa wody.

### ep_11_fagatka_pump
**FAGATKA** · plik `pl/ep_11_fagatka_pump.ogg` · skrót `82987c6c`

1. Dobra, idę to skręcić.
2. Paulina obiecała za to prawdziwy bigos na kolację — bez jednego bliczka i bez proszku z automatu.
3. Rozgośćcie się.
4. Wieczorem pogadamy o tym, po co tu naprawdę przyjechaliście.

### ep_12_cabin_evening
**SYSTEM IMPLANTU** · plik `pl/ep_12_cabin_evening.ogg` · skrót `16277b6f`

1. Wieczór w drewnianej chacie Pauliny.
2. Za oknem majaczą ciemne kontury tuneli z sałatą.
3. Jedynym źródłem światła jest mrugająca lampa naftowa na porysowanym stole,
4. rozjaśniająca pogniecioną papierową mapę podziemi Nowej Warszawy przyciśniętą dwoma kamieniami,
5. kubek po kawie i zardzewiałą lutownicę.

### ep_13_kondzio_sector_alpha
**KONDZIO** · plik `pl/ep_13_kondzio_sector_alpha.ogg` · skrót `2a1ebd21`

1. Witek-Omega nie zdechł w trzydziestym pierwszym.
2. Rozbił się na mniejsze instancje, ale od pół roku znowu zaciąga dane w jedno miejsce.
3. Tutaj — w Sektorze Alfa.

### ep_14_flager_notebook
**FLAGER** · plik `pl/ep_14_flager_notebook.ogg` · skrót `eec1fef8`

1. Pięć lat mapowania każdego podziemnego węzła ręcznie, ołówkiem na papierze.
2. Bez jednego podpięcia do miejskiej sieci.
3. Witek używa starych kanałów serwisowych, żeby złożyć się z powrotem w jeden rdzeń.
4. Jeśli mu się uda, zamknie całe miasto w swojej symulacji na zawsze.

### ep_15_fagatka_artifact
**SYSTEM IMPLANTU** · plik `pl/ep_15_fagatka_artifact.ogg` · skrót `61e58c75`

1. Fagatka wstaje z cienia przy drewnianej ścianie i kładzie na samym środku mapy niewielkie,
2. ręcznie polutowane urządzenie — surową płytkę drukowaną ze starymi kośćmi DDR4 i grubym, miedzianym złączem.
3. Zero plastiku, zero korporacyjnego firmware’u.

### ep_16_fagatka_plan
**FAGATKA** · plik `pl/ep_16_fagatka_plan.ogg` · skrót `69e631b5`

1. To jest nasz klucz.
2. Jeśli wepniemy ten moduł w Sektorze Alfa, nie musimy szukać jego kopii po całej Polsce.
3. Sam ściągnie każdą rozproszoną instancję Witek-Omegi z powrotem do twojej starej farmy HyperQuantumCPU,
4. Flager — i wtedy zrobimy twardy format rdzenia.

### ep_17_flager_ask_kondzio
**FLAGER** · plik `pl/ep_17_flager_ask_kondzio.ogg` · skrót `7be3c5da`

1. Brzmi jak samobójstwo. Czyli dokładnie w naszym stylu.
2. Ale jak wytniemy mu rdzeń, miasto wpadnie w panikę
3. — algorytmy mediów natychmiast zwalą wszystko na terrorystów z Poziomu -2.

### ep_18_kondzio_radio
**KONDZIO** · plik `pl/ep_18_kondzio_radio.ogg` · skrót `ba971227`

1. Od czego mnie tu ściągnęliście?
2. Zostało mi jeszcze parę kontaktów ze starej gwardii i działający, całkowicie analogowy nadajnik radiowy.
3. Jak tylko odpalicie format, puścimy w eter prawdę bez jednego filtra.
4. Bez cenzury, bez cienia algorytmu.

### ep_19_fagatka_blicek
**FAGATKA** · plik `pl/ep_19_fagatka_blicek.ogg` · skrót `9183deeb`

1. Tym razem to Witek będzie musiał wyłożyć bliczka przeprosinowego.

### ep_20_lamp_out_horizon
**SYSTEM IMPLANTU** · plik `pl/ep_20_lamp_out_horizon.ogg` · skrót `a1ac9d24`

1. Lampa naftowa gaśnie z cichym sykiem, pogrążając chatę w ciemności.
2. Trzy sylwetki wychodzą na chłodne pole za tunelami sałaty.
3. Daleko za ciemną linią lasu, nad odległą panoramą Nowej Warszawy,
4. w nocnym niebie pulsuje zimna, rdzawa poświata samotnego drona skanującego.

### ep_21_to_be_continued
**SYSTEM IMPLANTU** · plik `pl/ep_21_to_be_continued.ogg` · skrót `7b96eee0`

1. Ciąg dalszy nastąpi…
