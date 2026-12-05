# SPEC.md: format ramki Fali (v1)

Kontrakt encoder ↔ decoder. Zmiana tylko osobnym PR-em `[PROTO]` (CLAUDE.md, sekcja 7).
Wszystkie liczby wielobajtowe są **big-endian**, bez znaku.

> Stan: plik zawiera **część bezpieczeństwa** (BHL-60, właściciel: Łukasz). Nagłówek ramki, ramkowanie i treść typów definiuje BHL-58 (Karol). Uzasadnienie decyzji: `SECURITY.md`.

## Pola nagłówka objęte podpisem

Rozmiary i układ bitów nagłówka ustala BHL-58. Część bezpieczeństwa określa tylko, które pola są podpisane:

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

- `nagłówek_podpisany` to bajty wersji, typu i ID wiadomości w takiej postaci, w jakiej lecą w nagłówku (BHL-58). Implementacja i wektor testowy zakładają na razie 1 B `wersja|typ` (wersja w bitach 7–4) i 2 B ID wiadomości. Do potwierdzenia przez Karola.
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

## Wektor testowy 1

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
