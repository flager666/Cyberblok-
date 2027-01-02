# Skąd pochodzi ruch Fagatki

Plik gry: `public/models/fagatka_ruch.glb`. To zwykły GLB ze szkieletem i animacjami, więc wczyta go też Godot, Unity i Blender.

## Źródło i licencja

Wszystkie ujęcia pochodzą z bazy **Carnegie Mellon University Motion Capture Database** (mocap.cs.cmu.edu), w wersji BVH przygotowanej przez Bruce'a Hahne'a.

- Licencja: „This data is free for use in research and commercial projects worldwide.” Autor wersji BVH nie dodaje własnych ograniczeń. **Można jej używać także w grze na sprzedaż.**
- Prośba autorów o podpis: „The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.”
- Surowych nagrań nie ma w repozytorium. Pobiera się je osobno, a paczkę buduje polecenie:

```
npx tsx scripts/mocap/build.ts <folder z plikami BVH, np. cmu-mocap/data>
```

## Ujęcia

Prawie wszystko to jeden aktor (osoba 104), żeby styl się nie zmieniał. Lista ujęć i ich ustawienia są w `scripts/mocap/takes.ts`. Test `src/three/motionLibrary.test.ts` pilnuje, żeby każde ujęcie z paczki miało tu wiersz.

| Nazwa w paczce | Do czego | Nagranie | Opis w bazie | Fragment | Tempo |
|---|---|---|---|---|---|
| `walk` | chód | `cmu:104_02` | neutral Male walk, exact footfalls | 0–6,6 s | 1,2× |
| `walk_casual` | chód | `cmu:104_19` | CasualWalk | 0,5–6,8 s | 1,2× |
| `walk_eight` | chód | `cmu:104_22` | RegularWalk8 | 1,5–14,2 s | 1,2× |
| `walk_corners` | chód | `cmu:104_27` | RegularWalkRightAngleTurns | 1–20 s | 1,2× |
| `walk_start` | chód | `cmu:104_02` | neutral Male walk, exact footfalls | 0–1,9 s | 1,7× |
| `walk_start_2` | chód | `cmu:104_19` | CasualWalk | 0,8–2,8 s | 1,7× |
| `walk_start_3` | chód | `cmu:104_22` | RegularWalk8 | 1,6–3,6 s | 1,7× |
| `walk_stop` | chód | `cmu:104_02` | neutral Male walk, exact footfalls | 4–7 s | 1,7× |
| `walk_stop_2` | chód | `cmu:104_19` | CasualWalk | 4,6–7,2 s | 1,7× |
| `walk_brisk_eight` | chód | `cmu:104_33` | Unknown | 2,6–11,4 s | 0,9× |
| `walk_brisk_corners` | chód | `cmu:104_32` | SternWalkRightAngleTurns | 1,2–13 s | 0,9× |
| `jog` | trucht | `cmu:104_04` | JogThrough | całość | 1× |
| `jog_2` | trucht | `cmu:104_06` | StartJog | 1,4–koniec s | 1,1× |
| `jog_start` | trucht | `cmu:104_06` | StartJog | całość | 1× |
| `jog_start_2` | trucht | `cmu:104_08` | StartJog | 0,3–koniec s | 1× |
| `jog_stop` | trucht | `cmu:104_09` | JogStop | całość | 1× |
| `jog_stop_2` | trucht | `cmu:104_10` | JogStop | całość | 1× |
| `run` | bieg | `cmu:104_37` | RunThrough | całość | 0,92× |
| `run_2` | bieg | `cmu:104_48` | RunThrough | całość | 0,85× |
| `run_start` | bieg | `cmu:104_53` | StartRun | 0,3–koniec s | 1× |
| `run_start_2` | bieg | `cmu:104_54` | StartRun | całość | 1× |
| `run_start_3` | bieg | `cmu:104_55` | StartRun | 1,2–3,4 s | 1× |
| `run_stop` | bieg | `cmu:104_56` | RunStop | 0–2,8 s | 1× |
| `run_stop_2` | bieg | `cmu:104_57` | RunStop | 0–2,8 s | 1× |
| `run_eight` | zawracanie w biegu | `cmu:143_04` | Run Figure 8 | 1,3–8,2 s | 0,63× |
| `run_corner` | zawracanie w biegu | `cmu:16_51` | run, 90-degree left turn | całość | 1× |
| `run_corner_2` | zawracanie w biegu | `cmu:16_53` | run, 90-degree right turn | całość | 1× |
| `run_corner_3` | zawracanie w biegu | `cmu:16_43` | run/jog, 90-degree right turn | całość | 1× |
| `run_cut` | zawracanie w biegu | `cmu:127_09` | Run Right | całość | 1× |
| `run_cut_2` | zawracanie w biegu | `cmu:127_11` | Run Left | całość | 1× |
| `run_quick_stop` | zawracanie w biegu | `cmu:127_19` | Run Quick Stop Run | całość | 1× |
| `turn_steps` | obrót w miejscu | `cmu:69_16` | turn in place | 0–5 s | 1× |
| `turn_steps_2` | obrót w miejscu | `cmu:69_17` | turn in place | 0,8–4 s | 1× |
| `pick_up` | schylenie się po rzecz | `cmu:69_68` | walk forward and pick up object, set down object | 2,15–3,75 s | 1× |
| `tired_eight` | chód osłabiony | `cmu:104_36` | SlowWalk8 | 1,2–13,2 s | 1× |
| `tired_corners` | chód osłabiony | `cmu:104_39` | SlowWalkRightAngleTurns | 1–11 s | 1× |
| `sleepy` | chód ospały (akt I, zaraz po przebudzeniu) | `cmu:104_35` | SlowWalk | 2–7,2 s | 1,5× |
| `bold` | chód pewny (od aktu IV) | `cmu:104_45` | AttitudeWalk8 | 2–16 s | 1,35× |
| `stumble` | potknięcie: tułów, głowa i ręce, tylko na żądanie | `cmu:104_13` | StumbleWalk | 0,4–2 s | 1× |
| `bump` | potrącenie: tułów, głowa i ręce, tylko na żądanie | `cmu:104_13` | StumbleWalk | 1,1–2,6 s | 1× |

Aktor trzyma w chodzie ramiona blisko ciała, a przedramiona przed brzuchem, co przy kurtce Fagatki wygląda sztywno. Ustawienie `hang` w `takes.ts` odsuwa je: średnio o tyle stopni, ile podano, i z małą częścią wahań z nagrania. Wymach w przód i w tył zostaje bez zmian. Dotyczy `walk*` i `turn_steps*`.

Nagrania biegu mają tylko półtora kroku długości. W ujęciach `jog`, `jog_2`, `run` i `run_2` skrypt wybiera z nich najlepszy podwójny krok i zamyka go w pętlę (`scripts/mocap/loop.ts`).

W nagraniach biegu osoby 104 stopa co krok na ok. 0,2 s odwraca się tyłem do przodu, a kolano się za nią przestawia. To błąd samych plików. Skrypt znajduje te miejsca i prowadzi przez nie nogę płynnie (`scripts/mocap/mend.ts`).

Osoba 143 była nagrana w 60, a nie 120 klatkach na sekundę, stąd jej małe tempo w tabeli.

## Nagrania sprawdzone i nieużyte

- **Ubisoft LaFAN1**: licencja (CC BY-NC-ND 4.0) nie pozwala na sprzedaż ani na udostępnianie przeróbek, a ruch przełożony na Fagatkę jest przeróbką. Nie może trafić do tego repozytorium ani do wydanej gry.
- **AttitudeWalk i AttitudeWalkRightAngleTurns** (`104_44`, `104_46`): pierwsze zgarbione, a w drugim ręce wylatują przed siebie.
- **SternWalk** (`104_28`–`104_33`) na pewny krok: w tempie Fagatki wygląda na wściekły marsz.
- **CarefulWalk** (`91_18`) na ostrożny krok: inny aktor i ponad dwa razy za wolny. Ostrożność dodaje kod (`src/three/playerReactions.ts`).
- **StumbleWalk** (`104_13`) na **nogi** potknięcia: za wolny do biegu (ok. 1,4 kroku/s) i aktor cały czas skręca. Gra bierze z niego tylko tułów, głowę i ręce (`stumble`, `bump`), a nogi biegną dalej. Ile i jak szybko: `TAKEN` w `src/three/balance.ts`.
- **smallStumble, ClumsyWalk, DrunkWalk, BannanaPeelSlip, „A stumbles into B”** (`105_59`, `91_15`, `91_09`, `90_17`, `22_12`, `23_12`): podskok, zataczanie się, zwykły chód albo upadek na plecy. Żadne nie przypomina potknięcia w biegu.
- **Bandai Namco Research Motion Dataset**: licencja CC BY-NC 4.0 (tylko niekomercyjnie), a bieg ma inny styl niż reszta.
