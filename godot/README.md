# CyberBlok na Godocie – cyberprzestrzeń

Strzelanka z cyberprzestrzeni przeniesiona ze starej wersji (React + three.js) na silnik Godot: trzy etapy, dwaj strażnicy i WITEK-OMEGA. Lokacje, dialogi i questy są na razie tylko w starej wersji.

## Otwarcie i uruchomienie

1. Pobierz **Godot 4.8 (Standard, nie .NET)** z https://godotengine.org/download i rozpakuj. Instalacji nie ma.
2. Pobierz repozytorium i przełącz się na branch `claude/godot`.
3. W Godocie wybierz **Import**, wskaż plik `godot/project.godot` i otwórz projekt. Za pierwszym razem import modeli trwa chwilę.
4. **F5** uruchamia grę.

## Sterowanie

| | Klawiatura i mysz | Pad | Dotyk |
|---|---|---|---|
| Lot | WASD, strzałki | lewa gałka, krzyżak | lewy kciuk, w dowolnym miejscu lewej połowy |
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

Do Google Play potrzebny jest własny klucz. Nie wrzucaj go do repozytorium.

## Co gdzie jest

| Folder | Zawartość |
|---|---|
| `sim/` | zasady walki, bez grafiki; te same liczby co w `src/game/` |
| `view/` | wszystko, co widać: statki, pociski, efekty, `view/witek/` – boss |
| `ui/` | HUD, ekrany, dotyk |
| `game/` | połączenie zasad, obrazu, dźwięku i ekranów |
| `scenes/cyber.tscn` | scena trybu: światła, mgła, poświata |
| `data/`, `models/`, `sounds/`, `fonts/` | zasoby ze starej gry |
| `tests/` | testy |

Liczby do balansu (fale, trudność, mech) są w `data/cyber.json` i na początku plików w `sim/`.

## Zasoby ze starej gry

`models/`, `data/` i `sounds/` powstają ze starej gry. Ponowny eksport, z głównego folderu repozytorium:

```
npm install && npm --prefix scripts/godot install
npm --prefix scripts/godot run models
npm --prefix scripts/godot run data
npm --prefix scripts/godot run sounds     # wymaga Playwrighta z Chromium
```

Eksport nadpisuje te pliki. Jeśli zmienisz je ręcznie w Godocie, nie uruchamiaj go już dla nich.

## Testy

Z głównego folderu repozytorium:

```
godot --headless --path godot -s tests/golden_test.gd   # ten sam przebieg walki co w starej grze, krok po kroku
godot --headless --path godot -s tests/rules_test.gd    # zasady
godot --headless --path godot -s tests/play_test.gd     # automatyczny lot od etapu 1 do podsumowania
godot --headless --path godot -s tests/touch_test.gd    # dotyk
```

`golden_test` pilnuje zgodności ze starą grą. Gdy świadomie zmienisz balans w Godocie, przestanie przechodzić – wtedy już nie jest potrzebny.
