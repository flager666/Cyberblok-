# CyberBlok na Godocie

Cała gra przeniesiona ze starej wersji (React + three.js) na silnik Godot: prolog, pięć aktów, osiem lokacji, rozmowy, stream, cyberprzestrzeń z WITKIEM-OMEGĄ, wszystkie zakończenia i epilog. Fabuła, liczby, teksty i kadry są takie same. Wyjątkiem jest cyberprzestrzeń: pole gry jest o połowę szersze, a w walce z mechem WITKA liczy się wysokość lotu. Stara wersja w `src/` zostaje jako wzór.

Nie są przeniesione: okno modeli z Google Drive, lektor AI na żywo i podglądy dla programisty. Kwestie bez nagrania mają same napisy.

## Otwarcie i uruchomienie

1. Pobierz **Godot 4.8 (Standard, nie .NET)** z https://godotengine.org/download i rozpakuj. Instalacji nie ma.
2. Pobierz repozytorium i przełącz się na branch `claude/godot`.
3. W Godocie wybierz **Import**, wskaż plik `godot/project.godot` i otwórz projekt. Za pierwszym razem import modeli trwa chwilę.
4. **F5** uruchamia grę.

## Sterowanie

Lokacje, rozmowy i filmy:

| | Klawiatura i mysz | Pad | Dotyk |
|---|---|---|---|
| Ruch | WASD, strzałki | lewa gałka, krzyżak | lewy kciuk |
| Bieg | Shift | B, wciśnięcie lewej gałki | przycisk BIEG |
| Użycie, dalej w rozmowie | E, Enter, spacja | A | przycisk użycia, dotknięcie napisów |
| Kamera: zza pleców albo z góry | V | X | menu w rogu |
| Kamera za plecy, przybliżenie | C, kółko myszy | wciśnięcie prawej gałki, LB i RB | |
| Ekwipunek | I | Back | menu w rogu |
| Historia rozmowy | H | Y | przycisk HISTORIA |
| Szybki zapis, wczytanie | F5, F9 | | menu w rogu |
| Głos, wyciszenie | N, M | | menu w rogu |
| Pominięcie filmu | Esc | B, Start | przycisk POMIŃ |
| Pauza | P, Esc | Start | menu w rogu |

Cyberprzestrzeń:

| | Klawiatura i mysz | Pad | Dotyk |
|---|---|---|---|
| Lot | WASD, strzałki | lewa gałka, krzyżak | lewy kciuk, w dowolnym miejscu lewej połowy |
| Wysokość (tylko walka z mechem) | E w górę, C w dół (też Page Up, Page Down) | prawa gałka góra / dół | suwak nad EMP |
| Bomba EMP | X, B, Shift, prawy przycisk | B, X, LB, LT | przycisk EMP |
| Strzał | sam; F wyłącza, wtedy spacja, Z, lewy przycisk | sam; Y wyłącza, wtedy A, RB, RT | sam |
| Kamera | V | wciśnięcie prawej gałki | V |
| HUD | H | Back | H |
| Pauza | P, Esc | Start | P |

## Wersja na Windowsa

1. Raz: **Editor → Manage Export Templates → Download and Install**.
2. **Project → Export → Windows → Export Project**.

Wychodzi jeden plik `build/windows/CyberBlok.exe`. Nie jest podpisany, więc przy pierwszym uruchomieniu Windows pokaże ostrzeżenie: „Więcej informacji” → „Uruchom mimo to”.

## APK na Androida

1. Zainstaluj **Android Studio**. Razem z nim instaluje się Android SDK i Java.
2. W Android Studio otwórz **SDK Manager** i w zakładce **SDK Tools** zaznacz *Android SDK Build-Tools*, *Platform-Tools* i *Command-line Tools*.
3. W Godocie: **Editor → Editor Settings → Export → Android**. Ustaw:
   - **Android SDK Path**: zwykle `C:\Users\<nazwa>\AppData\Local\Android\Sdk`,
   - **Java SDK Path**: zwykle `C:\Program Files\Android\Android Studio\jbr`.
4. Zainstaluj szablony eksportu, jeśli ich jeszcze nie masz (punkt 1 z części o Windowsie).
5. **Project → Export → Android → Export Project**, z zaznaczonym **Export With Debug**. Godot sam podpisze taki plik kluczem testowym.
6. Przegraj `build/android/CyberBlok.apk` na telefon i zainstaluj. Możesz też podłączyć telefon kablem (z włączonym debugowaniem USB) i kliknąć ikonę Androida w prawym górnym rogu edytora.

Na telefonie gra działa na rendererze **Mobile**, z mniejszą rozdzielczością 3D i z mniejszą liczbą przechodniów. Gdyby działała za wolno, zmniejsz `rendering/scaling_3d/scale.mobile` w **Project Settings** (teraz 0,85), a potem wyłącz `anti_aliasing/quality/msaa_3d.mobile`. Podgląd tego renderera na komputerze: `godot --path godot --rendering-method mobile`.

Do Google Play potrzebny jest własny klucz. Nie wrzucaj go do repozytorium.

## Co gdzie jest

| Folder | Zawartość |
|---|---|
| `scenes/game.tscn` | cała gra; od niej zaczyna się uruchomienie |
| `scenes/cyber.tscn` | cyberprzestrzeń: światła, mgła, poświata |
| `story/` | zasady fabuły: stan, dialogi, cele, questy, zapisy; bez grafiki |
| `world/` | to, co widać w lokacjach: pokój, Fagatka, przechodnie, efekty, filmy (`film.gd`) |
| `body/` | ruch postaci: klipy, dobór nagrań, stopy, dłonie, reakcje |
| `game/` | połączenie wszystkiego; też `prologue.gd` i `epilogue.gd` (ujęcia, światło, wydarzenia) |
| `sim/`, `view/` | cyberprzestrzeń: zasady walki i jej obraz |
| `ui/` | ekrany, HUD, rozmowy, dotyk |
| `data/` | fabuła, teksty po polsku i angielsku, mapy, liczby do balansu walki (`cyber.json`, dodatki szerokiego pola w `cyber_wide.json`) |
| `rooms/`, `characters/`, `models/`, `sounds/`, `voice/` | zasoby ze starej gry |
| `tests/` | testy |

## Jak coś zmienić

- **Tekst albo dialog:** `data/dialogues.json`, angielskie wersje w `data/en.json`. Nagranie jest przypisane do dokładnego tekstu, więc po zmianie kwestia ma same napisy, dopóki nie powstanie nowe nagranie.
- **Zasady questa, ceny, punkty:** `story/story_rules.gd` i dane w `data/story.json`.
- **Pokój:** pliki w `rooms/` powstają ze starej gry i ponowny eksport je nadpisuje. Żeby zmienić coś na stałe w Godocie, kliknij plik pokoju prawym przyciskiem, wybierz **New Inherited Scene**, zapisz ją jako `.tscn` i wczytaj w `world/location.gd` zamiast pliku `.gltf`. Nie zmieniaj nazw przedmiotów: gra szuka ich po nazwie.
- **Jasność i kolory lokacji:** `scenes/room_environment.tres`. Światło każdego pokoju jest zapisane w jego pliku.
- **Filmy:** plan prologu (sekundy, kamery, teksty) jest w `src/three/prologueShots.ts`, a do gry trafia przez `npm --prefix scripts/godot run data`. Epilog ma swój na początku `game/epilogue.gd`.

## Zasoby ze starej gry

Ponowny eksport, z głównego folderu repozytorium:

```
npm install && npm --prefix scripts/godot install
npm --prefix scripts/godot run models       # statki i wrogowie z cyberprzestrzeni, też świecące światła Scouta i Carriera
npm --prefix scripts/godot run data         # liczby i teksty walki
npm --prefix scripts/godot run story        # fabuła, mapy, tłumaczenia, nagrania
npm --prefix scripts/godot run characters   # postacie z ruchami; można podać nazwy
npm --prefix scripts/godot run rooms        # lokacje; można podać nazwy albo `films` (prolog i epilog)
npm --prefix scripts/godot run sounds
```

`rooms` przyjmuje też nazwę modelu, na przykład `-- store_247`.

`rooms` i `sounds` wymagają Playwrighta z Chromium. Eksport nadpisuje pliki. Jeśli zmienisz je ręcznie w Godocie, nie uruchamiaj go już dla nich.

Gdy po eksporcie postać ma stare ruchy, usuń folder `godot/.godot/imported` i otwórz projekt jeszcze raz.

## Modele od innych autorów

Sklep 24/7 (NickJArt, CC BY-NC 4.0), wejście do metra (Alt, CC BY 4.0), szyldy (Solarliu, CC BY 4.0) i blaszana wiata (Erroratten, CC BY 4.0), wszystkie ze Sketchfaba. Linki i opis zmian: [`docs/modele_licencje.md`](../docs/modele_licencje.md).

**Przed publikacją lub sprzedażą wymienić:** sklep 24/7 (licencja zabrania użycia komercyjnego) i szyldy z markami (znaki towarowe).

## Testy

Z głównego folderu repozytorium, każdy tak samo:

```
godot --headless --path godot -s tests/story_test.gd
```

| Test | Co sprawdza |
|---|---|
| `story_test` | 16 partii ze starej gry: ten sam stan po każdym kroku, zapisy, angielskie teksty |
| `talk_test` | ujęcia i gesty w rozmowach takie jak w starej grze |
| `walk_test` | chód, bieg, obroty, stopy, dłonie, kolizje |
| `rooms_test` | każdy pokój i przedmiot w każdym stanie |
| `film_test` | prolog i epilog |
| `golden_test` | ten sam przebieg walki co w starej grze, krok po kroku |
| `rules_test`, `play_test`, `touch_test` | zasady walki, automatyczny lot, dotyk |

Automat przechodzi całą grę od tytułu do podsumowania, klikając jak gracz. `6` to cała gra, dalej numer przebiegu i język:

```
godot --headless --fixed-fps 20 --path godot -s tests/game_test.gd -- 6 21 pl
```

`golden_test` i `story_test` pilnują zgodności ze starą grą. Gdy świadomie zmienisz balans albo fabułę w Godocie, przestaną przechodzić – wtedy już nie są potrzebne.
