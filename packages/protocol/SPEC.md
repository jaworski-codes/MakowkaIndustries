# SPEC.md: format ramki Fali (v1)

Kontrakt encoder ↔ decoder. Zmiana tylko osobnym PR-em `[PROTO]` (CLAUDE.md, sekcja 7).
Wszystkie liczby wielobajtowe są **big-endian**, bez znaku, chyba że napisano inaczej.

> Stan: ten plik zawiera na razie tylko **stopkę bezpieczeństwa i zakres podpisu** (BHL-27).
> Nagłówek ramki, ramkowanie i treść poszczególnych typów dopisuje BHL-23. Pola nagłówka poniżej są przepisane z arkusza „Fala – protokół v1 (pola)”, żeby dało się zdefiniować podpis.

## Nagłówek ramki (4 B, szczegóły w BHL-23)

| Pole | B | Opis |
|---|---|---|
| wersja \| typ | 1 | bity 7–4: wersja (`1`), bity 3–0: typ |
| ID wiadomości | 2 | losowe, wspólne dla wszystkich ramek wiadomości |
| nr \| liczba ramek | 1 | po 4 bity |

Strumień wiadomości to `treść ‖ stopka`. Jest cięty na ramki, a każda ramka dostaje swój nagłówek.

## Stopka bezpieczeństwa (72 B, na końcu strumienia)

| Offset od początku stopki | Pole | B | Opis |
|---|---|---|---|
| 0 | ID nadawcy | 2 | `0x0000` = RCB, pozostałe z listy zaufanych kluczy |
| 2 | czas wydania | 4 | unix, sekundy (UTC) |
| 6 | ważność | 2 | minuty od wydania, `1..65535` (ok. 45 dni). `0` = błąd formatu |
| 8 | podpis | 64 | Ed25519 (RFC 8032, czysty, bez prehash) |

## Co jest podpisane

```
signed = "FALA1" ‖ wersja|typ ‖ ID wiadomości ‖ treść ‖ ID nadawcy ‖ czas wydania ‖ ważność
```

- `"FALA1"` to 5 bajtów ASCII (`46 41 4c 41 31`). Prefiks nie leci w sygnale, ale bez niego podpis się nie zgadza, więc podpisu nie da się przenieść do innego protokołu (THREATS T10).
- Podpis obejmuje wersję (D6), typ, ID wiadomości, całą treść (w tym rejon, T5) i trzy pola stopki.
- **Numery ramek nie są podpisane.** Dzięki temu da się składać wiadomość z ramek z różnych powtórzeń nadania. Zmiana numeru daje najwyżej błąd składania, nigdy fałszywy komunikat.

## Weryfikacja (kolejność, BHL-29)

1. komplet ramek → 2. format (długość ≥ 72 B, znana wersja, ważność ≠ 0) → 3. znany nadawca → 4. podpis → 5. zakres (rejon w bboxie, typ w masce) → 6. czas.

Czas, gdzie `T = 300 s` to tolerancja zegara:

- `now < czas_wydania − T` → komunikat z przyszłości, **otwarte pytanie** poniżej,
- `now > czas_wydania + ważność·60 + T` → `expired`,
- w pozostałych przypadkach → `verified`.

## Wektor testowy 1

Klucz testowy to wektor 1 z RFC 8032. Klucz jest publiczny, więc **nigdy nie trafia na listę zaufanych kluczy w buildzie demo**.

```
seed (prywatny):  9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60
klucz publiczny:  d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a

wersja|typ:       11              (wersja 1, typ 1: kod typu do ustalenia w BHL-23)
ID wiadomości:    1234
treść:            018301002a      (5 B przykładowych, nieinterpretowane)
ID nadawcy:       0000
czas wydania:     6b154e40        (1796558400 = 2026-12-06T12:00:00Z)
ważność:          003c            (60 min)

signed:           46414c4131 11 1234 018301002a 0000 6b154e40 003c
podpis:           f424c1d17683ae15156049c887ad24a1845d894b8fd9cc138f867b0bad245f80
                  e312241042d5c5c4f2ae8786dcf89293a1969fcb8f23f2288ca53bfd91ac3903

strumień (treść ‖ stopka, 77 B):
018301002a 0000 6b154e40 003c f424c1d1…ac3903
```

Oczekiwany wynik dla klucza testowego na liście pod ID `0x0000`:
- `now = 1796558400` → `verified`,
- `now = 1796562301` (wydanie + 60 min + 301 s) → `expired`,
- dowolny zmieniony bajt w `signed` albo w podpisie → `invalid`.

## Otwarte pytania (decyzja zespołu w BHL-27)

1. Czas wydania z przyszłości (> 5 min): proponuję `invalid`. Taki komunikat jest albo podrobiony, albo nadany ze złym zegarem, i w obu przypadkach nie może wywołać alarmu.
2. Big-endian dla wszystkich pól: proponuję tak, bo to kolejność sieciowa i `DataView` w JS ma ją domyślnie.
3. Kodowanie `nr | liczba ramek` (od 0 czy od 1, i jak zapisać 16 ramek w 4 bitach) rozstrzyga BHL-23.
