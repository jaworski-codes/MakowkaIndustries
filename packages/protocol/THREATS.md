# THREATS.md: model zagrożeń Fali

Format stopki i weryfikacji opisuje `SPEC.md`. Każdy atak oznaczony jako MVP ma test w `src/auth.test.ts` (nazwa testu zaczyna się od ID ataku).

## Klucze i kto je ma

| Klucz | Kto ma | Gdzie |
|---|---|---|
| prywatny nadawcy (32 B) | tylko operator encodera danego nadawcy (`0x00` = RCB, `0x01…` = kolejni nadawcy) | laptop z encoderem, plik zaszyfrowany hasłem, **nigdy w repo** (`.gitignore`) |
| publiczny nadawcy (96 B) | każdy | wbudowany w aplikację jako lista `ID klucza → klucz` |
| testowy (wektor 1 w SPEC) | każdy (jest w repo) | tylko testy, nigdy na liście w buildzie demo |

Aplikacja nie przyjmuje kluczy przez dźwięk. Nowy nadawca oznacza nowy build aplikacji.

## Ataki

| ID | Atak | Obrona | Wynik | MVP |
|---|---|---|---|---|
| T1 | Podrobienie komunikatu bez klucza prywatnego | podpis BLS kluczem z listy | `invalid` | tak |
| T2 | Zmiana bajtu po drodze (treść, rejon, czas, ważność, typ, ID wiadomości) | wszystko oprócz numerów ramek jest podpisane | `invalid` / `unknown_sender` | tak |
| T3 | Odtworzenie starego nagrania po upływie ważności | czas wydania i ważność są podpisane | `expired` | tak |
| T4 | Odtworzenie nagrania w czasie ważności | zbiór `seen` w decoderze | `replayed` (bez drugiego alarmu) | tak |
| T5 | Przeniesienie podpisu z innego protokołu lub wersji | DST `FALA1…` w hash-to-curve, wersja podpisana | `invalid` | tak |
| T6 | Komunikat od nieznanego nadawcy | lista zaufanych kluczy | `unknown_sender` | tak |
| T7 | Czas wydania w przyszłości (komunikat „na zapas”) | tolerancja zegara 300 s | `invalid` | tak |
| T8 | Śmieciowe bajty z mikrofonu, zepsuty punkt krzywej | walidacja długości i pól, `try` przy dekodowaniu punktu | `malformed` / `invalid`, bez wyjątku | tak |
| T9 | Podmiana numerów ramek | numery niepodpisane celowo | najwyżej błąd składania, nigdy fałszywy komunikat | tak (test w BHL-58) |
| T10 | Wyciek klucza prywatnego | szyfrowanie pliku hasłem; odwołania kluczy poza MVP | — | nie |
| T11 | Zagłuszanie | brak (fizyka) | brak odbioru | nie |
| T12 | Fałszywa aplikacja z podmienioną listą kluczy | dystrybucja przez sklep; poza zakresem protokołu | — | nie |

## Znane ograniczenia

- **Powtórka w czasie ważności niesie prawdziwą treść.** Podpis nie odróżni jej od retransmisji nadawcy. `seen` chroni tylko przed podwójnym alarmem, a po restarcie aplikacji jest pusty, więc wtedy powtórka da jeszcze jeden alarm.
- **Zegar telefonu.** Bez sieci telefon liczy czas z własnego zegara. Jeśli zegar uciekł o więcej niż ±5 min, prawdziwy komunikat dostanie `invalid` lub `expired`. To błąd bezpieczny, bo nie wywoła alarmu.
- **Wydajność.** Weryfikacja BLS trwa na laptopie ok. 35 ms w Node z JIT i ok. 51 ms bez JIT (`node --jitless`, najbliższy odpowiednik Hermesa). Na iPhonie szacunkowo 0,1–0,3 s. **Na urządzeniu jeszcze niezmierzone.**
