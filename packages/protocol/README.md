# @fala/protocol

Kodek Fali zamienia stan rejonu w podpisane ramki, które da się nadać dźwiękiem, a po stronie odbiorcy składa je z powrotem i weryfikuje. Encoder i decoder korzystają z tego samego kodu. Pakiet nie zależy od Node, React Native ani audio.

Układ bajtów opisuje [SPEC.md](SPEC.md), a podpis i model zaufania [SECURITY.md](SECURITY.md).

## Nadawanie

`buildBroadcast(state, messageId, signInput, secretKey)` działa w trzech krokach:

1. `encodeState` serializuje stan rejonu: środek, flagi, alerty, strefy i punkty. Pozycje zapisuje jako przesunięcia od środka w krokach co 10 m, w zakresie ±20 km.
2. `sign` dokleja 53-bajtową stopkę z ID klucza, czasem wydania, ważnością i podpisem BLS12-381.
3. `splitFrames` dzieli wynik na ramki: każda ma 4 B nagłówka i do 136 B danych. Wiadomość może mieć najwyżej 15 ramek.

Każda ramka to jedna transmisja ggwave. Encoder nadaje je w pętli, dopóki stan się nie zmieni.

Dane, których format nie pomieści, kończą się wyjątkiem `RangeError`, np. punkt dalej niż 20 km od środka albo więcej niż 15 alertów. Operator ma zobaczyć taki błąd przed nadaniem. Licznik ID wiadomości i czas wydania prowadzi encoder, nie kodek.

Przesunięcia liczy się od `quantizeCenter(center)`, czyli od środka z dokładnością, z jaką trafia do eteru. Wtedy obie strony liczą od tej samej wartości.

## Odbiór

`Receiver.push(bytes, now)` przyjmuje dowolne bajty z mikrofonu i nie rzuca wyjątków. Każda ramka przechodzi przez pięć etapów:

1. **Walidacja ramki** (`parseFrame`): sprawdza długość, wersję, typ i numerację.
2. **Składanie** (`Assembler`): grupuje ramki według ID wiadomości i liczby ramek. Ramki mogą przyjść w dowolnej kolejności i z różnych powtórzeń pętli. Niepełny bufor wygasa po 5 minutach bez nowej ramki. Buforów jest najwyżej 64, a przy przepełnieniu wypada ten, który najdłużej nie dostał ramki.
3. **Weryfikacja** (`verify`): sprawdza podpis, zaufanie do klucza, ważność i to, czy wiadomość nie była już przyjęta.
4. **Dekodowanie treści** (`decodeState`).
5. **Porównanie ze znacznikiem**: znacznik to najnowsza para (czas wydania, ID wiadomości) przyjęta dla danego rejonu, czyli klucza i środka. Przechodzi tylko stan nowszy, starszy odpada jako próba cofnięcia stanu (THREATS T13).

Wynik ma jedną z trzech postaci:

| Wynik | Znaczenie |
|---|---|
| `pending` | wiadomość jeszcze niekompletna albo ramka odrzucona |
| `state` | nowy, zweryfikowany stan rejonu |
| `rejected` | wiadomość kompletna, ale odrzucona; `status` mówi dlaczego |

Statusy odrzucenia to statusy `verify()` (`invalid`, `unknown_sender`, `expired`, `malformed`, `replayed`) oraz `bad_content`, `same` i `older`. Status `replayed` jest normalnym skutkiem pętli: każde kolejne powtórzenie znów składa tę samą wiadomość.

Numery ramek celowo nie są podpisane, żeby dało się składać wiadomość z różnych powtórzeń. Podmieniony numer daje najwyżej złe sklejenie, a takie `verify()` odrzuca (THREATS T9).

## Odpowiedzialność aplikacji

`Receiver` trzyma stan tylko w pamięci, więc aplikacja odbiorcy musi sama:

- zapisywać znaczniki (`markers`) trwale, w jednym zapisie razem z pokazywanym stanem, i przekazywać je do konstruktora po restarcie;
- wygaszać stan rejonu po `validUntil`;
- używać jednej instancji `Receiver` przez cały czas słuchania.

## Struktura

| Moduł | Zakres |
|---|---|
| `geo.ts` | środek rejonu, przesunięcia, odległość, zasięg alertów |
| `content.ts` | treść STAN rejonu ↔ bajty |
| `frame.ts` | podział na ramki i walidacja ramki |
| `assembler.ts` | składanie ramek |
| `broadcast.ts` | droga nadawcy: stan → ramki |
| `receiver.ts` | droga odbiorcy: ramki → stan |
| `auth.ts`, `keyfile.ts` | podpis, weryfikacja, plik klucza |

Wektory testowe ze SPEC są dostępne pod `@fala/protocol/testing`. Testy (`npm test -w @fala/protocol`) sprawdzają kodowanie wektorów bajt w bajt, składanie ramek, odporność na losowe bajty oraz obrony T9 i T13.
