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

Jedna wiadomość niesie **cały aktualny stan rejonu**: aktywne alerty i punkty. Nowsza wiadomość zastępuje poprzednią w całości (sekcja „Odbiór”), więc alert, którego nie ma w nowej wiadomości, jest zakończony. Nie ma osobnych komunikatów „zamknij alert”.

| Offset | Pole | B | Kodowanie |
|---|---|---|---|
| 0 | rejon | 2 | `u16`, klucz do słownika rejonów (nazwa, środek) w aplikacji; lista: sekcja „Rejony” |
| 2 | flagi | 1 | bit 7: **ĆWICZENIA**; bity 6–0 = `0` (odbiorca je ignoruje) |
| 3 | liczba alertów `nA` | 1 | `0..255` |
| 4 | alerty | 2 × `nA` | `u16` kod alertu (tabela niżej), bez powtórzeń; kolejność = kolejność wyświetlania (najważniejszy pierwszy) |
| 4 + 2·`nA` | punkty | 6 × `nP` | do końca treści; `nP` = reszta / 6 |

Liczby punktów nie przesyłamy, wynika z długości treści. Treść ma co najmniej 4 B (`nA = 0` i brak punktów = w rejonie nic nie obowiązuje). Jeśli treść ma < 4 B albo reszta po alertach nie dzieli się przez 6, treść jest błędna: odbiorca nic nie pokazuje (jak `malformed`).

### Rejony

> **TODO (BHL-58):** brak listy rejonów. Encoder i aplikacja muszą mieć tę samą tabelę: kod `u16`, nazwa, środek (lat/lon). Każdy punkt rejonu musi leżeć w ±20 km od środka. Do demo wystarczy 1 rejon (`0x0001`, środek w miejscu hackathonu). Rejon `0x0102` w wektorach testowych jest umowny. Bez tej tabeli nie da się przeliczyć `dx`/`dy` na mapę.

| Kod | Nazwa | Środek (lat, lon) |
|---|---|---|
| — | TODO | — |

### Punkt: 6 B

| Offset | Pole | B | Kodowanie |
|---|---|---|---|
| 0 | typ punktu | 1 | `u8`, tabela niżej |
| 1 | położenie | 3 | bity 23–12: `dx`, bity 11–0: `dy`; każde to **12-bitowa liczba ze znakiem** (U2, `−2048..2047`) w jednostkach **10 m** od środka rejonu; `dx` na wschód, `dy` na północ |
| 4 | status i godziny | 2 | bitfield niżej |

Nadawca zaokrągla metry do najbliższej wielokrotności 10 m: błąd ≤ 5 m na osi (≤ ~7 m po przekątnej). Zasięg: −20 480…+20 470 m od środka. Rejon w słowniku musi się w tym mieścić.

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
- **ID wiadomości z licznika** (`+1` przy każdej nowo podpisanej wiadomości, `u16` z zawinięciem), a nie losowe. Licznik przeżywa restart encodera.
- Kilka rejonów: ich wiadomości nadajemy po kolei w jednej pętli (rejon A ramki `1..n`, rejon B ramki `1..m`, …).
- Nowa wiadomość (nowe ID, nowy czas wydania, nowy podpis) powstaje, gdy zmienia się stan albo zostaje < 15 min ważności. Domyślna ważność: 60 min.

## Odbiór (decoder)

1. Ramkę odrzucamy, gdy: ma < 5 B, wersja ≠ `1`, typ ≠ `1`, nr = `0`, liczba = `0`, nr > liczba, albo ramka inna niż ostatnia ma ≠ 136 B danych.
2. Bufor składania: klucz `(wersja|typ, ID wiadomości, liczba ramek)`, w nim kawałek dla każdego nr (nowszy zastępuje starszy). Bufory bez nowej ramki przez 5 min usuwamy.
3. Gdy są wszystkie nr `1..liczba`, sklejamy je i wołamy `verify()` (część bezpieczeństwa). Przy `invalid` albo `malformed` czyścimy bufor i czekamy na kolejne powtórzenie.
4. Po `replayed` nic nie robimy (ten stan już jest). Po `verified` parsujemy treść. Stan rejonu przechowujemy per `(ID klucza, rejon)`. Nowy stan zastępuje bieżący, gdy ma późniejszy czas wydania, a przy równym czasie: wyższe ID wiadomości. Starszy stan ignorujemy (nie pokazujemy).
5. Po końcu ważności stan rejonu wygasa: alerty i punkty przechodzą do historii.

## Czas nadania

| Wiadomość | Treść | W eterze | Ramki | Czas |
|---|---|---|---|---|
| 1 alert | 6 B | 63 B | 1 | ~3,0 s |
| 2 alerty + 2 punkty (wektor 2) | 20 B | 77 B | 1 | ~3,4 s |
| 4 alerty + 20 punktów (wektor 3) | 132 B | 193 B | 2 | ~8,2 s |
| maks. w 1 ramce | 83 B | 140 B | 1 | ~5,5 s |
| maks. w 2 ramkach | 219 B | 280 B | 2 | ~11 s |

1 ramka mieści np. 13 punktów bez alertów albo 4 alerty + 11 punktów. 2 ramki: np. 4 alerty + 34 punkty.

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
- **Wymóg dla nadawcy:** dwa różne komunikaty z tego samego klucza i z tej samej minuty muszą mieć różne ID wiadomości. Inaczej odbiorca uzna drugi za `replayed` (krok 6 weryfikacji). Losowe 16-bitowe ID daje kolizję z prawdopodobieństwem 1/65536 na parę komunikatów z jednej minuty.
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

Statusy: `verified`, `expired`, `replayed`, `unknown_sender`, `invalid`, `malformed`. **Tylko `verified` może wywołać alarm.** Przy `replayed` treść jest prawdziwa, ale już była pokazana. `seen` (`Map<klucz, koniec ważności>`) należy do aplikacji, a `verify()` sam usuwa z niego wpisy, które już by dostały `expired`, więc mapa nie rośnie bez końca.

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

## Wektory testowe 2 i 3 (ramka i treść STAN)

Ten sam klucz testowy pod ID `0x00`, czas wydania `0775b0` (`2026-12-06T12:00:00Z`), ważność `04` (60 min), `wersja|typ = 11`. Przy `now = 1796558400` oba dają `verified`.

**Wektor 2:** rejon `0x0102`, bez flag, alerty `0x0401`, `0x0402`, punkty:
- woda, `dx = +350 m`, `dy = −1200 m` → położenie `023f88`, czynny 8:00–20:00 → `10a0`
- schron, `dx = −2000 m`, `dy = +4560 m` → położenie `f381c8`, czynny całą dobę → `3ffc`

```
ID wiadomości: 0001
treść (20 B):  0102 00 02 0401 0402 01023f8810a0 05f381c83ffc
podpis:        923c091173f4e8251b57b196ded9babd0c805dc0af8ae4a0a099f089b42117410ae5456ce2f63625c7bed817179864d0
ramka 1/1 (77 B):
11000111010200020401040201023f8810a005f381c83ffc000775b004923c091173f4e8251b57b196ded9babd0c805dc0af8ae4a0a099f089b42117410ae5456ce2f63625c7bed817179864d0
```

**Wektor 3 (2 ramki):** rejon `0x0102`, alerty `0x0401 0x0402 0x0403 0x0803`, 20 punktów, `i = 0..19`: typ `i mod 9 + 1`, `dx = (i − 10) · 730 m`, `dy = (i · 1370 mod 9000) − 4500 m`, czynny całą dobę.

```
ID wiadomości: 0002
treść (132 B):
01020004040104020403080301d26e3e3ffc02d6fec73ffc03db8f503ffc04e01fd93ffc05e4a0623ffc06e930eb3ffc07edc1743ffc08f25e793ffc09f6ef023ffc01fb7f8b3ffc020000143ffc0304909d3ffc040921263ffc050db1af3ffc06124eb43ffc0716df3d3ffc081b6fc63ffc091ff04f3ffc012480d83ffc022911613ffc
ramka 1/2 (140 B):
1100021201020004040104020403080301d26e3e3ffc02d6fec73ffc03db8f503ffc04e01fd93ffc05e4a0623ffc06e930eb3ffc07edc1743ffc08f25e793ffc09f6ef023ffc01fb7f8b3ffc020000143ffc0304909d3ffc040921263ffc050db1af3ffc06124eb43ffc0716df3d3ffc081b6fc63ffc091ff04f3ffc012480d83ffc022911613ffc000775b0
ramka 2/2 (53 B):
1100022204a91f080d18dc25981c1d885a65aba5a98790d22df7e3f28b2ac3efcc704c9ec8e735dc59a8b6f825f42fb1e896d233f9
```

Oczekiwane przy składaniu wektora 3:
- ramki w kolejności 2, 1 → ta sama wiadomość, `verified`
- sama ramka 1 → brak wyniku (czeka na ramkę 2)
- dane ramki 1 podmienione w nagłówku na `11` (ramka 1 z 1) → inny bufor, sklejony od razu; `verify()` → `unknown_sender` (bajt, który trafia na ID klucza, to `0xfc`); nigdy `verified`
