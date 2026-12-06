# Fala (`@fala/decoder`)

Dokumentacja techniczna aplikacji mobilnej odbiorcy. Jest dla osób, które rozwijają aplikację albo chcą zrozumieć, jak działa w środku.

## Spis treści

1. [W skrócie](#1-w-skrócie)
2. [Uruchomienie](#2-uruchomienie)
3. [Jak zbudowana jest aplikacja](#3-jak-zbudowana-jest-aplikacja)
4. [Droga komunikatu: od dźwięku do ekranu](#4-droga-komunikatu-od-dźwięku-do-ekranu)
5. [Natywny moduł mikrofonu](#5-natywny-moduł-mikrofonu)
6. [Stan rejonów i historia](#6-stan-rejonów-i-historia)
7. [Co widzi użytkownik](#7-co-widzi-użytkownik)
8. [Zaufane klucze i reguły wyświetlania](#8-zaufane-klucze-i-reguły-wyświetlania)
9. [Mapa offline i pozycja](#9-mapa-offline-i-pozycja)
10. [Języki i słowniki](#10-języki-i-słowniki)
11. [Testy i pomiary](#11-testy-i-pomiary)
12. [Ograniczenia i luki](#12-ograniczenia-i-luki)
13. [Słowniczek](#13-słowniczek)

## 1. W skrócie

Aplikacja działa na iPhonie. Po naciśnięciu „Nasłuchuj” słucha mikrofonem sygnałów nadawanych przez konsolę sztabu i składa z nich wiadomości. Sprawdza podpis i pokazuje zweryfikowany **stan rejonu**, czyli alerty i punkty pomocy, na mapie offline.

Najważniejsze założenia:

- **Pełny offline.** Aplikacja nie ma serwera i nie wysyła nic do sieci. Mapa jest zapisana w aplikacji, a GPS działa bez internetu.
- **Logika protokołu jest w jednym miejscu.** Składanie ramek, weryfikację podpisu i dekodowanie treści realizuje `packages/protocol` (klasa `Receiver`). Aplikacja tylko przekazuje mu bajty i pokazuje wynik. Kontrakt opisuje `packages/protocol/SPEC.md`.
- **Natywny moduł zamienia dźwięk na bajty i nic więcej.** Swift i ggwave nie parsują ramek.
- **Treść bez statusu `verified` nigdy nie trafia na ekran** (patrz [rozdział 8](#8-zaufane-klucze-i-reguły-wyświetlania)).
- **Nie ma alarmu.** Aplikacja nie wydaje dźwięku, nie wibruje i nie wysyła powiadomień. Odbiór działa tylko wtedy, gdy aplikacja jest otwarta, a użytkownik nacisnął „Nasłuchuj”.

## 2. Uruchomienie

Wymagania: Node 22+, Xcode, iPhone podłączony kablem. Aplikacja ma natywny moduł, więc **nie działa w Expo Go**. Potrzebny jest dev build.

```
npm install                           # z katalogu głównego repozytorium
npm run ios:device -w @fala/decoder   # prebuild, build w Xcode i instalacja na iPhonie
npm run typecheck -w @fala/decoder    # sprawdzenie typów
```

- Katalog `ios/` generuje `expo prebuild` i nie jest w gicie (`.gitignore`).
- Z darmowym Apple ID instalacja jest ważna 7 dni.
- Klucz publiczny sztabu jest wpisany w `src/data/trustedKeys.ts`. Po wygenerowaniu nowego klucza w konsoli (`tools/keys/keygen.mts`) trzeba tam podmienić wartość, inaczej każdy komunikat dostanie `invalid`.

| Element | Wartość |
|---|---|
| Bundle ID | `pl.bhl.fala.decoder` |
| Minimalny iOS (moduł `Mic`) | 16.4 |
| Orientacja, motyw | pionowa, tylko ciemny |
| Uprawnienia | mikrofon (`NSMicrophoneUsageDescription`), lokalizacja „w trakcie używania” |
| `UIFileSharingEnabled` | tak: nagrania debugowe w `Documents/` są widoczne w Finderze |

## 3. Jak zbudowana jest aplikacja

Aplikacja jest napisana w **Expo / React Native** (TypeScript). Dźwięk obsługuje własny **moduł Expo** w Swifcie z dołączonym kodem C++ biblioteki ggwave.

| Warstwa | Co robi | Katalog |
|---|---|---|
| Moduł natywny `Mic` | mikrofon → 48 kHz mono → ggwave → bajty ramki; poziom głośności | `modules/mic/` |
| Audio | podpina się pod zdarzenia modułu i przekazuje ramki dalej, loguje je do pomiarów | `src/audio/` |
| Hooki | mikrofon, odbiór i stan rejonów, pozycja GPS, mapa, język | `src/hooks/` |
| `@fala/protocol` | składanie ramek, `verify()`, dekodowanie STANU, znacznik T13 | `packages/protocol/` |
| Dane | zaufane klucze, teksty alertów, typy punktów, tłumaczenia | `src/data/` |
| Komponenty | interfejs w atomic design (CLAUDE.md, rozdział 7) | `src/components/` |

```mermaid
flowchart LR
  subgraph natywny [Moduł Mic: Swift + C++]
    MIC[AVAudioEngine] --> FD[FrameDecoder: 48 kHz, ggwave]
  end
  subgraph js [JavaScript]
    L[listen] --> RS[useRegionStates]
    RS --> RCV["Receiver z @fala/protocol"]
    RCV --> RS
    RS --> UI[Ekrany: Mapa, Komunikaty, Historia]
    UM[useMicrophone] --> UI
  end
  FD -- "onFrame: bajty" --> L
  MIC -- "onLevel: dB" --> UM
  FD -- "onUndecoded" --> L
```

### Układ katalogów

```
modules/mic/
  index.ts              typy i dostęp do modułu z JS
  ios/MicModule.swift   sesja audio, AVAudioEngine, zdarzenia
  ios/FrameDecoder.swift  konwersja do 48 kHz, porcje po 1024 próbki, ggwave, opcjonalny WAV
  ios/FalaGgwave.*      most C → ggwave (tylko odbiór, tylko audible-fastest)
  ios/ggwave/           ggwave 0.4.0 (ta sama wersja co npm ggwave w encoderze)
src/
  audio/       listen() i zegar
  hooks/       useMicrophone, useRegionStates, useUserPosition, useMapTilesUrl, useLanguage
  data/        trustedKeys, alerts (słownik), points (typy i przeliczenie), strings (PL/UA/EN)
  components/  atoms, molecules, organisms, templates, screens
  theme/       kolory, styl mapy
  utils/       odległość, format czasu
assets/map/warsaw.pmtiles   mapa offline (ok. 48 MB)
```

## 4. Droga komunikatu: od dźwięku do ekranu

1. **Użytkownik naciska „Nasłuchuj”.** `useMicrophone` prosi o zgodę na mikrofon i woła `Mic.start()`.
2. **Moduł natywny słucha.** `AVAudioEngine` oddaje bufory po 4096 próbek. `FrameDecoder` konwertuje je do 48 kHz mono float32 i podaje ggwave porcje po dokładnie 1024 próbki.
3. **ggwave rozpoznaje transmisję.** Po końcu sygnału moduł wysyła `onFrame` z bajtami ramki albo `onUndecoded`, gdy transmisja była, ale się nie odczytała.
4. **`listen()` przekazuje ramkę** do `onFrame` z `useRegionStates` i loguje ją w Metro jako `[fala] frame <czas> <hex> peak=<dB>` (format czyta `tools/bench`).
5. **`Receiver.push(ramka, teraz)` z `@fala/protocol`:**
    - składa ramki z różnych powtórzeń nadania (`Assembler`, bufory 5 min, najwyżej 64),
    - po komplecie woła `verify()`,
    - dekoduje treść STAN,
    - porównuje `(czas wydania, ID wiadomości)` ze znacznikiem rejonu (SPEC „Odbiór” krok 4).
6. **Wynik trafia do reduktora stanu** (rozdział 6):
    - `state`: nowy stan rejonu zastępuje poprzedni,
    - `rejected` z `invalid` albo `unknown_sender`: neutralna informacja „odebrano niezweryfikowany komunikat”,
    - pozostałe odrzucenia (`expired`, `replayed`, `malformed`, `bad_content`, `older`, `same`) i `pending`: nic się nie dzieje.
7. **Ekran się odświeża.** Mapa pokazuje punkty i na 6 s kartę alertów, a zakładka „Komunikaty” dostaje oznaczenie nowości.

## 5. Natywny moduł mikrofonu

Kod: `modules/mic/`.

### API dla JavaScriptu

| Element | Rodzaj | Znaczenie |
|---|---|---|
| `requestPermission()` | `Promise<boolean>` | prośba o dostęp do mikrofonu |
| `start(record)` | `Promise<void>` | start nasłuchu; `record = true` zapisuje też dźwięk 48 kHz do `Documents/fala-<data>.wav` |
| `stop()` | funkcja | zatrzymuje silnik i zwalnia sesję audio |
| `onLevel` | zdarzenie `{ db }` | poziom RMS bufora w dBFS, do wskaźnika na przycisku |
| `onFrame` | zdarzenie `{ bytes }` | bajty jednej odczytanej ramki |
| `onUndecoded` | zdarzenie | ggwave usłyszał transmisję, ale jej nie odczytał |

### Ważne szczegóły

- **Sesja audio:** `playAndRecord`, tryb `default`, opcje `defaultToSpeaker` i `mixWithOthers`. Tryby `measurement`/`record` (używane przez `expo-audio`) zostawiały na iOS 27 wyciszony mikrofon, dlatego moduł jest własny (BHL-87).
- **Pełne porcje dla ggwave.** ggwave 0.4.0 psuje stan, gdy dostaje niepełną porcję próbek, i potem już nic nie odczytuje. `FrameDecoder` zbiera próbki do pełnych 1024 i dopiero wtedy woła dekoder.
- **Tylko `audible-fastest`.** Pozostałe protokoły ggwave są wyłączone przy odbiorze, tak jak w konsoli.
- **Wątki.** Bufory przychodzą na wątku audio. `FrameDecoder` chroni swój stan blokadą, a `stop()` zamyka instancję ggwave.
- **Nagrywanie** jest tylko do debugowania (`recordAudio` w `useMicrophone.ts`, domyślnie `false`). Zajmuje ok. 5,8 MB na minutę i pliki nie są usuwane.

## 6. Stan rejonów i historia

Kod: `src/hooks/useRegionStates.ts`.

Stan trzyma `useReducer`, a `Receiver` jest tworzony przy pierwszej ramce i żyje do zamknięcia aplikacji.

| Pole | Znaczenie |
|---|---|
| `regions` | aktualny stan każdego rejonu, kluczowany `(ID klucza, 6 B środka)` |
| `history` | zakończone stany: `replaced` (zastąpiony nowszym) albo `expired` (wygasł) z listą zakończonych alertów |
| `receivedAt` | czas ostatniego zweryfikowanego stanu (nagłówek „Odebrano”) |
| `unverifiedAt` | czas ostatniego niezweryfikowanego odbioru; czyszczony po 300 s albo po „Ukryj” |

- **Zastąpienie.** Nowszy stan rejonu zastępuje poprzedni w całości. Alert, którego nie ma w nowym stanie, trafia do historii jako zakończony.
- **Wygaśnięcie.** Co 15 s reduktor sprawdza `validUntil` i przenosi wygasłe stany do historii.
- **Brak zapisu na dysk.** Stan, historia i znaczniki są tylko w pamięci. Po restarcie aplikacji wszystko znika (patrz [rozdział 12](#12-ograniczenia-i-luki)).

## 7. Co widzi użytkownik

Kod: `src/components/`.

| Zakładka | Ekran | Zawartość |
|---|---|---|
| Mapa | `MapScreen` | mapa z punktami pomocy, przycisk „Nasłuchuj” ze wskaźnikiem głośności, karta alertów przez 6 s po zmianie, informacja o niezweryfikowanym odbiorze |
| Komunikaty | `MessagesScreen` | aktywne stany rejonów, najnowsze pierwsze; licznik alertów i kropka „nowe” na zakładce |
| Historia | `HistoryScreen` | zakończone alerty i wygasłe stany |

- **Karta rejonu** (`RegionAlerts`): plakietka „✓ Zweryfikowano”, etykieta „ĆWICZENIA” przy bicie ćwiczeń, „stan na HH:MM, ważny do HH:MM”, alerty w kolejności z wiadomości z kolorem tematu i nazwa nadawcy.
- **Karta punktu** (`PointCard`): typ, status i godziny, odległość i czas dojścia pieszo (80 m/min, gdy jest GPS), nadawca, przycisk „Prowadź” otwierający Apple Maps.
- **Mikrofon niedostępny** (`MicrophoneNotice`): przy braku zgody przycisk do Ustawień, przy błędzie startu informacja, że mikrofon może być zajęty, np. przez rozmowę.

Struktura komponentów:

| Poziom | Komponenty |
|---|---|
| atoms | `Button`, `DrillTag`, `Icon`, `LevelMeter`, `MicIcon`, `PointPin`, `SegmentButton`, `TabLink`, `VerificationBadge` |
| molecules | `AlertRow`, `AppHeader`, `EmptyState`, `HistoryItem`, `LanguageSwitch`, `ListenButton`, `MicrophoneNotice`, `PointCard`, `RegionAlerts`, `TabBar`, `UnverifiedNotice` |
| organisms | `ListenPanel` (mikrofon i odbiór), `PointsMap` (mapa, wybór punktu, pozycja) |
| templates | `ScreenLayout` |
| screens | `RootScreen` (zakładki, język, stan), `MapScreen`, `MessagesScreen`, `HistoryScreen` |

## 8. Zaufane klucze i reguły wyświetlania

Kod: `src/data/trustedKeys.ts`, `src/hooks/useRegionStates.ts`, `src/components/molecules/UnverifiedNotice.tsx`.

- **Lista kluczy jest w buildzie.** `keyId 0` to klucz demo sztabu z nazwą nadawcy. Klucze nie przychodzą przez dźwięk, a nowy nadawca wymaga nowego buildu.
- **Klucz testowy ze SPEC jest zablokowany.** Gdyby trafił na listę, aplikacja rzuca błąd przy starcie, bo jego część prywatna jest publiczna.
- **Treść pokazujemy tylko przy `verified`.** `Receiver` oddaje stan wyłącznie po poprawnym podpisie i nowszym znaczniku.
- **Niezweryfikowany odbiór** (`invalid`, `unknown_sender`) daje jedną neutralną kartę „Odebrano niezweryfikowany komunikat” z godziną ostatniego odbioru, bez treści i bez koloru alertu. Karta znika po 5 min albo po „Ukryj”. Pozostałe statusy nic nie pokazują (SECURITY.md, statusy i UI).
- **Czas** pochodzi z zegara telefonu. Przy zegarze przesuniętym o ponad 5 min prawdziwy komunikat dostanie `invalid` albo `expired` (THREATS, „Zegar telefonu”).

## 9. Mapa offline i pozycja

Kod: `src/components/organisms/PointsMap.tsx`, `src/hooks/useMapTilesUrl.ts`, `src/hooks/useUserPosition.ts`, `src/theme/mapStyle.ts`.

- **Mapa** to plik PMTiles z danymi OpenStreetMap (Protomaps) dla Warszawy, wycięty skryptem `tools/map/extract.sh` z tym samym obszarem co mapa konsoli. Plik jest w repozytorium i trafia do aplikacji jako zasób (`metro.config.js` dodaje rozszerzenie `pmtiles`).
- **Renderowanie:** MapLibre React Native. Styl jest własny, bez czcionek i sprite'ów, więc mapa nie ma podpisów ulic.
- **Widok startowy:** środek `52.2315, 21.032`, zoom 13,9 (zakres 10–17).
- **Punkty** liczone są ze środka rejonu i przesunięć `dx`, `dy` (`fromOffset` z protokołu). Nieznany typ punktu jest pokazywany jako „inny”.
- **Wybór punktu.** Piny MapLibre nie odbierają dotyku, dlatego pod każdym leży niewidoczne koło na warstwie mapy. Dotyk pinu wywołuje też `Map.onPress`, więc dotyk mapy przez 300 ms po wyborze jest ignorowany.
- **Pozycja:** `expo-location`, dokładność `Balanced`, aktualizacja co 20 m. Bez zgody mapa działa, a karta punktu pokazuje „brak pozycji GPS”.

## 10. Języki i słowniki

- **Języki:** polski, ukraiński, angielski (`src/data/strings.ts`), przełącznik w nagłówku. Domyślnie polski, wybór nie jest zapamiętywany.
- **Teksty alertów** (`src/data/alerts.ts`) to tłumaczenia tabeli „Kody alertów” ze SPEC. Nieznany kod daje „Nieznany komunikat, zaktualizuj aplikację”.
- **Tematy i kolory alertów** grupują kody po starszym bajcie tak jak konsola. Dla protokołu ten bajt nic nie znaczy.
- **Słownik ma trzy kopie:** SPEC, konsola i aplikacja. Nowy kod alertu trzeba dopisać we wszystkich.

## 11. Testy i pomiary

```
npm run typecheck -w @fala/decoder   # jedyna automatyczna kontrola aplikacji
```

- **Aplikacja nie ma testów jednostkowych.** Logikę odbioru (składanie, `verify()`, znacznik T13) testuje `packages/protocol` (`npm test`).
- **Tor akustyczny** mierzy `docs/bench.md`: 0% strat ramek z 1 m w ciszy, 42,5% przy rozmowie przy mikrofonie, 164 bit/s.
- **Sprawdzenie ręczne:** konsola nadaje w pętli, telefon do 1 m od głośnika, w logu Metro widać linie `[fala] frame`, a na mapie pojawia się zweryfikowany stan.
## 12. Ograniczenia i luki

- **Znacznik stanu nie jest zapisywany na dysk (THREATS T13).** SPEC („Odbiór” krok 4) i SECURITY.md wymagają, żeby znacznik i bieżący stan przeżyły restart. Dziś po restarcie aplikacji powtórka starszej, wciąż ważnej wiadomości zostanie przyjęta. W kodzie jest `TODO` w `useRegionStates.ts`.
- **Zasięg alertów i strefy nie są rysowane.** SPEC opisuje zaznaczenie obszaru alertów na mapie i oznaczenie „dotyczy Twojej okolicy”. Aplikacja tego nie robi i nie pokazuje wielokątów stref.
- **Brak obsługi przerwań audio.** Rozmowa telefoniczna albo inna aplikacja może zatrzymać silnik audio, a przycisk dalej pokaże „Słucham”.
- **Odbiór tylko na pierwszym planie.** Po zablokowaniu ekranu albo przejściu do innej aplikacji odbiór nie jest gwarantowany.
- **Jedna mapa:** tylko Warszawa. Punkty poza tym obszarem leżą na pustym tle.
- **„Prowadź”** otwiera Apple Maps, które bez internetu może nie wyznaczyć trasy.
- **Tylko iOS.** Konfiguracja Androida w `app.json` to pozostałość szablonu, a moduł `Mic` nie ma implementacji na Androida.

## 13. Słowniczek

| Pojęcie | Znaczenie |
|---|---|
| Expo / dev build | framework React Native; dev build to własny build z natywnymi modułami, w odróżnieniu od Expo Go |
| Moduł Expo | natywny kod (tu Swift) wystawiony do JavaScriptu przez `expo-modules-core` |
| ggwave | biblioteka zamieniająca bajty na dźwięk i z powrotem |
| Ramka | fragment wiadomości nadawany jednym sygnałem, do 140 B |
| Stan rejonu | alerty, strefy i punkty obowiązujące w rejonie; nowszy zastępuje starszy w całości |
| `Receiver` | klasa z `@fala/protocol`: ramki na wejściu, zweryfikowane stany na wyjściu |
| Znacznik | najnowsze `(czas wydania, ID wiadomości)` przyjęte dla rejonu; chroni przed cofnięciem stanu (T13) |
| `verified` | jedyny status, przy którym aplikacja pokazuje treść |
| PMTiles | format mapy offline zapisanej w jednym pliku |
| dBFS | poziom sygnału względem pełnej skali; 0 to maksimum |
