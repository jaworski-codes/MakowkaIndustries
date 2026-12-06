# SPEC.md: format ramki Fali (v1)

Kontrakt encoder ↔ decoder. Zmiana tylko osobnym PR-em `[PROTO]` (CLAUDE.md, sekcja 7).
Wszystkie liczby wielobajtowe są **big-endian**, bez znaku (wyjątek: położenie punktu, sekcja „Punkt”).

> Właściciele: ramka, treść i nadawanie (BHL-58): Karol. Stopka, zakres podpisu i `verify()` (BHL-60): Łukasz, uzasadnienie w `SECURITY.md`.

Cel formatu: **najkrótszy łączny czas nadania**. Pomiar (`audible-fastest`, przerwa 0,1 s): ramka trwa ≈ **0,9 s + 0,033 s × bajty w eterze**. Każda ramka to ~0,9 s stałego kosztu, każda wiadomość to 53 B stopki (~1,75 s). Dlatego cały stan rejonu leci w **jednej** podpisanej wiadomości.

## Ramka

Jedna ramka to jedna transmisja ggwave: **maks. 140 B** = 4 B nagłówka + maks. 136 B danych.

| Offset | Pole | B | Kodowanie |
|---|---|---|---|
| 0 | wersja \| typ | 1 | bity 7–4: wersja (`1`), bity 3–0: typ (`1` = STAN; `0`, `2..15` zarezerwowane) |
| 1 | ID wiadomości | 2 | `u16`, takie samo we wszystkich ramkach wiadomości |
| 3 | nr \| liczba ramek | 1 | bity 7–4: nr ramki `1..liczba`, bity 3–0: liczba ramek `1..15` |
| 4 | dane | 1–136 | kolejny kawałek wiadomości `treść ‖ stopka` |

Wiadomość (maks. 15 × 136 = 2040 B) jest cięta po kolei na kawałki po 136 B; ostatni jest krótszy i **nie jest dopełniany**.

## Treść typu 1: STAN rejonu

Jedna wiadomość niesie **cały aktualny stan rejonu**: aktywne alerty, strefy i punkty. Nowsza wiadomość zastępuje poprzednią w całości (sekcja „Odbiór”), więc alert, którego nie ma w nowej wiadomości, jest zakończony. Nie ma osobnych komunikatów „zamknij alert”.

| Offset | Pole | B | Kodowanie |
|---|---|---|---|
| 0 | środek rejonu | 6 | szerokość i długość geograficzna, sekcja „Rejon” |
| 6 | flagi | 1 | bit 7: **ĆWICZENIA**; bity 6–0: **promień alertów** `R` (sekcja „Zasięg alertów”) |
| 7 | liczniki | 1 | bity 7–4: liczba stref `nS` (`0..15`), bity 3–0: liczba alertów `nA` (`0..15`) |
| 8 | alerty | 2 × `nA` | `u16` kod alertu (tabela niżej), bez powtórzeń; kolejność = kolejność wyświetlania (najważniejszy pierwszy) |
| 8 + 2·`nA` | strefy | zmienna | `nS` stref po kolei, sekcja „Strefa” |
| za strefami | punkty | 6 × `nP` | do końca treści; `nP` = reszta / 6 |

Liczby punktów nie przesyłamy, wynika z długości treści. Treść ma co najmniej 8 B (`nS = nA = 0` i brak punktów = w rejonie nic nie obowiązuje). Treść jest błędna, gdy ma < 8 B, gdy strefy wychodzą poza treść, gdy strefa ma < 3 narożniki albo gdy reszta po strefach nie dzieli się przez 6. Wtedy odbiorca nic nie pokazuje (jak `malformed`).

Limit 15 alertów i 15 stref na rejon wystarcza (kodów alertów jest dziś 33), a dzięki temu oba liczniki mieszczą się w jednym bajcie.

### Rejon

Rejon to obszar ±20 km wokół środka, który nadawca podaje **w każdej wiadomości**. Aplikacja nie ma tabeli rejonów, więc nadawca może ustawić rejon w dowolnym miejscu bez aktualizacji aplikacji (w kryzysie nie będzie internetu, żeby ją zaktualizować). Koszt: 4 B więcej niż 2-bajtowy kod rejonu, czyli ~0,13 s na wiadomość.

| Offset | Pole | B | Kodowanie |
|---|---|---|---|
| 0 | szerokość | 3 | 24-bitowa liczba ze znakiem (U2): `round(lat · 2²³ / 90)`; `90°` → `8388607` |
| 3 | długość | 3 | 24-bitowa liczba ze znakiem (U2): `round(lon · 2²³ / 180)`; `180°` → `−2²³` (to ten sam południk co `−180°`) |

Rozdzielczość: ~1,2 m po szerokości, ~1,5 m po długości (w Polsce). Odbiorca: `lat = v · 90 / 2²³`, `lon = v · 180 / 2²³`.

Stan rejonu w aplikacji jest kluczowany parą **(ID klucza, 6 B środka)**. Nadawca musi więc nadawać dany rejon zawsze z identycznym środkiem, inaczej aplikacja pokaże dwa rejony zamiast zastąpić stan.

Przeliczenie punktu (`dx`, `dy` w metrach) na współrzędne, w stopniach:

```
lat = lat0 + dy / 111320
lon = lon0 + dx / (111320 · cos(lat0))
```

`lat0`, `lon0` to środek **po zdekodowaniu z 6 B** (nadawca też liczy od zaokrąglonego środka). Wzór jest umową, a nie dokładną geodezją: encoder liczy `dx`, `dy` odwrotnością tego samego wzoru, więc punkt wraca na swoje miejsce z dokładnością zaokrąglenia do 10 m.

### Zasięg alertów

Alerty mogą obejmować większy obszar niż punkty, np. alarm powietrzny dla całego kraju nadany jedną wiadomością zamiast osobno w ~200 rejonach.

- `R = 0`: alerty dotyczą koła o promieniu **20 km** wokół środka rejonu.
- `R = 1..127`: alerty dotyczą koła o promieniu **`R · 4` km** (do 508 km, cała Polska mieści się przy `R = 110` ze środkiem w okolicy 52°N 19,4°E).
- Punkty zawsze leżą w ±20 km od środka, niezależnie od `R`.

Odległość telefonu od środka: po kole wielkim (haversine, promień Ziemi 6371 km). Aplikacja:

**Alarm** (kolor, dźwięk, wibracja) włącza się **wtedy i tylko wtedy**, gdy:

```
(verified ∨ replayed)  ∧  ¬ĆWICZENIA  ∧  nowy alert  ∧  ( pozycja w promieniu  ∨  (brak pozycji ∧ R = 0) )
```

W każdym innym przypadku komunikat jest pokazany bez alarmu. Objaśnienia:

- **Pozycja telefonu:** bieżąca z GPS, a bez niej ostatnia znana, jeśli ma **< 30 min** (aplikacja zapisuje ją trwale razem z czasem). Starsza pozycja = brak pozycji, bo telefon mógł się przemieścić. GPS działa bez internetu, ale w budynku często nie ma fixu.
- **Brak pozycji i `R = 0`:** wiadomość lokalna usłyszana z głośnika oznacza, że telefon jest blisko, a cichy alert ewakuacji jest gorszy od alarmu na wyrost. Przy `R > 0` brak pozycji nie daje alarmu, żeby radio ogólnopolskie nie dzwoniło dla innego miasta. Obszar jest wtedy zaznaczony na mapie.
- **Poza promieniem:** komunikat jako informacja o innym obszarze.
- **Nowy alert:** wiadomość ma co najmniej jeden alert, który na tym telefonie jeszcze nie dał alarmu w bieżącym stanie rejonu. Telefon pamięta dla pary `(ID klucza, środek rejonu)` listę kodów, które już dały alarm, i zapisuje ją razem ze znacznikiem i stanem (krok 4 „Odbioru”). Po alarmie na listę trafiają **wszystkie** kody alertów z tej wiadomości, a gdy alarmu nie było (poza promieniem, ĆWICZENIA, brak pozycji przy `R > 0`), **żaden**. Kod znika z listy, gdy alert znika ze stanu albo stan wygasa (krok 5), więc alert, który wróci, znowu daje alarm. Ponowne podpisanie stanu (co ~45 min) ani zmiana punktów nie dzwonią. Alarm oceniamy też przy powtórce bieżącej wiadomości (krok 4, „równa”), więc telefon, który wjechał w promień trwającego alertu, dzwoni przy najbliższym powtórzeniu w pętli. Listy są osobne dla każdego środka rejonu, więc ten sam kod z wiadomości ogólnopolskiej i z rejonowej daje dwa alarmy: to dwa różne komunikaty o różnym obszarze. Brak alertów oznacza brak alarmu. Kolejność: **najpierw alarm, potem zapis listy**. Awaria między nimi daje najwyżej powtórny alarm po restarcie, a odwrotna kolejność mogłaby zgubić alarm.
- **ĆWICZENIA:** komunikat z wyraźną etykietą „ĆWICZENIA”, bez dźwięku i wibracji. Bit jest podpisany, więc nikt nie zamieni ćwiczeń w prawdziwy alarm ani odwrotnie.

### Strefa: 3 + 3 × `k` B

Strefa zagrożenia to wielokąt na mapie, np. obszar zalany albo skażony.

| Offset | Pole | B | Kodowanie |
|---|---|---|---|
| 0 | rodzaj | 2 | `u16` kod alertu (tabela „Kody alertów”), np. `0x0401` = zagrożenie powodziowe |
| 2 | liczba narożników `k` | 1 | `3..255` |
| 3 | narożniki | 3 × `k` | każdy jak położenie punktu: `dx`, `dy` po 12 bitów, w 10 m od środka rejonu |

- Narożniki w kolejności obrysu. Ostatni łączy się z pierwszym, nie powtarzamy go. Aplikacja wypełnia wielokąt regułą parzystości (even-odd), więc samoprzecięcie nie psuje odbioru.
- Narożniki leżą w ±20 km od środka, jak punkty.
- Strefa sama nie włącza alarmu. Alarm wynika z alertów (sekcja „Zasięg alertów”). Aplikacja może pokazać „jesteś w strefie”, gdy zna pozycję telefonu.
- Koszt: 4 narożniki = 15 B (~0,5 s), 10 = 33 B (~1,1 s), 20 = 63 B (~2,1 s). Protokół nie ogranicza `k` poniżej 255. Konsola nadawcy pokazuje szacowany czas nadania przy rysowaniu.

### Punkt: 6 B

| Offset | Pole | B | Kodowanie |
|---|---|---|---|
| 0 | typ punktu | 1 | `u8`, tabela niżej |
| 1 | położenie | 3 | bity 23–12: `dx`, bity 11–0: `dy`; każde to **12-bitowa liczba ze znakiem** (U2, `−2048..2047`) w jednostkach **10 m** od środka rejonu; `dx` na wschód, `dy` na północ |
| 4 | status i godziny | 2 | bitfield niżej |

Nadawca zaokrągla metry do najbliższej wielokrotności 10 m: błąd ≤ 5 m na osi (≤ ~7 m po przekątnej). Zasięg: −20 480…+20 470 m od środka. Nadawca wybiera środek tak, żeby mieściły się w tym wszystkie punkty rejonu.

Status i godziny (`u16`):

| Bity | Pole | Wartości |
|---|---|---|
| 15–14 | status | `00` czynny, `01` ograniczony, `10` brak (np. skończyła się woda), `11` zamknięty |
| 13–8 | od | slot 30-minutowy `0..47` czasu polskiego (np. `16` = 8:00) |
| 7–2 | do | slot `0..47`; `do < od` = przez północ |
| 1–0 | zarezerw. | `00` |

`od = do = 63` oznacza „całą dobę”. Inne wartości `48..63` albo `od = do < 48`: aplikacja pokazuje punkt bez godzin.

### Typy punktów

| Kod | Typ | Kod | Typ |
|---|---|---|---|
| 1 | woda | 6 | paliwo |
| 2 | agregat | 7 | jedzenie |
| 3 | ładowanie telefonów | 8 | punkt medyczny |
| 4 | apteka | 9 | punkt zbiórki |
| 5 | schron | 0, 10–255 | zarezerwowane |

Nieznany kod typu punktu: aplikacja pokazuje punkt jako „inny”.

### Kody alertów

Kody tylko dopisujemy, nigdy nie używamy ponownie. Starszy bajt grupuje tematycznie i nic nie znaczy dla protokołu. Nieznany kod: aplikacja pokazuje „nieznany komunikat, zaktualizuj aplikację”.

| Kod | Alert | Kod | Alert |
|---|---|---|---|
| 0x0101 | Słuchaj kolejnych komunikatów | 0x0501 | Pożar w okolicy |
| 0x0102 | Test systemu, nic nie rób | 0x0502 | Zakaz wstępu do lasu |
| 0x0103 | Oszczędzaj baterię telefonu | 0x0601 | Skażenie powietrza |
| 0x0104 | Uważaj na fałszywe informacje | 0x0602 | Zagrożenie chemiczne |
| 0x0201 | Zostań w domu | 0x0603 | Zagrożenie radiacyjne |
| 0x0202 | Zamknij okna i drzwi, wyłącz wentylację | 0x0701 | Silny wiatr / burza |
| 0x0203 | Udaj się do najbliższego schronu | 0x0702 | Silny mróz |
| 0x0204 | Nie wychodź bez potrzeby | 0x0703 | Upał |
| 0x0205 | Zakaz przemieszczania się | 0x0801 | Brak prądu |
| 0x0301 | Przygotuj się do ewakuacji | 0x0802 | Woda niezdatna do picia |
| 0x0302 | Natychmiastowa ewakuacja | 0x0803 | Przegotuj wodę przed piciem |
| 0x0303 | Udaj się do punktu zbiórki | 0x0804 | Brak sieci komórkowej |
| 0x0304 | Zabierz dokumenty, leki, wodę | 0x0805 | Nie używaj agregatów w zamkniętych pomieszczeniach |
| 0x0401 | Zagrożenie powodziowe | 0x0901 | Szpital przyjmuje tylko nagłe przypadki |
| 0x0402 | Nie zbliżaj się do rzeki | 0x0A01 | Alarm powietrzny |
| 0x0403 | Przejdź na wyższe piętro | 0x0A02 | Droga zamknięta |
| 0x0404 | Nie wchodź do wody, nie wjeżdżaj na zalane drogi | | |

## Nadawanie (encoder)

- Modem: ggwave **`audible-fastest`**, jedna ramka na transmisję, **przerwa 0,1 s** między ramkami.
- **Jedna wiadomość na rejon** ze wszystkimi aktywnymi alertami i punktami. Nie dzielimy stanu rejonu na kilka wiadomości: każda nowsza zastępuje całość.
- Wiadomość nadajemy **w pętli** (ramki `1..n`, potem od nowa) z identycznymi bajtami, dopóki stan się nie zmieni. Odbiorca składa ramki z różnych powtórzeń, więc przy ~6% strat na ramkę 2 pełne powtórzenia dają ≥ 99% odbioru.
- **ID wiadomości z licznika** (`+1` przy każdej nowo podpisanej wiadomości, `u16` z zawinięciem), a nie losowe. Licznik przeżywa restart encodera. **Jeden licznik na klucz:** danym kluczem podpisuje tylko jeden encoder, inaczej dwa encodery mogą wydać to samo ID w tej samej minucie.
- **Czas wydania nigdy się nie cofa:** encoder zapisuje trwale ostatni czas wydania razem z licznikiem i podpisuje z `czas wydania = max(teraz, ostatni czas wydania)`, ale tylko w granicy tolerancji: gdy `ostatni czas wydania − teraz > 300 s`, encoder **odmawia podpisu**. Operator poprawia zegar albo świadomie kasuje zapisany czas (telefony zignorują wtedy wiadomości, dopóki nie miną starego znacznika). Bez tego limitu duży błąd zegara po cichu blokuje nadawanie: wiadomości z przyszłości dają `invalid`, a przypięte do starej minuty szybko `expired`. Bez tego cofnięcie zegara laptopa (korekta, reset po restarcie) sprawia, że telefony po cichu odrzucają każdą nową wiadomość jako „starszą” (krok 4 „Odbioru”), dopóki zegar nie dogoni starego czasu. W tej samej minucie wiadomość i tak jest nowsza dzięki wyższemu ID z licznika. Gdy `teraz < ostatni czas wydania`, encoder ostrzega operatora.
- Kilka rejonów: ich wiadomości nadajemy po kolei w jednej pętli (rejon A ramki `1..n`, rejon B ramki `1..m`, …).
- Wiadomość z `R > 5` (zasięg ponad 20 km) wplatamy w pętlę **po każdej** wiadomości rejonowej, żeby słuchacz nie czekał na nią przez cały cykl. Przy wielu rejonach (radio ogólnopolskie) nadajemy tylko rejony objęte kryzysem: każdy to ≥ ~3 s cyklu.
- Nowa wiadomość (nowe ID, nowy czas wydania, nowy podpis) powstaje, gdy zmienia się stan albo zostaje < 15 min ważności. Domyślna ważność: 60 min.

## Odbiór (decoder)

1. Ramkę odrzucamy, gdy: ma < 5 B, wersja ≠ `1`, typ ≠ `1`, nr = `0`, liczba = `0`, nr > liczba, albo ramka inna niż ostatnia ma ≠ 136 B danych.
2. Bufor składania: klucz `(wersja|typ, ID wiadomości, liczba ramek)`, w nim kawałek dla każdego nr (nowszy zastępuje starszy). Bufory bez nowej ramki przez 5 min usuwamy.
3. Gdy są wszystkie nr `1..liczba`, sklejamy je i wołamy `verify()` (część bezpieczeństwa). Przy `invalid` albo `malformed` czyścimy bufor i czekamy na kolejne powtórzenie.
4. Po `verified` i po `replayed` parsujemy treść (`replayed` to wiadomość przyjęta już wcześniej, więc wychodzi „równa” albo „starsza”). Błędna treść (sekcja „Treść typu 1”): wiadomość ignorujemy w całości, znacznik się nie zmienia. Poprawną treść porównujemy przez `(czas wydania, ID wiadomości)` ze **znacznikiem**, czyli najnowszą kiedykolwiek przyjętą wiadomością dla pary `(ID klucza, środek rejonu)`:
   - **nowsza** (późniejszy czas wydania, a przy równym czasie wyższe ID wiadomości) albo brak znacznika: stan zastępuje bieżący, znacznik się przesuwa, lista kodów, które już dały alarm, traci kody, których nie ma w nowym stanie, a alarm według sekcji „Zasięg alertów”;
   - **równa** znacznikowi: to ta sama wiadomość, np. po restarcie aplikacji, gdy `seen` jest pusty. Stanu nie zmieniamy: jest już wczytany z pamięci trwałej, a jeśli wygasł (krok 5), zostaje wygasły. Jeśli stan nie wygasł, oceniamy tylko alarm (sekcja „Zasięg alertów”) z bieżącą pozycją telefonu. Alarm wymaga alertu, który jeszcze nie dzwonił, więc sama powtórka nie dzwoni drugi raz;
   - **starsza**: ignorujemy, bo to cofnięcie stanu (THREATS T13).

   Znacznik, bieżący stan i lista alertów, które już dały alarm (sekcja „Zasięg alertów”), są zapisane trwale **razem, w jednym zapisie** (inaczej awaria między zapisami zostawi znacznik przed stanem i bieżąca wiadomość będzie ignorowana jako „równa”), więc przeżywają restart aplikacji. Znacznik zostaje też po wygaśnięciu stanu (krok 5). Aplikacja pokazuje czas wydania bieżącego stanu (np. „stan na 12:00”).

   API w `packages/protocol` (BHL-58): `compareToMarker(marker: { issuedAt, messageId } | undefined, received: { issuedAt, messageId }) → 'newer' | 'same' | 'older'`, gdzie `issuedAt` to sekundy unix jak w `VerifyResult`, a `messageId` pochodzi z nagłówka ramki. Składanie ramek i to porównanie to logika protokołu, więc ich testy (T9, T13) są w `packages/protocol`. Aplikacja tylko przechowuje znacznik i stan.
5. Po końcu ważności stan rejonu wygasa: alerty i punkty przechodzą do historii, a lista kodów, które już dały alarm, jest czyszczona. Znacznik zostaje.

## Czas nadania

| Wiadomość | Treść | W eterze | Ramki | Czas |
|---|---|---|---|---|
| 1 alert | 10 B | 67 B | 1 | ~3,1 s |
| 2 alerty + 2 punkty (wektor 2) | 24 B | 81 B | 1 | ~3,6 s |
| 4 alerty + 20 punktów (wektor 3) | 136 B | 197 B | 2 | ~8,3 s |
| 2 alerty + strefa (4 narożniki) + 1 punkt (wektor 4) | 33 B | 90 B | 1 | ~3,9 s |
| maks. w 1 ramce | 83 B | 140 B | 1 | ~5,5 s |
| maks. w 2 ramkach | 219 B | 280 B | 2 | ~11 s |

1 ramka mieści np. 12 punktów bez alertów albo 4 alerty + 11 punktów. 2 ramki: np. 4 alerty + 33 punkty.

## Pola nagłówka objęte podpisem

Część bezpieczeństwa określa, które pola nagłówka ramki są podpisane:

- **podpisane:** wersja, typ, ID wiadomości
- **niepodpisane:** numer ramki, liczba ramek

Wiadomość to `treść ‖ stopka`. Jest cięta na ramki i każda ramka dostaje swój nagłówek.

## Stopka bezpieczeństwa: 53 B na końcu wiadomości

| Offset | Pole | B | Kodowanie |
|---|---|---|---|
| 0 | ID klucza | 1 | indeks na liście zaufanych kluczy w aplikacji (`0x00` = RCB) |
| 1 | czas wydania | 3 | minuty od `2026-01-01T00:00:00Z` (wystarcza do 2057 r.) |
| 4 | ważność | 1 | jednostki po 15 min, `1..255` (do 63 h 45 min). `0` → `malformed`. Nadawca zaokrągla w górę: 50 min → `4` (60 min) |
| 5 | podpis | 48 | BLS12-381, krótkie podpisy (podpis w G1, skompresowany) |

To cały narzut bezpieczeństwa: **53 B na wiadomość**, niezależnie od liczby ramek. Wcześniejszy projekt z Ed25519 miał 72 B.

## Jak nadawca podpisuje

```
signed = nagłówek_podpisany ‖ treść ‖ ID klucza ‖ czas wydania ‖ ważność
podpis = BLS-sign(sk, hash_to_G1(signed, DST))
DST    = "FALA1_BLS_SIG_BLS12381G1_XMD:SHA-256_SSWU_RO_NUL_"
```

- `nagłówek_podpisany` to bajty wersji, typu i ID wiadomości w takiej postaci, w jakiej lecą w nagłówku ramki (sekcja „Ramka”): 1 B `wersja|typ` i 2 B ID wiadomości.
- Schemat: BLS w wariancie *minimal-signature-size* (draft-irtf-cfrg-bls-signature), implementacja `@noble/curves` (`bls12_381.shortSignatures`). Klucz prywatny ma 32 B, a klucz publiczny 96 B (G2). Klucz publiczny siedzi w aplikacji i nie leci w sygnale.
- DST z `FALA1` oddziela domenę: podpis Fali nie przejdzie w innym protokole ani w innej wersji i odwrotnie (T5).
- Podpis jest deterministyczny, więc każde powtórzenie nadania ma identyczne bajty.
- **Wymóg dla nadawcy:** dwa różne komunikaty z tego samego klucza i z tej samej minuty muszą mieć różne ID wiadomości. Inaczej odbiorca uzna drugi za `replayed` (krok 6 weryfikacji). Encoder bierze ID z licznika (sekcja „Nadawanie”), co spełnia ten wymóg, o ile kluczem podpisuje jeden encoder.
- **Numery ramek nie są podpisane.** Dzięki temu da się składać wiadomość z ramek z różnych powtórzeń nadania. Zmiana numeru daje najwyżej błąd składania, nigdy fałszywy komunikat.

API: `sign(header, content, { keyId, issuedAt, validMinutes }, secretKey) → treść ‖ stopka`. `issuedAt` jest obcinane do pełnej minuty, `validMinutes` zaokrąglane w górę do 15 min. Dla pustej treści i pól spoza zakresu (`versionType` poza bajtem, `messageId` poza `0..65535`, `validMinutes` niecałkowite lub poza `1..3825`) rzuca `RangeError`, bo to błąd po stronie nadawcy, a nie bajty z mikrofonu.

## Jak odbiorca weryfikuje

`verify(header, body, trustedKeys, now, seen?)` nigdy nie rzuca wyjątku. Kolejność sprawdzeń:

1. długość > 53 B (co najmniej 1 B treści), wersja `1`, ważność ≠ 0, inaczej `malformed`
2. ID klucza na liście zaufanych, inaczej `unknown_sender`
3. podpis (także zepsute kodowanie punktu), inaczej `invalid`
4. `now < wydanie − 300 s` → `invalid` (podróbka albo zły zegar nadawcy)
5. `now > wydanie + ważność + 300 s` → `expired`
6. `(ID klucza, ID wiadomości, wydanie)` jest już w `seen` → `replayed`; w przeciwnym razie trafia do `seen` i wynik to `verified`

Statusy: `verified`, `expired`, `replayed`, `unknown_sender`, `invalid`, `malformed`. **Alarm może wywołać tylko `verified` albo `replayed`** (podpis sprawdzony, a przy `replayed` treść już przyjęta). Pozostałe statusy nigdy. `replayed` dzwoni tylko przy alercie, który na tym telefonie jeszcze nie dał alarmu, np. gdy telefon wjechał w promień (sekcja „Zasięg alertów”), więc powtórka nie daje drugiego alarmu. `seen` (`Map<klucz, koniec ważności>`) należy do aplikacji, a `verify()` sam usuwa z niego wpisy, które już by dostały `expired`, więc mapa nie rośnie bez końca.

## Wektor testowy 1 (podpis)

Klucz testowy jest publiczny, więc **nigdy nie trafia na listę zaufanych kluczy w buildzie demo**.

```
seed keygen (48 B): 000102…2f
klucz prywatny:     1beb01a0db17ad14f6f9daa88f841ac34ab82e5c526fd3c585a4cbd32c2d2e30
klucz publiczny:    a41b9c34d6b5ec2a5b5d59fc08119e65a6abc2a885688d233106856dcc79a905e9c483006140f18c831c3039a97f3aca
                    0e1106a454c3a19321c01a99080e6c8cb255f5b97f12cf0aef7d0e58199c622d4dfe09e6775cf93928c0a7def1076e6d

wersja|typ:     11       ID wiadomości: 1234
treść:          018301002a   (5 B przykładowych, nieinterpretowane)
ID klucza:      00
czas wydania:   0775b0   (488880 min = 1796558400 = 2026-12-06T12:00:00Z)
ważność:        04       (60 min)
podpis:         a096604dcd7b4bd9332c60b2da8a9aa5164266711f41437dac521d36b729854dde38b6716f576c8f6e5467f6b81aa2b8

wiadomość (treść ‖ stopka, 58 B):
018301002a000775b004a096604dcd7b4bd9332c60b2da8a9aa5164266711f41437dac521d36b729854dde38b6716f576c8f6e5467f6b81aa2b8
```

Oczekiwane wyniki, gdy lista zaufanych kluczy zawiera **tylko** klucz testowy pod ID `0x00`:
- `now = 1796558400` → `verified`, a drugi raz z tym samym `seen` → `replayed`
- `now = 1796562301` (wydanie + 60 min + 301 s) → `expired`
- `now = 1796558099` (wydanie − 301 s) → `invalid`
- sama stopka bez treści (53 B) → `malformed`
- dowolny zmieniony bit treści, stopki, typu albo ID wiadomości → `invalid`, z wyjątkami:
  - bit w ID klucza → `unknown_sender`,
  - bit w ważności, który daje `00` (u nas `04` → `00`) → `malformed`,
  - bit w wersji → `malformed` (nieznana wersja).

## Wektory testowe 2–4 (ramka i treść STAN)

Ten sam klucz testowy pod ID `0x00`, czas wydania `0775b0` (`2026-12-06T12:00:00Z`), ważność `04` (60 min), `wersja|typ = 11`. Przy `now = 1796558400` wszystkie dają `verified`.

Środek rejonu we wszystkich wektorach: `52.2297°N 21.0122°E` → `4a4841 0ef127`. Flagi `00`: bez ćwiczeń, `R = 0` (20 km).

**Wektor 2:** bez flag, alerty `0x0401`, `0x0402`, punkty:
- woda, `dx = +350 m`, `dy = −1200 m` → położenie `023f88`, czynny 8:00–20:00 → `10a0`
- schron, `dx = −2000 m`, `dy = +4560 m` → położenie `f381c8`, czynny całą dobę → `3ffc`

```
ID wiadomości: 0001
treść (24 B):  4a48410ef127 00 02 0401 0402 01023f8810a0 05f381c83ffc
podpis:        98b198b1fbcd2296a4f659a19efa18f67fbfb9ea37736be007276d64485f17e671db552f13c973d068c13d833f2a5be4
ramka 1/1 (81 B):
110001114a48410ef12700020401040201023f8810a005f381c83ffc000775b00498b198b1fbcd2296a4f659a19efa18f67fbfb9ea37736be007276d64485f17e671db552f13c973d068c13d833f2a5be4
```

**Wektor 3 (2 ramki):** alerty `0x0401 0x0402 0x0403 0x0803`, 20 punktów, `i = 0..19`: typ `i mod 9 + 1`, `dx = (i − 10) · 730 m`, `dy = (i · 1370 mod 9000) − 4500 m`, czynny całą dobę.

```
ID wiadomości: 0002
treść (136 B):
4a48410ef1270004040104020403080301d26e3e3ffc02d6fec73ffc03db8f503ffc04e01fd93ffc05e4a0623ffc06e930eb3ffc07edc1743ffc08f25e793ffc09f6ef023ffc01fb7f8b3ffc020000143ffc0304909d3ffc040921263ffc050db1af3ffc06124eb43ffc0716df3d3ffc081b6fc63ffc091ff04f3ffc012480d83ffc022911613ffc
podpis:
80ae464a50f97ac7c713e29baeeea7e664e9545b6fada0859230575fb6e8470ba13d1e2335519bd8878d7523e66492fc
ramka 1/2 (140 B):
110002124a48410ef1270004040104020403080301d26e3e3ffc02d6fec73ffc03db8f503ffc04e01fd93ffc05e4a0623ffc06e930eb3ffc07edc1743ffc08f25e793ffc09f6ef023ffc01fb7f8b3ffc020000143ffc0304909d3ffc040921263ffc050db1af3ffc06124eb43ffc0716df3d3ffc081b6fc63ffc091ff04f3ffc012480d83ffc022911613ffc
ramka 2/2 (57 B):
11000222000775b00480ae464a50f97ac7c713e29baeeea7e664e9545b6fada0859230575fb6e8470ba13d1e2335519bd8878d7523e66492fc
```

Oczekiwane przy składaniu wektora 3:
- ramki w kolejności 2, 1 → ta sama wiadomość, `verified`
- sama ramka 1 → brak wyniku (czeka na ramkę 2)
- dane ramki 1 podmienione w nagłówku na `11` (ramka 1 z 1) → inny bufor, sklejony od razu; `verify()` → `unknown_sender` (bajt, który trafia na ID klucza, to `0x04`); nigdy `verified`

**Wektor 4 (strefa):** alerty `0x0302` (natychmiastowa ewakuacja), `0x0401`; liczniki `12` (`nS = 1`, `nA = 2`); strefa `0x0401` o 4 narożnikach `(−1500, −800)`, `(+1200, −800)`, `(+1500, +900)`, `(−1300, +1100)` m; punkt zbiórki `dx = 0`, `dy = +2500 m`, czynny całą dobę.

```
ID wiadomości: 0003
treść (33 B):  4a48410ef127 00 12 0302 0401 0401 04 f6afb0 078fb0 09605a f7e06e 090000fa3ffc
podpis:        ad1aaf735ab1f2f735558b04b3ef151ec98c13bf70993936a94e01e75ec927acf288837f93919e445cdf9d644a38c581
ramka 1/1 (90 B):
110003114a48410ef127001203020401040104f6afb0078fb009605af7e06e090000fa3ffc000775b004ad1aaf735ab1f2f735558b04b3ef151ec98c13bf70993936a94e01e75ec927acf288837f93919e445cdf9d644a38c581
```
