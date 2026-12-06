# @fala/encoder: konsola nadawcy

Aplikacja Electron (main + preload + renderer React). Zamienia stan rejonu (`RegionState`) na podpisane ramki (`buildBroadcast` z `@fala/protocol`), ramki na dźwięk ggwave `audible-fastest` i odtwarza go przez WebAudio. Działa offline: nie ma serwera ani zapytań sieciowych.

Kontrakt bajtów jest w `packages/protocol/SPEC.md`, a podpis i klucze w `packages/protocol/SECURITY.md`. Tutaj opisuję tylko to, co robi konsola.

## Uruchomienie

Z roota repo (Node 22+):

```
npm install
npm run map:warsaw -w @fala/encoder   # PMTiles do apps/encoder/resources/map (raz, wymaga sieci; poza gitem)
node tools/keys/keygen.mts            # keys/demo.key.enc (hasło ≥ 12 znaków), klucz publiczny hex na stdout
npm run dev -w @fala/encoder          # electron-vite dev
```

| Zmienna | Domyślnie | Znaczenie |
|---|---|---|
| `FALA_KEY_FILE` | `<repo>/keys/demo.key.enc` | plik klucza (zaszyfrowany hasłem, format z `keyfile.ts`) |

Klucz publiczny z `keygen` musi się zgadzać z wpisem `keyId: 0` w `apps/decoder/src/data/trustedKeys.ts`. Po wygenerowaniu nowego klucza trzeba podmienić tam hex, inaczej telefon odrzuci podpis (`invalid`).

## Architektura

```mermaid
flowchart LR
  R[renderer<br/>ConsoleState → RegionState] -- "broadcast:prepare(state)" --> M[main<br/>broadcaster → signer]
  M -- buildBroadcast --> P["@fala/protocol"]
  M -- framesToSamples --> G[ggwave WASM<br/>48 kHz f32]
  M -- "{ onAir, samples, sampleRate }" --> R
  R --> A[WebAudio<br/>useBroadcast]
```

```
src/
  main/       index.ts (okno, schemat fala://), signing.ts (IPC), signer.ts, broadcast.ts, issue.ts, mapFiles.ts
  preload/    contextBridge: window.fala
  renderer/   React; domain/ (czyste funkcje), state/, hooks/, components/ (atomic design, CLAUDE.md §7)
  audio/      ggwave.ts (ramki ↔ próbki), wav.ts, cli.ts
```

Konsola nie koduje bajtów ani nie podpisuje po swojemu. Woła tylko `@fala/protocol` (`encodeState`, `splitFrames`, `buildBroadcast`, `decryptSecretKey`).

### IPC (`preload/index.ts`, `main/signing.ts`)

| `window.fala.*` | Kanał | Zwraca |
|---|---|---|
| `keyStatus()` | `key:status` | `boolean` |
| `unlockKey(password)` | `key:unlock` | `{ ok: true } \| { ok: false, reason }` |
| `lockKey()` | `key:lock` | czyści wiadomość zapamiętaną w broadcasterze, zeruje klucz (`fill(0)`) |
| `prepareBroadcast(state)` | `broadcast:prepare` | `{ ok: true, onAir, samples: Float32Array, sampleRate } \| { ok: false, reason }` |

Każdy handler sprawdza, czy wywołanie przyszło z okna aplikacji (`BrowserWindow.fromWebContents`). Jeśli nie, zwraca `forbidden`. Klucz prywatny nie opuszcza domknięcia w `createSigner` w procesie main.

### Podpis i licznik (`main/signer.ts`, `main/issue.ts`)

- `unlock` odrzuca `TEST_KEY` ze SPEC, bo jego klucz prywatny jest publiczny.
- `unlock`, `sign` i `lock` idą przez kolejkę (`serial`), żeby dwa podpisy nie wzięły tego samego ID wiadomości.
- Stan licznika: `<userData>/issue-key0.json` = `{ messageId, issuedAt }`. Zapis idzie przez `.tmp` + `rename` **przed** zwróceniem ramek.
- `nextIssue`:
  - `messageId = (last + 1) & 0xffff`
  - `issuedAt = max(teraz obcięte do minuty, last.issuedAt)`
  - jeśli `last.issuedAt − now > CLOCK_TOLERANCE_S` (300 s), podpis jest odrzucany
  - przy mniejszym cofnięciu zegara podpis przechodzi z `clockBehind: true`
- Gdy plik licznika jest uszkodzony, podpis jest odrzucany. Licznik nie startuje od zera.
- `keyId = 0`, `validMinutes = 60`.

### Ponowne użycie podpisu (`main/broadcast.ts`)

Broadcaster pamięta ostatnią wiadomość `{ JSON.stringify(state), onAir, samples }`. Ten sam stan nie jest podpisywany ponownie, dopóki zostaje ≥ `RESIGN_BEFORE_S` (15 min) ważności (BHL-88). Powtórka gra więc identyczne bajty, a nowe ID powstaje tylko przy zmianie stanu albo kończącej się ważności. `prepare` i `forget` też idą przez kolejkę.

### Nadawanie (`renderer/src/hooks/useBroadcast.ts`)

| Tryb | Przebiegi | Odświeżanie |
|---|---|---|
| `twice` | `DEFAULT_REPEATS` = 2 | brak; zmiana stanu w trakcie nadawania nie wchodzi na antenę |
| `loop` | ∞ | `prepareBroadcast` 2 s po ostatniej zmianie stanu i co 60 s (re-sign < 15 min ważności) |

- Między przebiegami jest 0,1 s ciszy (jak między ramkami, SPEC „Nadawanie”).
- Nowa wiadomość czeka na koniec bieżącego przebiegu, więc ramki dwóch wiadomości się nie mieszają.
- Zablokowanie klucza zatrzymuje odtwarzanie.

### Czas nadania (`renderer/src/domain/airtime.ts`)

`seconds = 0,9 · ramki + 0,033 · bajty_w_eterze + 0,1 · (ramki − 1)`

Stałe pochodzą z pomiaru ggwave, a nie z protokołu. Bench (`docs/bench.md`) dał 368 B w 15,3 s, czyli zgodnie ze wzorem, i 164 bit/s netto. Przykłady na jeden przebieg: 3 punkty to 79 B i 1 ramka (3,6 s), 20 punktów to 181 B i 2 ramki (8,1 s).

`DEFAULT_REPEATS = 2` wynika z założenia SPEC o ok. 6% strat na ramkę, przy którym dwie pętle dają ≥ 99% odbioru. Zmierzone straty: 0% w ciszy z 1 m, 42,5% przy mowie tuż przy mikrofonie.

### Stan w rendererze

- `ConsoleDraft` jest w `localStorage['fala.v3.draft']`.
- `parseDraft` (`domain/draft.ts`) sanityzuje go przy starcie. Usuwa nieznane kody alertów i duplikaty, przycina do `MAX_ALERTS`, odrzuca niepoprawne punkty i ucina listę punktów tam, gdzie stan przestaje mieścić się w 15 ramkach (`fitsOnAir`). Bez tego `encodeState` rzuciłby wyjątek w czasie renderu.
- Rejon jest stały: `DEMO_CENTER` = (52.2297, 21.0122) po `quantizeCenter`. Promienie alertów to `ALERT_RADII` (R = 0, 13, 25, 50, 127), a zasięg mapy `MAP_BBOX` (`domain/region.ts`).
- Słownik alertów (`domain/alerts.ts`) jest kopią tabeli ze SPEC. Docelowo powinien trafić do `packages/protocol`.
- Punkty (`domain/points.ts`):
  - położenie kwantowane do 10 m, ±20 km od środka
  - godziny tylko pełne i połówki; kwadranse są odrzucane, a nie zaokrąglane
  - pola tylko dla konsoli (np. nazwa) `toRegionState` usuwa przed wysłaniem do main, więc nie trafiają do eteru

### Mapa (`main/mapFiles.ts`)

- PMTiles (Protomaps, OSM) z `resources/map` (w buildzie z `process.resourcesPath/map`).
- Serwuje je uprzywilejowany schemat `fala://`:
  - obsługuje `Range`: 206, sufiks `bytes=-N`, 416 poza zakresem
  - ścieżkę wychodzącą poza katalog odrzuca z 403
- Bbox jest ten sam co w `tools/map/fetch-map.mjs`.

### Okno (`main/index.ts`)

- `contextIsolation: true`, `sandbox: true`.
- `will-navigate` jest blokowane. `window.open` jest zawsze odrzucane, a adresy `https:` otwiera przeglądarka systemowa.
- CSP jest ustawione w `renderer/index.html`.

## Testy

```
npm test -w @fala/encoder   # vitest
npm run typecheck           # wszystkie paczki
```

| Plik | Co sprawdza |
|---|---|
| `main/signer.test.ts` | podpis weryfikowalny kluczem demo, złe hasło, brak pliku, licznik po restarcie, zegar cofnięty > 300 s, równoległe podpisy, uszkodzony licznik, odrzucenie `TEST_KEY`, `lock` |
| `main/issue.test.ts` | start od ID 0, zawinięcie u16, `issuedAt` się nie cofa, granica dokładnie 300 s, `parseIssueRecord` |
| `main/broadcast.test.ts` | dźwięk dekoduje się do ramek, które przechodzą `verify`; brak ponownego podpisu tego samego stanu; ponowny podpis < 15 min ważności; równoległe `prepare`; `forget` |
| `audio/audio.test.ts` | wektor 3: ramki → WAV → ramki bit w bit; pętla słyszalna w każdym przebiegu; czas zgodny ze wzorem SPEC; odrzucenie ramek > 140 B |
| `domain/airtime.test.ts` | `estimate` zgodny z tabelą czasów w SPEC; 12 punktów w 1 ramce, 13 w 2 |
| `domain/draft.test.ts` | sanityzacja szkicu, ucięcie przed przekroczeniem 15 ramek |
| `domain/points.test.ts` | kwantyzacja 10 m, limit 20 km, godziny, `toRegionState` bez pól konsoli |
| `domain/alerts.test.ts` | grupowanie słownika |

Testy nie dotykają głośnika. Pomiar w powietrzu jest w `docs/bench.md` (BHL-90).

## CLI (`audio/cli.ts`)

```
npm run audio -w @fala/encoder -- wav <out.wav> <ramka-hex>...   # jeden przebieg do WAV
npm run audio -w @fala/encoder -- play <ramka-hex>...            # pętla na głośniku przez afplay (tylko macOS)
npm run audio -w @fala/encoder -- decode <in.wav>                # ramki odczytane z nagrania (hex)
```

## Błędy zwracane przez main

| `reason` | Przyczyna |
|---|---|
| `Brak pliku klucza: …` | brak `FALA_KEY_FILE` / `keys/demo.key.enc` |
| `Złe hasło albo uszkodzony plik klucza…` | `decryptSecretKey` rzucił wyjątek |
| `To publiczny klucz testowy ze SPEC…` | odblokowano `TEST_KEY` |
| `Klucz jest zablokowany…` | `sign` bez `unlock` |
| `Zapisany licznik wiadomości jest uszkodzony…` | `issue-key0.json` nie przechodzi `parseIssueRecord` |
| `Zegar komputera jest N min za…` | cofnięcie zegara > 300 s względem ostatniego `issuedAt` |
| `Stanu rejonu nie da się zakodować…` | `buildBroadcast` rzucił wyjątek (np. > 15 ramek) |
| `Nie da się zapisać licznika…` | błąd zapisu w `userData` |

## Ograniczenia

- Jeden rejon (`DEMO_CENTER`) i jeden klucz (`keyId = 0`). Jeden klucz może podpisywać tylko w jednej konsoli, bo licznik jest lokalny.
- Strefy (`zones`) są w protokole, ale UI ich nie rysuje.
- Ekran Historia jest pusty. Nie ma instalatora: jest `build`, ale nie ma paczkowania.
- Kanał jest jednokierunkowy, nie ma potwierdzeń odbioru.
