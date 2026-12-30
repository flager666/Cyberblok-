# Lista brakujących modeli 3D (GLB)

Stan na 2026-12-12.

## Co już jest

W `public/models/` są 33 pliki GLB. Ładuje je `src/three/bundledGlbLoader.ts` do slotów z `GLB_TARGET_SLOTS` w `src/three/customGlbRegistry.ts`:

- **Postacie:** Fagatka (ubrana i w bieliźnie, `fagatka_rano.glb`: prolog i kapsuła do podniesienia kurtki), Kondzio (hologram), Sąsiad, Melci, Danek, przechodząca dziewczyna (`passer_girl.glb`, Ulica).
- **Rzeczy i obiekty:** cyber-koza, łóżko, kamera, kratka wentylacyjna (`floor_vent.glb`: podłogi i schowki), puszki po piwie (`beer_cans.glb`), drzwi, automat, koparka, ziemniak USB, latarnia, e-odpady, skrzynka sieciowa, szopa.
- **Cyberprzestrzeń (strzelanka):** statek gracza (`shmup_player.glb`), Interceptor (`shmup_interceptor.glb`), Heavy, czyli bombowiec (`shmup_heavy.glb`), Turret, czyli czołg (`shmup_turret.glb`), kwadratowa wieżyczka (`shmup_bunker.glb`), Bateria (`shmup_battery.glb`), Cruiser (`shmup_cruiser.glb`), Strażnik Zapory (`shmup_guardian.glb`) i Łowca z pary (`shmup_hunter.glb`).

Wszystko poniżej jest dziś budowane w kodzie z prostych brył, w plikach:
- `src/three/models.ts` (`buildPropModel`);
- `src/three/environmentDressing.ts`;
- `src/three/shmupModels.ts`;
- `src/three/epilogueScene.ts`.

Po dostarczeniu GLB podmiana idzie tą samą drogą co pozostałe modele:
1. dodać wpis w `bundledGlbLoader.ts`;
2. dodać slot w rejestrze, jeśli go brakuje.

Zostawić wersję z brył jako zapasową, gdy plik GLB się nie wczyta.

**Wspólne zasady:**
- Styl jak w [`danek_jasnowidz.md`](./danek_jasnowidz.md): półrealistyczny, lekko komiksowy cyberpunk z Polski 2031, zużyte i tanie materiały, matowe, bez połysku „AAA”.
- Postacie z humanoidalnym rigiem Tripo, tym samym szkieletem co `fagatka.glb` i `kondzio.glb`, żeby działał transfer klipów (`retargetClipTracks`).
- Pivot na środku podstawy (y = 0), przód modelu w stronę +Z.
- Wysokość podana w metrach. Gra i tak skaluje model do `defaultHeight` slotu.

---

## Priorytet 1 — postacie

| # | Plik | Postać | Wysokość | Gdzie | Klipy |
|---|------|--------|----------|-------|-------|
| 1 | `flager.glb` | **Flager** | ok. 1,80 m | serwerownia (`flager_desk`, siedzi przy biurku); epilog (farma, chata) | `sit_typing`, `sit_idle`, `idle`, `walk`, `explain` (gest tłumaczenia) |
| 2 | `rysiek.glb` | **Rysiek „BGA”** | ok. 1,70 m | zaułek, stoi za kramem (`rysiek_stall`) | `idle`, `screwdriver_twirl`, `solder` (pochylony nad stołem), `look_around` |
| 3 | `kondzio_body.glb` (opcjonalnie) | **Kondzio fizyczny** | ok. 1,78 m | epilog (dzień, chata); w grze jest tylko jako hologram | `idle`, `walk`, `farm_work` |
| 3a | `przechodzien_plaszcz.glb` | **Przechodzień w płaszczu** | ok. 1,78 m | Ulica, chodzi z parasolem | bez klipów: ruch jest z nagrań w grze |
| 3b | `przechodzien_kurierka.glb` | **Przechodząca kurierka** | ok. 1,68 m | Ulica, chodzi z parasolem | bez klipów: ruch jest z nagrań w grze |

Budżet postaci: 20–30 tys. trójkątów, tekstury PBR 2K.

### Prompt: Flager

```
Full-body 3D character, Polish cyberpunk 2031, tall broad-shouldered man around 40, short dark grey-brown hair,
tired sharp eyes, stubble. Long dark charcoal coat over a tactical vest with small pouches, tactical hood that can
sit down on the shoulders, thin cyan visor across the eyes, row of small metal studs on the neck implant, cigarette
behind the ear. Dark cargo trousers, worn combat boots. Semi-realistic stylised, cheap worn materials, matte,
muted colours with cyan accents. T-pose, symmetrical, clean topology for rigging, no base, no background.
```

### Prompt: Rysiek „BGA”

```
Full-body 3D character, Polish cyberpunk 2031, stocky short man around 55, balding with a thin comb-over, round face,
cracked industrial magnifying monocle over the left eye. Flux-stained dark navy work jacket with rolled sleeves,
heavy canvas utility apron with pockets full of screwdrivers and tweezers, tool belt, baggy work trousers, heavy
scuffed work boots. Semi-realistic stylised, cheap worn materials, matte, muted colours with amber accents.
T-pose, symmetrical, clean topology for rigging, no base, no background.
```

### Prompt: Przechodzień w płaszczu

Teraz na Ulicy chodzą przebarwione modele z gry. Te dwa je zastąpią. Parasola nie dodawaj do modelu: gra wkłada go do dłoni sama. Szkielet jak u pozostałych postaci (humanoid, palce osobno), bo przechodnie używają nagrań ruchu Fagatki.

```
Full-body 3D character, Polish cyberpunk 2031, ordinary office worker around 45 on the way home, average build,
long waterproof dark petrol-blue raincoat down to the knees with a raised collar, thin reflective piping on the
seams, plain grey scarf, simple half-mask air filter over the nose and mouth, short wet hair, flat empty hands.
Straight dark trousers, worn leather shoes. Semi-realistic stylised, cheap worn materials, matte, muted colours
with one small cyan accent. T-pose, symmetrical, clean topology for rigging, no umbrella, no bag, no base,
no background.
```

### Prompt: Przechodząca kurierka

```
Full-body 3D character, Polish cyberpunk 2031, wiry woman around 25, city courier, short waterproof hooded jacket in
faded brick red with a wide reflective stripe across the chest, hood down, dark buff around the neck pulled up to the
chin, flat courier pack tight on the back, fingerless gloves, empty hands. Slim dark technical trousers with knee
panels, light high-top shoes. Semi-realistic stylised, cheap worn materials, matte, muted colours with amber accents.
T-pose, symmetrical, clean topology for rigging, no umbrella, no base, no background.
```

---

## Priorytet 2 — akt IV, cyberprzestrzeń

Widok z góry, obiekty są małe na ekranie. Zasady:
- budżet 2–6 tys. trójkątów;
- mocne świecące krawędzie, emisja na akcentach;
- bez rigu, chyba że zaznaczono;
- przód statku w stronę −Z sceny (do góry ekranu), wierzch w stronę +Y (do kamery).

Średnice w tabeli są w pikselach świata gry, który ma 680 × 820 px. Pochodzą z `radius` w `cyberspaceEngine.ts`.

**Gotowe (2026-12-18):** nr 4, 6, 7 i 8.
**Gotowe (2026-12-29), z rysunków przez Tripo:** nowy nr 7, 7a, 10 i 10a. Do zrobienia zostały Scout, Carrier, Łowca z pary i kapsuły.
Te cztery modele mają wierzch w +X, stąd `rollY: -Math.PI / 2` w `shmupModels.ts`. Działo odcina od kadłuba `src/three/shmupGun.ts` (całe osobne kawałki siatki, wymiary w `gun`). Po podmianie pliku trzeba sprawdzić oba ustawienia. Kolor świateł i przyciemnienie pancerza: `src/three/shmupLooks.ts`.
Pliki z Tripo mogą zostać w pozie z eksportu, czyli dziobem w +Y i wierzchem w +Z: `instantiateShmupGlb` w `shmupModels.ts` sam kładzie statek płasko.
Plik po gltfpack (meshopt) też się wczyta.

| # | Plik | Obiekt | Średnica | Kolory (korpus / akcent) | Osobne węzły |
|---|------|--------|----------|--------------------------|--------------|
| 4 | `shmup_player.glb` ✅ | statek gracza | ok. 44 px | biały / błękit, czerwone paski | `engine_flame` (dysze) |
| 5 | `shmup_scout.glb` | Scout, mały szybki myśliwiec | 36 px | szary / pomarańcz | — |
| 6 | `shmup_interceptor.glb` ✅ | Interceptor, smukły i ostry | 38 px | indygo / róż | — |
| 7 | `shmup_turret.glb` ✅ | Turret, czołg z obrotową wieżą | 44 px | oliwka / czerwień (etap 1: zieleń) | — |
| 7a | `shmup_bunker.glb` ✅ | co drugi Turret: kwadratowa wieżyczka z obrotowym działem | 44 px | grafit / czerwień (etap 1: fiolet) | — |
| 7b | `shmup_battery.glb` ✅ | Bateria: wieżyczka z obrotowym działem, salwa trzech fioletowych kul | 52 px | oliwka / fiolet | — |
| 8 | `shmup_heavy.glb` ✅ | Heavy, opancerzony | 60 px | brąz / bursztyn | — |
| 9 | `shmup_carrier.glb` | Carrier z hangarem | 48 px | ciemna czerwień / żółć | — |
| 10 | `shmup_cruiser.glb` ✅ | Cruiser | 72 px | oliwka / zieleń | — |
| 10a | `shmup_guardian.glb` ✅ | **Strażnik Zapory**, finał etapu 1: forteca z obrotową wieżą | ok. 146 px długości | oliwka / czerwień | — |
| 10b | `shmup_hunter.glb` ✅ | **Łowca z pary**, finał etapu 2 (jeden plik na oba statki) | ok. 100 px długości | granat / błękit | — |
| 11 | `witek_ship.glb` ✅ | **WITEK-OMEGA, statek** (faza 1) | ok. 256 px długości | czerwono-pomarańczowe fasety, rdzeń | 13 segmentów `tripo_part_0…12`: kadłub 0, nos 5, działo 1, silniki 2/3, skrzydła 4/9, szczypce 6/10, działka 12/7 (lewe/prawe na ekranie, odpadają), kapsuła 8, ogon 11 |
| 12 | `witek_mech.glb` ✅ | **WITEK-OMEGA, mech** (fazy 2–3) | ok. 210 px wysokości | jak statek | 11 części na szkielecie z klipem `walk`: tors 0, głowa 10, działo 1 (prawy bark), ręce 2/3, naramienniki 8/9, uda 7/6, podudzia 4/5 |
| 13 | `shmup_capsules.glb` (opcjonalnie) | kapsuły ulepszeń: broń, rakiety, bomba, tarcza | ok. 28 px | — | 4 osobne obiekty |

**Transformacja statek → mech** (`src/three/witekChoreography.ts`): kadłub 0 → tors 0, nos 5 → głowa 10, działo 1 → działo 1, szczypce 6/10 → ręce 2/3, skrzydła 4/9 → naramienniki 8/9, silniki 2/3 → podudzia 4/5, kapsuła 8 → udo 6, ogon 11 → udo 7. Działka 12/7 odpadają jako wraki.

### Prompt: Strażnik Zapory (`shmup_guardian.glb`)

```
Top-down shmup mid-boss gunship shaped like a flying fortress gate, very wide and heavy, two thick side towers joined
by an armoured crossbeam, a row of small cannon ports along the front edge, one large round cannon in the centre,
cold steel-grey faceted plates with glowing turquoise edge lines, two big engine nozzles at the back. Low-poly stylised
sci-fi, emissive accents, readable from directly above, no base, no background.
```

### Prompt: Łowca z pary (`shmup_hunter.glb`)

```
Top-down shmup hunter fighter, long narrow blade-like fuselage with two forward-swept knife wings, predatory pointed
nose, twin needle guns under the wings, faceted dark crimson plates with glowing orange-red edge lines, twin engine
nozzles at the back, single glowing red sensor eye. Low-poly stylised sci-fi, emissive accents, readable from directly
above, no base, no background.
```

### Prompt: WITEK-OMEGA, statek

```
Top-down shmup boss spaceship, wide aggressive manta-wing silhouette, faceted angular hull plates in dark crimson
and burnt orange with glowing orange edge lines, a large glowing red-orange reactor core in the centre, two separate
detachable gun turrets on the wing tips, small engine flares at the back. Low-poly stylised sci-fi, emissive accents,
readable from directly above, no base, no background.
```

### Prompt: WITEK-OMEGA, mech

```
Bulky combat mech seen mainly from above, faceted angular armour in dark crimson and burnt orange with glowing edge
lines, glowing red chest core with a halo ring, small head with two red eyes and short horns, long arms ending in
three-finger claws, thick legs with jet thrusters at the feet. A very long heavy railgun cannon mounted on the back
over the right shoulder as a separate part with its pivot at the base, glowing muzzle. Low-poly stylised sci-fi,
emissive accents, readable from directly above, no base, no background.
```

---

## Priorytet 3 — przedmioty fabularne (gracz podchodzi i ogląda)

Budżet: 3–15 tys. trójkątów, PBR 1K–2K. Wysokość jak `defaultHeight` slotu, a gdy slotu nie ma, z obecnej wersji z brył.

| # | Plik | Obiekt | `kind` | Wysokość | Lokacja | Uwagi |
|---|------|--------|--------|----------|---------|-------|
| 14 | `terminal.glb` | terminal z naklejkami | `terminal` | 1,38 m | kapsuła, serwerownia | ekran jako osobny materiał (świeci) |
| 15 | `router_box.glb` | skrzynka rozdzielcza ze starym routerem | `router` | 1,35 m | piwnica | diody, kable |
| 16 | `test_console.glb` | główna konsola testowa | `console` | ok. 1,3 m | serwerownia | kilka ekranów |
| 17 | `flager_desk.glb` | biurko Flagera z dwoma fotelami | `flager_desk` | ok. 1,1 m | serwerownia | bez postaci, Flager osobno (nr 1) |
| 18 | `coolant_valve.glb` | zawór awaryjnego chłodzenia azotem | `coolant_valve` | ok. 1,4 m | serwerownia | `wheel` jako osobny węzeł (kręci się) |
| 19 | `transformer.glb` | rdzewiejąca stacja transformatorowa | `transformer_station` | ok. 2,2 m | ulica | |
| 20 | `inpost_locker.glb` | paczkomat „InPost-2026” | `inpost_locker` | 2,1 m | zaułek | slot już jest; drzwiczki skrytki 404 jako osobny węzeł |
| 21 | `rysiek_stall.glb` | kram Ryśka (stolik, plandeka, skrzynki, stacja BGA) | `rysiek_stall` | 2,05 m | zaułek | slot już jest; bez postaci i bez karty GPU |
| 22 | `hydro_crate.glb` | skrzynka „Hydroponika – wersja beta” | `paulina_crate` | ok. 0,7 m | zaułek | `lid` jako osobny węzeł (zamknięte i otwarte), ziemniak w środku osobno |
| 23 | `crt_wall.glb` | ściana kineskopów | `crt_stack` | ok. 1,6 m | dziupla Danka | ekrany jako osobny materiał |
| 24 | `danek_jar.glb` | słoik z grzałką USB | `danek_jar` | ok. 0,35 m | dziupla Danka | |
| 25 | `ddr4_box.glb` | karton ze starymi DDR4 | `ddr4` | ok. 0,35 m | kapsuła | |
| 26 | `bigos_tin.glb` | wgnieciona menażka z bigosem | `bigos` | ok. 0,2 m | kapsuła | |
| 27 | `jacket_iron.glb` | kurtka i lutownica | `jacket` | ok. 0,4 m | kapsuła | |
| 28 | `synth_grass.glb` | doniczka z syntetyczną trawą | `synth_grass` | ok. 0,5 m | szopa | |
| 29 | `copper_wires.glb` | wiązka miedzianych kabli | `copper_wires` | ok. 0,3 m | szopa | |
| 30 | `holo_projector.glb` | projektor holograficzny (sama podstawa) | `hologram` | ok. 0,3 m | kapsuła, serwerownia | postać Kondzia już jest GLB |

Tablica Apokalipsy (`apocalypse_board`) i przejście do zaułka (`alley_passage`) zostają z brył: to głównie tekstura i geometria ściany.

---

## Priorytet 4 — wystrój tła

Budżet: 1–8 tys. trójkątów. Obiekty są w tle, więc mogą być uproszczone.

| # | Plik | Obiekt | Gdzie | Uwagi |
|---|------|--------|-------|-------|
| 31 | `delivery_van.glb` | furgonetka dostawcza (cyberpunk) | ulica | |
| 32 | `bus_shelter.glb` | wiata przystanku | ulica | |
| 33 | `dumpster.glb` | kontener na śmieci | ulica, zaułek | |
| 34 | `wall_ac.glb` | klimatyzator ścienny | ulica, wnętrza | `fan` jako osobny węzeł |
| 35 | `fuse_box.glb` | skrzynka bezpieczników | wnętrza | |
| 36 | `cctv.glb` | kamera CCTV | korytarz, ulica | |
| 37 | `office_chair.glb` | fotel biurowy | serwerownia | wspólny z biurkiem Flagera |
| 38 | `storage_rack.glb` | regał magazynowy | piwnica | |
| 39 | `boiler.glb` | kocioł przemysłowy | piwnica | |
| 40 | `workbench.glb` | stół warsztatowy | szopa | |
| 41 | `hazmat_drums.glb` | beczki z odpadami (zestaw) | piwnica, zaułek | |
| 42 | `trash_bin.glb` | kosz przemysłowy | korytarz | |

Epilog:

| # | Plik | Obiekt |
|---|------|--------|
| 43 | `rusty_bike.glb` | zardzewiały rower |
| 44 | `plastic_crate.glb` | plastikowa skrzynka |
| 45 | `polytunnel.glb` | tunel foliowy (ok. 7 × 2,6 × 2 m) |

---

## Do podpięcia bez nowych modeli

- **`public/models/geforce_1080ti.glb`** jest w repo, ale nic go nie wczytuje. Karta GTX 1080 Ti na kramie Ryśka (`models.ts`, `case 'rysiek_stall'`) jest zbudowana z brył.
- **Epilog** (`buildEpilogueHero` w `epilogueScene.ts`) buduje z brył Fagatkę i Kondzia, choć `fagatka.glb` i `kondzio.glb` już są w grze.
