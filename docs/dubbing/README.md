# Dubbing AI — jak to działa

Głosy powstają wcześniej w ElevenLabs i trafiają do gry jako pliki. Gra nie potrzebuje do nich internetu.

Kolejność głosu w grze: nagranie → lektor AI na żywo (tylko gdy działa serwer gry) → same napisy.

## Pliki
| Plik | Co zawiera |
|---|---|
| `src/game/voiceLines.ts` | lista wszystkich kwestii: dialogi, warianty tonu, epilog |
| `scripts/dubbing/voices.json` | obsada: opis głosu, wybrany głos, efekt |
| `scripts/dubbing/directions.json` | reżyseria: tagi (`[whispers]`), podmiany wymowy (`say`), wyjątki efektów |
| `scripts/dubbing/speech.ts` | zapis do czytania (`-2` → „minus 2”) i czasy napisów |
| `scripts/dubbing/sample.json` | kwestie do próbki |
| `scripts/dubbing/takes.json` | rejestr ujęć (powstaje przy nagrywaniu) |
| `public/voice/pl/`, `manifest.json` | nagrania w grze; manifest powstaje automatycznie |
| `.dubbing/` | surowe pliki i strony odsłuchu, poza repo |

## Komendy
Bez `--go` nic nie jest wysyłane i nic nie kosztuje. W środowisku z proxy poprzedź komendę `NODE_USE_ENV_PROXY=1`.

```bash
npx tsx scripts/dubbing/cast.ts --go                      # propozycje głosów + .dubbing/casting.html
npx tsx scripts/dubbing/cast.ts --choose "flager#2"       # zapis wybranego głosu
npx tsx scripts/dubbing/generate.ts --sample --go         # próbka
npx tsx scripts/dubbing/generate.ts --match ^act1_ --go --max-chars 30000
npx tsx scripts/dubbing/generate.ts --only act1_intro_2 --retake --go
npx tsx scripts/dubbing/generate.ts --match ^act1_ --verify --go   # porównanie nagrań z tekstem
npx tsx scripts/dubbing/generate.ts --render              # nowe efekty bez ponownego nagrywania
npx tsx scripts/dubbing/generate.ts --check               # brakujące, nieaktualne, podejrzane
npx tsx scripts/dubbing/listen.ts --match ^act1_ --name akt1
```

Zmiana tekstu kwestii unieważnia tylko jej nagranie. Angielski działa tak samo z `--lang en`.

Klucz API podaje sekret sieciowy środowiska dla `api.elevenlabs.io` (albo zmienna `ELEVENLABS_API_KEY`). Nie zapisuj go w repo.

## Bez klucza API: wtyczka ElevenLabs

Wtyczka `elevenlabs` w Claude Code nagrywa bez klucza. Na jednym flow każda postać ma listę tekstów
(`creative_add_flow_list_node`) podłączoną w trybie `each` do węzła `tts` z modelem `eleven_v4` i jej głosem.
Teksty muszą być dokładnie takie, jakie buduje `buildSpeech` (z tagiem reżyserskim). Gotowy wynik
`creative_get_flow_run_status`, zapisany do pliku, zamienia na pliki gry:

```bash
npx tsx scripts/dubbing/import-flow.ts wynik.json
npx tsx scripts/dubbing/listen.ts --match ^act1_ --name akt1
```

Czasy słów przychodzą tylko dla 20 nagrań z jednego węzła, więc dziel listy po najwyżej 20 tekstów.
Dla pozostałych `import-flow.ts` wyznacza napisy z pauz; adresy plików daje `creative_get_generations`
(do wpisania jako `content_url` w `generations`).

Koszt mowy: 0,5 kredytu za znak. Transkrypcja węzła podłączonego prosto do `tts` oddaje tekst wejściowy,
więc niczego nie sprawdza. Do prawdziwej kontroli trzeba wgrać nagranie jako plik (ok. 330 kredytów za minutę).
