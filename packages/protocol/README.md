# `@fala/protocol`: kodek

Dokumentacja dla deweloperów części kodekowej: jak z kodu zrobić ramki do nadania i jak z ramek z mikrofonu dostać zweryfikowany stan rejonu.

- **Układ bajtów** jest w [`SPEC.md`](SPEC.md) (kontrakt) i tutaj się go nie powtarza. Rozdziały SPEC są przywoływane w cudzysłowie, np. SPEC „Odbiór”.
- **Podpis, klucze, statusy `verify()`**: [`SECURITY.md`](SECURITY.md) i [`THREATS.md`](THREATS.md) (część bezpieczeństwa).
- **Ramki → dźwięk (ggwave)**: [`apps/encoder/README.md`](../../apps/encoder/README.md).

Pakiet jest czystym TypeScriptem bez zależności od Node, React Native i audio (jedyna zależność: `@noble/curves`). Importujesz z `@fala/protocol`; wektory testowe ze SPEC są osobno w `@fala/protocol/testing`.

## 1. Moduły

| Plik | Co robi | Najważniejsze eksporty |
|---|---|---|
| `geo.ts` | środek rejonu (6 B), przesunięcia dx/dy w metrach, odległość, zasięg alertów | `encodeCenter`, `decodeCenter`, `quantizeCenter`, `toOffset`, `fromOffset`, `distanceKm`, `alertRadiusKm`, `isWithinAlertRadius` |
| `content.ts` | treść typu 1 (STAN rejonu) ↔ bajty | `RegionState`, `DecodedRegionState`, `encodeState`, `decodeState` |
| `frame.ts` | cięcie wiadomości na ramki i parsowanie jednej ramki | `splitFrames`, `parseFrame`, `FRAME_DATA_MAX`, `MAX_FRAMES` |
| `broadcast.ts` | stan → podpisane ramki, jednym wywołaniem | `buildBroadcast` |
| `assembler.ts` | składanie ramek z różnych powtórzeń pętli | `Assembler` |
| `receiver.ts` | ramki → `verify()` → treść → znacznik; cały odbiór | `Receiver`, `ReceiveResult`, `compareToMarker`, `regionKey` |
| `hex.ts` | hex ↔ bajty (logi, wektory) | `toHex`, `fromHex` |
| `auth.ts`, `keyfile.ts` | podpis BLS, `verify()`, plik klucza (część bezpieczeństwa) | `sign`, `verify`, `FOOTER_LEN`, `encryptSecretKey`, `decryptSecretKey` |

Zależności między modułami idą w jedną stronę: `geo` ← `content` ← `broadcast` / `receiver`, `frame` ← `assembler` ← `receiver`, a `auth` wołają tylko `broadcast` i `receiver`.

## 2. Nadawanie

```ts
import { buildBroadcast, quantizeCenter, toOffset, type RegionState } from '@fala/protocol';

const center = quantizeCenter({ lat: 52.2297, lon: 21.0122 });
const state: RegionState = {
  center,
  drill: false,
  alertRadius: 0,                 // 0 → 20 km, 1..127 → R · 4 km
  alerts: [0x0401],
  zones: [],
  points: [{ type: 1, ...toOffset(center, { lat: 52.23, lon: 21.01 }), status: 'open', hours: 'allDay' }],
};
const frames = buildBroadcast(state, messageId, { keyId, issuedAt, validMinutes: 60 }, secretKey);
// frames: Uint8Array[], każda ≤ 140 B, jedna ramka = jedna transmisja ggwave
```

`buildBroadcast` to `encodeState` → `sign` → `splitFrames`. Ramki nadaje się w pętli z identycznymi bajtami, dopóki stan się nie zmieni (SPEC „Nadawanie”).

Czego kodek **nie** robi po stronie nadawcy, bo to stan encodera:
- `messageId` z trwałego licznika na klucz, `issuedAt`, który się nie cofa, i decyzja o ponownym podpisie: `apps/encoder/src/main/signer.ts`, `issue.ts`.
- Szacowanie czasu nadania: `apps/encoder` liczy liczbę ramek przez `splitFrames` na buforze o długości `treść + FOOTER_LEN`, bez podpisywania.

**Pozycje zawsze licz od `quantizeCenter(...)`.** Środek leci w eterze z dokładnością do ok. 1–2 m. Jeśli encoder policzy dx/dy od surowego środka, a decoder od zaokrąglonego, punkty przesuną się o tę różnicę. `toOffset`/`fromOffset` to umowne rzutowanie (równoodległościowe lokalne), a nie geodezja: ważne, że obie strony liczą tak samo.

## 3. Odbiór

```ts
import { Receiver } from '@fala/protocol';

const receiver = new Receiver({ trustedKeys, markers, seen });   // jeden na cały czas słuchania
const result = receiver.push(frameBytes, Math.floor(Date.now() / 1000));
```

`push` przyjmuje każdą ramkę z mikrofonu, także śmieci, i **nigdy nie rzuca**. Zwraca jedno z:

| `kind` | Kiedy | Co robi aplikacja |
|---|---|---|
| `pending` | ramka zapisana w buforze, wiadomość jeszcze niepełna; **także ramka odrzucona** przez `parseFrame` | nic |
| `state` | wiadomość pełna, `verified`, treść poprawna i nowsza od znacznika | pokazuje `received.state`, zapisuje trwale stan i znacznik |
| `rejected` | patrz `status` niżej | nie pokazuje treści |

Statusy `rejected`:
- z `verify()`: `invalid`, `unknown_sender`, `expired`, `malformed`, `replayed` (znaczenie: `SECURITY.md`);
- `bad_content`: podpis dobry, ale treść nie parsuje się (`decodeState` zwrócił `undefined`); znacznik bez zmian;
- `same`: ta sama wiadomość co znacznik (np. po restarcie aplikacji, gdy `seen` jest pusty);
- `older`: starsza od znacznika, czyli możliwe cofnięcie stanu (THREATS T13).

**`replayed` to normalny przypadek, nie atak.** Encoder nadaje w pętli, więc każde kolejne powtórzenie znów składa tę samą wiadomość. Pierwsze daje `state`, następne `replayed`.

Co dzieje się w środku `push` (SPEC „Odbiór”, kroki 1–4):
1. `parseFrame` sprawdza długość, wersję, typ i numerację (powody: `FrameReject` w `frame.ts`).
2. `Assembler` trzyma bufor na klucz `(wersja|typ, ID wiadomości, liczba ramek)`, nowszy kawałek nadpisuje starszy. Ramki mogą przyjść w dowolnej kolejności i z różnych powtórzeń. Bufor bez nowej ramki przez `BUFFER_TTL_S` (300 s) znika, a buforów jest najwyżej `MAX_BUFFERS` (64); przy 65. wypada ten, który najdłużej nie dostał ramki.
3. Pełny bufor jest sklejany i usuwany, wynik idzie do `verify()`.
4. Po `verified`: `decodeState`, potem `compareToMarker` dla `regionKey(keyId, regionId)`, gdzie `regionId` to hex 6 bajtów środka.

Numery ramek nie są podpisane. Podmieniony numer daje najwyżej złe sklejenie, które `verify()` odrzuci jako `invalid` (THREATS T9).

### Co musi zrobić aplikacja

`Receiver` trzyma wszystko w pamięci. Aplikacja odpowiada za:
- **Trwały zapis `markers` razem ze stanem, w jednym zapisie**, i przekazanie ich do konstruktora po restarcie. Bez tego po restarcie telefon przyjmie starszą, wciąż ważną wiadomość (T13). `seen` nie musi przeżyć restartu: od tego jest wynik `same`.
- **Wygaszanie stanu** po `received.validUntil` (SPEC „Odbiór” krok 5). `Receiver` tego nie robi, a znacznik po wygaśnięciu zostaje.
- **Jeden `Receiver`** na cały czas słuchania. Nowa instancja gubi bufory i niedokończone wiadomości.

## 4. Błędy

Dwie zasady, celowo różne:
- **Nadawca dostaje wyjątek.** `encodeState`, `encodeCenter`, `splitFrames` i `buildBroadcast` rzucają `RangeError`, gdy dane nie mieszczą się w formacie (np. punkt dalej niż ±20 km, 16 alertów, powtórzony kod alertu, strefa z 2 narożnikami, wiadomość ponad 15 ramek). Encoder ma to pokazać operatorowi, zanim cokolwiek nada.
- **Odbiorca nigdy nie dostaje wyjątku.** `parseFrame`, `decodeState`, `Assembler.push`, `verify()` i `Receiver.push` na śmieciowe bajty zwracają status albo `undefined`.

## 5. Limity

| Stała | Wartość | Plik |
|---|---|---|
| `FRAME_HEADER_LEN` / `FRAME_DATA_MAX` / `FRAME_MAX` | 4 / 136 / 140 B | `frame.ts` |
| `MAX_FRAMES` | 15 ramek na wiadomość | `frame.ts` |
| `FOOTER_LEN` | 53 B (stopka z podpisem) | `auth.ts` |
| `MIN_CONTENT_LEN` | 8 B (środek + flagi + liczniki) | `content.ts` |
| `MAX_ALERTS` / `MAX_ZONES` | 15 / 15 | `content.ts` |
| `MIN_VERTICES` / `MAX_VERTICES` | 3 / 255 narożników strefy | `content.ts` |
| `POINT_LEN` | 6 B na punkt | `content.ts` |
| `OFFSET_UNIT_M`, `OFFSET_MIN..OFFSET_MAX` | 10 m, −2048..2047 (ok. ±20 km od środka) | `geo.ts` |
| `DEFAULT_ALERT_RADIUS_KM` / `ALERT_RADIUS_UNIT_KM` | 20 km / 4 km | `geo.ts` |
| `BUFFER_TTL_S` / `MAX_BUFFERS` | 300 s / 64 | `assembler.ts` |

Godziny punktu (`Hours`) to sloty 30-minutowe 0..47 czasu polskiego; `to < from` oznacza przejście przez północ, `'allDay'` to całą dobę, brak `hours` – punkt bez godzin. Pozycje są zaokrąglane do 10 m już przy kodowaniu.

## 6. Testy

`npm test -w @fala/protocol` (vitest). Część kodekowa jest w `src/codec.test.ts`:

| `describe` | Co sprawdza |
|---|---|
| `geo` | środek z wektora, zaokrąglenie środka ≤ 2 m, krańce zakresu, dx/dy ↔ lat/lon bez strat, odległość i zasięg |
| `content STAN` | wektory 2–4 bajt w bajt w obie strony, flagi (ćwiczenia, zasięg), status i godziny punktu, zaokrąglenie do 10 m, śmieciowa treść bez wyjątku, `RangeError` po stronie nadawcy |
| `frames` | `buildBroadcast` odtwarza ramki wektorów 2–4, powody odrzucenia w `parseFrame`, limit 15 ramek |
| `assembler` | dowolna kolejność i różne powtórzenia, usunięcie bufora po 5 min, najwyżej 64 bufory |
| `receiver` | wektor 3 w kolejności 2, 1; T9 (podmienione numery ramek); `replayed`; T13 (starszy stan, znacznik po restarcie, znacznik po wygaśnięciu); nowszy stan; `bad_content`; `compareToMarker`; losowe bajty bez wyjątku |

Podpis, plik klucza i hex mają własne pliki testów (`auth`, `keyfile`, `hex`).

## 7. Ograniczenia

- Jest tylko typ 1 (STAN rejonu). Inna wersja albo inny typ w ramce kończy się odrzuceniem w `parseFrame` (`unknown_version`, `unknown_type`).
- Wiadomość ma najwyżej 15 ramek, czyli 15 × 136 B treści i stopki razem.
- Punkty i narożniki stref muszą leżeć w ok. ±20 km od środka rejonu. Większy obszar to osobny rejon z własnym środkiem i osobną wiadomością.
