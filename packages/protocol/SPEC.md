# SPEC.md: format ramki Fali (v1)

Kontrakt encoder ↔ decoder. Zmiana tylko osobnym PR-em `[PROTO]` (CLAUDE.md, sekcja 7).
Wszystkie liczby wielobajtowe są **big-endian**, bez znaku.

> Stan: plik zawiera **część bezpieczeństwa** (BHL-60, właściciel: Łukasz). Ramkowanie, nagłówek i treść typów dopisuje BHL-58 (Karol). Nagłówek poniżej jest tu tylko po to, żeby zdefiniować zakres podpisu.

## Nagłówek ramki (4 B, szczegóły w BHL-58)

| Pole | B | Podpisane |
|---|---|---|
| wersja \| typ | 1 | tak (bity 7–4: wersja `1`, bity 3–0: typ) |
| ID wiadomości | 2 | tak |
| nr \| liczba ramek | 1 | **nie** |

Wiadomość to `treść ‖ stopka`. Jest cięta na ramki i każda ramka dostaje swój nagłówek.

## Stopka bezpieczeństwa: 53 B na końcu wiadomości

| Offset | Pole | B | Kodowanie |
|---|---|---|---|
| 0 | ID klucza | 1 | indeks na liście zaufanych kluczy w aplikacji (`0x00` = RCB) |
| 1 | czas wydania | 3 | minuty od `2026-01-01T00:00:00Z` (wystarcza do 2057 r.) |
| 4 | ważność | 1 | jednostki po 15 min, `1..255` (do 63 h 45 min). `0` → `malformed` |
| 5 | podpis | 48 | BLS12-381, krótkie podpisy (podpis w G1, skompresowany) |

To cały narzut bezpieczeństwa: **53 B na wiadomość**, niezależnie od liczby ramek. Wcześniejszy projekt z Ed25519 miał 72 B.

## Jak nadawca podpisuje

```
signed = wersja|typ ‖ ID wiadomości ‖ treść ‖ ID klucza ‖ czas wydania ‖ ważność
podpis = BLS-sign(sk, hash_to_G1(signed, DST))
DST    = "FALA1_BLS_SIG_BLS12381G1_XMD:SHA-256_SSWU_RO_NUL_"
```

- Schemat: BLS w wariancie *minimal-signature-size* (draft-irtf-cfrg-bls-signature), implementacja `@noble/curves` (`bls12_381.shortSignatures`). Klucz prywatny ma 32 B, a klucz publiczny 96 B (G2). Klucz publiczny siedzi w aplikacji i nie leci w sygnale.
- DST z `FALA1` oddziela domenę: podpis Fali nie przejdzie w innym protokole ani w innej wersji i odwrotnie (T5).
- Podpis jest deterministyczny, więc każde powtórzenie nadania ma identyczne bajty.
- **Numery ramek nie są podpisane.** Dzięki temu da się składać wiadomość z ramek z różnych powtórzeń nadania. Zmiana numeru daje najwyżej błąd składania, nigdy fałszywy komunikat.

API: `sign(header, content, { keyId, issuedAt, validMinutes }, secretKey) → treść ‖ stopka`. Dla pól spoza zakresu rzuca `RangeError`, bo to błąd po stronie nadawcy, a nie bajty z mikrofonu.

## Jak odbiorca weryfikuje

`verify(header, body, trustedKeys, now, seen?)` nigdy nie rzuca wyjątku. Kolejność sprawdzeń:

1. długość ≥ 53 B, wersja `1`, ważność ≠ 0, inaczej `malformed`
2. ID klucza na liście zaufanych, inaczej `unknown_sender`
3. podpis (także zepsute kodowanie punktu), inaczej `invalid`
4. `now < wydanie − 300 s` → `invalid` (podróbka albo zły zegar nadawcy)
5. `now > wydanie + ważność + 300 s` → `expired`
6. `(ID klucza, ID wiadomości, wydanie)` jest już w `seen` → `replayed`; w przeciwnym razie trafia do `seen` i wynik to `verified`

Statusy: `verified`, `expired`, `replayed`, `unknown_sender`, `invalid`, `malformed`. **Tylko `verified` może wywołać alarm.** Przy `replayed` treść jest prawdziwa, ale już była pokazana. Decoder trzyma `seen` w pamięci przez czas działania aplikacji.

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
018301002a 00 0775b0 04 a096604d…6b81aa2b8
```

Oczekiwane wyniki dla klucza testowego pod ID `0x00`:
- `now = 1796558400` → `verified`, a drugi raz z tym samym `seen` → `replayed`
- `now = 1796562301` (wydanie + 60 min + 301 s) → `expired`
- `now = 1796558099` (wydanie − 301 s) → `invalid`
- dowolny zmieniony bit treści, stopki, wersji|typu albo ID wiadomości → `invalid` (bit w ID klucza → `unknown_sender`)
