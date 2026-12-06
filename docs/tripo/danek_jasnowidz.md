# Danek „Jasnowidz” — karta referencyjna i prompty do Tripo

Do quest „Minority Control: Najlepszy Temat na Mieście”. Obecnie gra używa `public/models/jasnowidz.glb`
(łysy mężczyzna w czarnym, obcisłym stroju) w pozie siedzącej wypiekanej z kości (`sit_cross`, `sit_trance`).
Poniższe prompty służą do późniejszej podmiany na model z hełmem i rekwizytami. Styl jak Rysiek „BGA”:
półrealistyczny, lekko komiksowy cyberpunk z Polski 2031, zużyte, tanie materiały, bez połysku „AAA”.

## Karta referencyjna postaci

- **Wiek / sylwetka:** ok. 45 lat, chudy, lekko przygarbiony od siedzenia po turecku, długie ręce, kościste kolana.
  Wzrost w pozycji stojącej ok. 1,72 m.
- **Głowa:** łysa, nieogolona szczęka (kilkudniowy zarost z siwizną), podkrążone oczy, czerwone ślady po elektrodach na skroniach.
- **Hełm:** czapka z folii miedzianej oklejona taśmą izolacyjną, do niej przyklejonych 6–8 elektrod EKG (białe krążki z zatrzaskiem)
  z cienkimi kolorowymi przewodami zebranymi w warkocz opadający na plecy; z przodu mała dioda LED na kablu USB.
- **Ubiór:** czarna, obcisła bluza termoaktywna z wytartymi łokciami (jak w obecnym modelu), na to rozpięty, za duży,
  wyblakły płaszcz przeciwdeszczowy w kolorze khaki; dresowe spodnie, boso. Palce owinięte taśmą miedzianą.
- **Rekwizyty przy pasku:** pęk strzykawek bez igieł w gumce recepturce, woreczki strunowe.
- **Kolorystyka:** czerń, miedź (#b87333), khaki, akcenty fioletu (#a855f7, kolor postaci w HUD) i czerwieni na diodach.
- **Mimika / zachowanie:** spokojny, monotonny, gestykuluje oszczędnie; w transie głowa opada na pierś.

## Prompt: model postaci (Tripo, z rigiem)

```
Full-body 3D character, Polish cyberpunk 2031, gaunt bald man around 45, stubble with grey, dark circles under eyes,
red electrode marks on temples. Wearing a handmade helmet of crumpled copper foil wrapped in black electrical tape,
with 6-8 white ECG electrode pads stuck on it and thin colourful wires braided into a tail down his back, a tiny LED
on a USB cable at the front. Tight black thermal long-sleeve with worn elbows, oversized faded khaki raincoat open,
grey sweatpants, barefoot, fingers wrapped in copper tape. Semi-realistic stylised, cheap worn materials, matte,
muted colours with copper and purple accents. T-pose, symmetrical, clean topology for rigging, no base, no background.
```

Ustawienia: humanoid rig Tripo (ten sam 78-kościowy szkielet co `fagatka.glb`/`kondzio.glb`, żeby działał transfer klipów),
tekstury PBR 2K, ok. 20–30 tys. trójkątów.

### Klipy animacji do wygenerowania

| Nazwa klipu w GLB      | Opis                                                                                  | Długość  |
|------------------------|---------------------------------------------------------------------------------------|----------|
| `sit_cross_legged`     | siad po turecku na podłodze, dłonie na kolanach, spokojny oddech, lekkie kołysanie głową | 4 s, pętla |
| `trance`               | ten sam siad, głowa opadnięta na pierś, ręce bezwładnie na podołku, wolny oddech        | 6 s, pętla |
| `sit_talk`             | siedząc, gestykuluje jedną ręką jak przy tłumaczeniu, wskazuje przed siebie            | 3–4 s    |
| `sit_point_board`      | siedząc, obraca tułów i wskazuje ręką za siebie (na tablicę)                            | 3 s      |

Gdy GLB będzie miał `sit_cross_legged` i `trance`, w `src/three/bundledGlbLoader.ts` w slocie `jasnowidz` wystarczy
zmienić `baseClip` na `sit_cross_legged`, usunąć `proceduralPoses`/`seatedGestures`, a w `src/three/models.ts`
nadpisanie wizji z `sit_trance` na `trance`.

## Prompt: Tablica Apokalipsy (rekwizyt)

```
3D prop: a home-made "apocalypse board" — a 1.9 m wide fibreboard panel on two wooden battens, covered with a
printed city district map, dozens of red push pins connected by stretched red twisted-pair network cables,
dot-matrix printouts and sticky notes pinned around, one area circled in red marker labelled "!!! 3 DNI !!!".
Grimy, cheap, Polish basement aesthetic, semi-realistic stylised, matte. Front-facing, no background.
```
Plik: `public/models/apocalypse_board.glb`, wysokość ok. 1,2 m (sama płyta), środek u dołu płyty.
Slot do dodania w `GLB_TARGET_SLOTS`: `apocalypse_board` (zastępuje proceduralny `case 'apocalypse_board'` w `models.ts`).

## Prompt: Stos monitorów CRT (rekwizyt)

```
3D prop: a cheap steel shelving rack (1.6 m tall, 3 shelves) holding six old beige and grey CRT monitors from the
late 1990s, slightly different sizes, screens showing static and green waveforms, a tangle of VGA and power cables
falling down the back into a single cracked power strip. Dusty, worn plastic, semi-realistic stylised, matte.
```
Plik: `public/models/crt_stack.glb`, wysokość ok. 1,6 m. Slot: `crt_stack`. Ekrany jako osobny materiał
(nazwa materiału `Screen`), żeby gra mogła przełączać je na czerwień w czasie wizji.

## Prompt: Słoik z grzałką USB (rekwizyt)

```
3D prop: a large glass pickle jar with a coiled copper heating element inside connected to a USB cable, purple
glowing liquid, a plastic syringe taped to its side, standing on a small wooden stool. Semi-realistic, matte.
```
Plik: `public/models/danek_jar.glb`, wysokość ok. 0,55 m razem ze stołkiem. Slot: `danek_jar`.

## Nazwy plików i slotów

| Obiekt                | Plik GLB                            | Slot / `kind` w grze  |
|-----------------------|-------------------------------------|-----------------------|
| Danek „Jasnowidz”     | `public/models/jasnowidz.glb`       | `jasnowidz`           |
| Tablica Apokalipsy    | `public/models/apocalypse_board.glb`| `apocalypse_board`    |
| Stos monitorów CRT    | `public/models/crt_stack.glb`       | `crt_stack`           |
| Słoik z grzałką       | `public/models/danek_jar.glb`       | `danek_jar`           |

Skrytki z Mapy Anomalii już używają istniejącego `vent_stash.glb`, więc nie trzeba dla nich nowego modelu.
