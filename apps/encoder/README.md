# Fala Konsola (`@fala/encoder`)

Dokumentacja techniczna aplikacji nadawcy. Jest dla osób, które rozwijają konsolę albo chcą zrozumieć, jak działa w środku.

## Spis treści

1. [W skrócie](#1-w-skrócie)
2. [Uruchomienie](#2-uruchomienie)
3. [Jak zbudowana jest aplikacja](#3-jak-zbudowana-jest-aplikacja)
4. [Droga komunikatu: od kliknięcia do dźwięku](#4-droga-komunikatu-od-kliknięcia-do-dźwięku)
5. [Klucz i podpis](#5-klucz-i-podpis)
6. [Nadawanie](#6-nadawanie)
7. [Dane operatora i rejon](#7-dane-operatora-i-rejon)
8. [Mapa offline](#8-mapa-offline)
9. [Zabezpieczenia okna](#9-zabezpieczenia-okna)
10. [Testy](#10-testy)
11. [Narzędzie wiersza poleceń](#11-narzędzie-wiersza-poleceń)
12. [Komunikaty błędów](#12-komunikaty-błędów)
13. [Ograniczenia i plany](#13-ograniczenia-i-plany)
14. [Słowniczek](#14-słowniczek)

## 1. W skrócie

Konsola to aplikacja na laptopa dla sztabu kryzysowego. Operator wybiera komunikaty ze słownika i zaznacza na mapie punkty pomocy. Konsola składa z tego **stan rejonu**, podpisuje go kluczem sztabu, dzieli na **ramki** i zamienia je w dźwięk. Telefon z aplikacją Fala odbiera ten dźwięk mikrofonem, sprawdza podpis i pokazuje komunikaty.

Najważniejsze założenia:

- **Pełny offline.** Konsola nie ma serwera i nie wysyła nic do sieci. Mapa, podpis i generowanie dźwięku działają lokalnie.
- **Logika protokołu jest w jednym miejscu.** Układ bajtów i kryptografię realizuje `packages/protocol`, a konsola tylko z niego korzysta. Kontrakt opisuje `packages/protocol/SPEC.md`, a decyzje bezpieczeństwa `packages/protocol/SECURITY.md`.
- **Klucz prywatny nigdy nie trafia do interfejsu.** Podpisuje wyłącznie proces główny aplikacji (patrz [rozdział 3](#3-jak-zbudowana-jest-aplikacja)).

## 2. Uruchomienie

Wymagania: Node 22+. Polecenia uruchamia się z katalogu głównego repozytorium.

```
npm install                           # zależności całego monorepo
npm run map:warsaw -w @fala/encoder   # pobranie mapy offline (raz, wymaga internetu)
node tools/keys/keygen.mts            # wygenerowanie klucza sztabu (raz, hasło min. 12 znaków)
npm run dev -w @fala/encoder          # start konsoli w trybie deweloperskim
```

- **Mapa** trafia do `apps/encoder/resources/map/` i nie jest w gicie.
- **Klucz** trafia do `keys/demo.key.enc`, zaszyfrowany hasłem. `keygen` wypisuje też klucz publiczny w formacie hex.
- **Aplikacja mobilna** ma klucz publiczny sztabu wpisany w `apps/decoder/src/data/trustedKeys.ts` (`keyId: 0`). Po wygenerowaniu nowego klucza trzeba tam podmienić wartość, inaczej telefon odrzuci każdy podpis.

| Zmienna środowiskowa | Domyślna wartość | Znaczenie |
|---|---|---|
| `FALA_KEY_FILE` | `<repo>/keys/demo.key.enc` | ścieżka do zaszyfrowanego pliku klucza |

## 3. Jak zbudowana jest aplikacja

Konsola jest napisana w **Electronie**, czyli frameworku do aplikacji desktopowych zbudowanych z technologii webowych. Aplikacja Electron składa się z dwóch rodzajów procesów, które celowo mają różne uprawnienia:

| Część | Co to jest | Co robi w konsoli | Katalog |
|---|---|---|---|
| **Proces główny** (*main*) | proces Node.js z dostępem do dysku i systemu | trzyma klucz, podpisuje, generuje dźwięk, serwuje mapę | `src/main/` |
| **Renderer** | okno aplikacji, czyli strona React | interfejs operatora, odtwarzanie dźwięku | `src/renderer/` |
| **Preload** | mały skrypt uruchamiany w oknie przed interfejsem | udostępnia oknu 4 ściśle określone funkcje procesu głównego | `src/preload/` |

Okno nie ma dostępu do dysku ani do klucza. Kiedy potrzebuje coś podpisać, wysyła wiadomość do procesu głównego i czeka na odpowiedź. Ten mechanizm to **IPC** (*inter-process communication*, komunikacja między procesami). Dzięki takiemu podziałowi nawet błąd w interfejsie nie daje dostępu do klucza.

```mermaid
flowchart LR
  subgraph okno [Renderer: okno aplikacji]
    UI[Interfejs operatora] --> HB[useBroadcast]
    HB --> WA[Odtwarzanie dźwięku]
  end
  subgraph glowny [Proces główny]
    B[Broadcaster] --> S[Signer: klucz i podpis]
    S --> PR["@fala/protocol"]
    B --> GG[ggwave: ramki na dźwięk]
  end
  HB -- "IPC: przygotuj nadanie" --> B
  B -- "IPC: dźwięk i podsumowanie" --> HB
```

### Funkcje dostępne dla okna

Preload wystawia w oknie obiekt `window.fala` i tylko przez niego okno rozmawia z procesem głównym:

| Funkcja | Kanał IPC | Odpowiedź |
|---|---|---|
| `keyStatus()` | `key:status` | czy klucz jest odblokowany |
| `unlockKey(password)` | `key:unlock` | sukces albo powód odmowy |
| `lockKey()` | `key:lock` | blokuje klucz i czyści pamięć podręczną nadania |
| `prepareBroadcast(state, validMinutes)` | `broadcast:prepare` | gotowy dźwięk (`Float32Array`, 48 kHz) z podsumowaniem albo powód odmowy |

Proces główny obsługuje tylko wywołania z własnego okna aplikacji. Każde inne dostaje odpowiedź `forbidden`.

### Układ katalogów

```
src/
  main/       proces główny: okno, IPC, klucz, podpis, licznik wiadomości, mapa
  preload/    most między oknem a procesem głównym
  renderer/   interfejs React
    domain/   czyste funkcje: punkty, alerty, rejon, szacowanie czasu nadania
    state/    stan aplikacji (szkic operatora, nadawanie)
    hooks/    logika nadawania i odblokowania klucza
    components/  komponenty w atomic design (CLAUDE.md, rozdział 7)
  audio/      ggwave: ramki na dźwięk i z powrotem, pliki WAV, CLI
```

## 4. Droga komunikatu: od kliknięcia do dźwięku

1. **Operator edytuje szkic.** Interfejs trzyma komunikaty, zasięg, tryb ćwiczeń i punkty jako `ConsoleDraft`.
2. **Szkic staje się stanem rejonu.** Funkcja `toRegionState` usuwa pola potrzebne tylko konsoli (np. nazwę punktu) i zostawia `RegionState`, czyli dokładnie to, co poleci w eterze.
3. **Okno prosi o nadanie.** `prepareBroadcast(state)` przekazuje stan przez IPC do procesu głównego.
4. **Proces główny podpisuje.** `buildBroadcast` z `@fala/protocol` koduje stan, dokleja 53-bajtową stopkę z podpisem i dzieli wynik na ramki (do 140 B każda, najwyżej 15 ramek).
5. **Ramki stają się dźwiękiem.** `framesToSamples` zamienia każdą ramkę na jeden sygnał ggwave w trybie `audible-fastest` (słyszalny, najszybszy), z 0,1 s ciszy między ramkami.
6. **Okno odtwarza dźwięk** przez WebAudio, raz albo w pętli (patrz [rozdział 6](#6-nadawanie)).

## 5. Klucz i podpis

Kod: `src/main/signer.ts`, `src/main/issue.ts`, `src/main/signing.ts`.

**Odblokowanie.** Klucz jest zapisany na dysku w postaci zaszyfrowanej hasłem. Po podaniu hasła proces główny odszyfrowuje go i trzyma wyłącznie w pamięci. Zablokowanie nadpisuje bajty klucza zerami. Konsola odmawia odblokowania klucza testowego ze `SPEC.md`, bo jego część prywatna jest publiczna i każdy mógłby nim podpisać fałszywy komunikat.

**Numer wiadomości.** Każda nowa wiadomość dostaje kolejny 16-bitowy numer. Telefon rozpoznaje po nim powtórki, więc ten sam numer nie może trafić do dwóch różnych wiadomości:

- Numer i czas wydania ostatniej wiadomości są zapisywane w `<katalog danych aplikacji>/issue-key0.json`, **zanim** ramki trafią do okna. Nawet awaria w trakcie nadawania nie spowoduje ponownego użycia numeru.
- Zapis jest atomowy: najpierw plik tymczasowy, potem podmiana.
- Podpisy wykonują się jeden po drugim, w kolejce. Dwa równoczesne żądania nie dostaną tego samego numeru.
- Po 65 535 licznik wraca do 0.
- Jeśli plik licznika jest uszkodzony, konsola odmawia podpisu zamiast zaczynać od zera.

**Czas wydania** jest zaokrąglany w dół do pełnej minuty i nigdy się nie cofa. Jeśli zegar komputera jest więcej niż 300 s za ostatnią podpisaną wiadomością, konsola odmawia podpisu, bo telefony i tak odrzuciłyby taki komunikat. Przy mniejszym cofnięciu podpisuje i ostrzega operatora.

**Parametry podpisu:** `keyId = 0`, ważność do wyboru tylko w zakładce „Komunikaty”, pod listą komunikatów: 30 min albo 1 h (domyślnie) (BHL-107). Proces główny przyjmuje tylko te dwie wartości i odrzuca każdą inną, która przyjdzie z okna. Krócej niż 30 min się nie da, bo SPEC każe podpisać nową wiadomość, gdy zostaje < 15 min ważności. Dłużej niż 1 h nie dajemy, bo dłuższa ważność to dłuższe okno, w którym stare, wciąż ważne nagranie może oszukać telefon, który nie słyszał nowszego stanu (THREATS T13). Zmiana ważności działa od następnej podpisanej wiadomości.

## 6. Nadawanie

Kod: `src/main/broadcast.ts`, `src/renderer/src/hooks/useBroadcast.ts`, `src/renderer/src/domain/airtime.ts`.

### Tryby

| Tryb | Liczba przebiegów | Zachowanie przy zmianie stanu |
|---|---|---|
| **Nadaj 2×** | 2 | zmiana w trakcie nadawania nie trafia do eteru; trzeba nadać ponownie |
| **Nadawaj w pętli** | do zatrzymania | nowy stan trafia do eteru 2 s po ostatniej edycji |

**Przebieg** to jednokrotne odtworzenie wszystkich ramek wiadomości. Między przebiegami jest 0,1 s ciszy. Nowa wiadomość zaczyna grać dopiero po zakończeniu bieżącego przebiegu, więc ramki dwóch wiadomości nigdy się nie mieszają.

### Ponowne użycie podpisu

Proces główny pamięta ostatnio podpisaną wiadomość. Jeśli stan się nie zmienił, a do końca ważności zostało co najmniej 15 minut, oddaje ten sam dźwięk bez ponownego podpisu. Powtórki mają więc identyczne bajty, a nowy numer wiadomości powstaje tylko wtedy, gdy jest naprawdę potrzebny. W trybie pętli okno co 60 s pyta, czy wiadomość wymaga odświeżenia. Gdy ważność się kończy, proces główny podpisuje ją od nowa.

### Czas nadania

Konsola szacuje czas nadania na bieżąco wzorem:

```
czas = 0,9 s × liczba ramek + 0,033 s × liczba bajtów w eterze + 0,1 s × (liczba ramek − 1)
```

Stałe pochodzą z pomiaru, a nie z protokołu. Pomiar w `docs/bench.md` potwierdził wzór (368 B w 15,3 s) i dał przepływność 164 bit/s.

| Zawartość | Rozmiar z podpisem | Ramki | Jeden przebieg | Dwa przebiegi |
|---|---|---|---|---|
| 3 punkty | 79 B | 1 | 3,6 s | 7,3 s |
| 20 punktów | 181 B | 2 | 8,1 s | ok. 16 s |

**Dlaczego dwa przebiegi.** Telefon składa wiadomość z ramek pochodzących z różnych przebiegów. `SPEC.md` zakłada ok. 6% zgubionych ramek, a przy takiej stracie dwa przebiegi dają co najmniej 99% szans na odbiór. W pomiarze straty wyniosły 0% w ciszy z 1 m i 42,5% przy rozmowie tuż przy mikrofonie telefonu. W hałasie lepiej więc nadawać w pętli.

## 7. Dane operatora i rejon

Kod: `src/renderer/src/domain/`, `src/renderer/src/state/`.

- **Zapis szkicu.** Wszystko, co ustawi operator, jest zapisywane w `localStorage` (klucz `fala.v3.draft`) i wraca po ponownym uruchomieniu.
- **Kontrola zapisanych danych.** Przy starcie `parseDraft` sprawdza szkic i odrzuca to, czego protokół nie zakoduje: nieznane i powtórzone kody alertów, nadmiarowe alerty (ponad 15), uszkodzone punkty oraz punkty, przez które stan nie zmieściłby się w 15 ramkach.
- **Rejon.** Na razie jest jeden i stały: Warszawa, środek (52.2297, 21.0122). Telefon rozróżnia rejony po środku, więc nie może się on zmieniać między wiadomościami.
- **Zasięg alertów:** 20 km, 52 km, 100 km, 200 km albo cała Polska (`ALERT_RADII` w `domain/region.ts`).
- **Słownik komunikatów** (`domain/alerts.ts`) jest kopią tabeli ze `SPEC.md`. Docelowo powinien trafić do `packages/protocol`, wspólnego z aplikacją mobilną.
- **Punkty pomocy** (`domain/points.ts`):
  - położenie zaokrąglane do 10 m, w promieniu 20 km od środka rejonu
  - godziny tylko pełne i połówki (kwadranse są odrzucane z komunikatem, nie zaokrąglane)
  - nazwa punktu zostaje w konsoli i nie trafia do eteru

## 8. Mapa offline

Kod: `src/main/mapFiles.ts`.

Mapa to jeden plik w formacie **PMTiles** (dane OpenStreetMap w stylu Protomaps). Okno nie czyta plików bezpośrednio, więc proces główny udostępnia mapę pod własnym adresem `fala://`, działającym jak mały lokalny serwer plików bez sieci:

- odpowiada fragmentami pliku (nagłówek HTTP `Range`), bo tak czyta mapę biblioteka PMTiles
- odrzuca ścieżki wychodzące poza katalog mapy (403) i zakresy spoza pliku (416)

Obszar mapy jest ten sam co w aplikacji mobilnej (`tools/map/fetch-map.mjs`).

## 9. Zabezpieczenia okna

Kod: `src/main/index.ts`, `src/renderer/index.html`.

- **Izolacja kontekstu i piaskownica** (`contextIsolation`, `sandbox`). Kod interfejsu nie ma dostępu do Node.js ani do systemu.
- **Brak nawigacji.** Okno nie może przejść pod inny adres. Próby otwarcia nowego okna są blokowane, a linki `https:` otwiera przeglądarka systemowa.
- **Content Security Policy** w `index.html` ogranicza źródła skryptów i zasobów.

## 10. Testy

```
npm test -w @fala/encoder   # testy konsoli (vitest)
npm run typecheck           # sprawdzenie typów wszystkich paczek
```

| Plik | Zakres |
|---|---|
| `main/signer.test.ts` | podpis zgodny z kluczem demo, każda dozwolona ważność i odrzucenie innej, złe hasło, brak pliku, licznik po restarcie, cofnięty zegar, równoległe podpisy, uszkodzony licznik, odrzucenie klucza testowego, blokada |
| `main/issue.test.ts` | numeracja od 0, przejście licznika przez 65 535, czas wydania bez cofania, granica 300 s |
| `main/broadcast.test.ts` | dźwięk dekoduje się do poprawnie podpisanych ramek, brak ponownego podpisu tego samego stanu, ponowny podpis przed końcem ważności (także dla 30 min), nowa ważność dopiero od następnego podpisu, równoległe żądania |
| `audio/audio.test.ts` | ramki → WAV → ramki bez zmian bitu, pętla słyszalna w każdym przebiegu, czas zgodny ze wzorem, odrzucenie ramek ponad 140 B |
| `domain/airtime.test.ts` | szacunek zgodny z tabelą czasów w `SPEC.md`, 12 punktów w 1 ramce, 13 w 2 |
| `domain/draft.test.ts` | kontrola zapisanego szkicu |
| `domain/points.test.ts` | zaokrąglanie położenia, limit 20 km, godziny, usuwanie pól konsoli |
| `domain/alerts.test.ts` | grupowanie słownika komunikatów |

Testy obejmują cały tor bez głośnika: stan → podpis → dźwięk → dekodowanie → weryfikacja. Odbiór przez powietrze mierzy osobno `docs/bench.md`.

## 11. Narzędzie wiersza poleceń

Do pracy z dźwiękiem bez uruchamiania konsoli:

```
npm run audio -w @fala/encoder -- wav <plik.wav> <ramka-hex>...   # zapis jednego przebiegu do pliku WAV
npm run audio -w @fala/encoder -- play <ramka-hex>...             # odtwarzanie w pętli (tylko macOS)
npm run audio -w @fala/encoder -- decode <plik.wav>               # odczyt ramek z nagrania
```

## 12. Komunikaty błędów

Przy odmowie proces główny zwraca do okna `{ ok: false, reason }`, a konsola pokazuje `reason` operatorowi:

| Komunikat | Przyczyna | Co zrobić |
|---|---|---|
| „Brak pliku klucza” | nie ma pliku z `FALA_KEY_FILE` ani `keys/demo.key.enc` | uruchomić `keygen` albo ustawić ścieżkę |
| „Złe hasło albo uszkodzony plik klucza” | nie udało się odszyfrować klucza | podać poprawne hasło |
| „To publiczny klucz testowy ze SPEC” | odblokowano klucz testowy | użyć klucza z `keygen` |
| „Klucz jest zablokowany” | próba nadania bez odblokowania | odblokować klucz |
| „Zapisany licznik wiadomości jest uszkodzony” | plik `issue-key0.json` ma złą zawartość | naprawić albo świadomie usunąć plik |
| „Zegar komputera jest N min za…” | zegar cofnięty o ponad 300 s | poprawić zegar |
| „Stanu rejonu nie da się zakodować” | np. stan nie mieści się w 15 ramkach | usunąć część punktów lub komunikatów |
| „Nie da się zapisać licznika” | błąd zapisu na dysku | sprawdzić uprawnienia i wolne miejsce |

## 13. Ograniczenia i plany

- **Jeden rejon i jeden klucz.** Licznik wiadomości jest lokalny, więc jednym kluczem może podpisywać tylko jedna konsola.
- **Strefy** (np. obszar zalewowy) protokół już obsługuje, ale konsola jeszcze ich nie rysuje.
- **Historia nadań** nie jest zaimplementowana.
- **Brak instalatora.** Konsolę uruchamia się z repozytorium.
- **Kanał jednokierunkowy.** Konsola nie wie, czy ktoś odebrał komunikat.

W przyszłości planujemy dodać:

- **Jasny motyw.** Dziś konsola ma tylko ciemny motyw. Planujemy przełącznik motywu jasnego, przydatny np. w jasno oświetlonym pomieszczeniu sztabu. Kolory pochodzą z design tokenów (`packages/tokens`, wczytywane przez `renderer/src/styles/applyTokens.ts`), więc jasny motyw to głównie drugi zestaw tokenów i przełącznik w interfejsie. Osobno trzeba przygotować jasną wersję stylu mapy (`renderer/src/map/style.ts`, `styles/map.css`), bo ma własne kolory zapisane na stałe.

## 14. Słowniczek

| Pojęcie | Znaczenie |
|---|---|
| Electron | framework do aplikacji desktopowych z technologii webowych (HTML, JS, React) |
| Proces główny (main) | część aplikacji z dostępem do dysku i systemu; w konsoli trzyma klucz i podpisuje |
| Renderer | okno aplikacji, czyli interfejs React; bez dostępu do dysku i klucza |
| Preload | skrypt, który udostępnia oknu wybrane funkcje procesu głównego |
| IPC | komunikacja między procesami: okno wysyła żądanie, proces główny odpowiada |
| ggwave | biblioteka zamieniająca bajty na dźwięk i z powrotem |
| Ramka | fragment wiadomości nadawany jednym sygnałem, do 140 B |
| Przebieg | jednokrotne odtworzenie wszystkich ramek wiadomości |
| Stan rejonu | komplet tego, co obowiązuje w rejonie: komunikaty, zasięg, tryb ćwiczeń, punkty |
| Stopka | 53 bajty na końcu wiadomości: ID klucza, czas wydania, ważność, podpis BLS12-381 |
| Numer wiadomości | kolejny 16-bitowy numer, po którym telefon rozpoznaje powtórki |
| Ważność | czas, przez jaki telefon uznaje wiadomość za aktualną (w konsoli 30 min albo 1 h) |
| PMTiles | format mapy offline zapisanej w jednym pliku |
| WebAudio | interfejs przeglądarki do odtwarzania dźwięku |
