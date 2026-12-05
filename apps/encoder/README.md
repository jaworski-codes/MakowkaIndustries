# Encoder (CLI sztabu)

Komunikat → `packages/protocol` (ramki + podpis) → ggwave → głośnik albo WAV. Pola i rozmiary według arkusza „Fala – protokół v1 (pola)”. Format bajtów ustala `packages/protocol/SPEC.md`; CLI zamienia tylko czytelne wejście na pola.

## Komendy

```
fala send alert  --code <kod> --region <rejon> [--object <id> | --point <lat,lon>] --valid <czas> [--exercise]
fala send points --file <punkty.json> [--replace]
fala send zone   --file <strefa.json>                  # stretch, poza MVP BHL-16
fala listen      [--in <plik.wav>]
```

Opcje wspólne dla `send`:

| Opcja | Domyślnie | Co robi |
|---|---|---|
| `--key <plik\|attacker>` | `keys/rcb.key` | klucz do podpisu (plik zaszyfrowany hasłem, poza repo); `attacker` = obcy klucz do sceny „Atak” |
| `--out <plik.wav>` | brak | zamiast grać, zapisuje WAV |
| `--issued <czas>` | teraz | czas wydania, np. `-2h`; nagranie z minioną ważnością (T13) |
| `--repeat <n>` | 2 | ile razy nadać całą sekwencję ramek |
| `--dry-run` | | tylko podgląd, bez dźwięku |
| `--yes` | | bez pytania „Nadać? [t/N]” |

Wartości:
- `--code`: nazwa ze słownika (`stay-home`) albo hex (`0xC103`: waga 2 bity + kategoria 6 bitów, nr komunikatu).
- `--region`: kod rejonu ze słownika (`WAW-SROD`) albo liczba 0–65535.
- `--point lat,lon`: CLI liczy dx, dy w metrach od środka rejonu; wymaga `--region`. Poza ±32 km jest błąd.
- `--valid`: `30m`, `4h`, `2d`; zapisywane w minutach, max 65535 (~45 dni).
- Godziny w JSON: `HH:MM` co 15 minut (sloty 0–95).

## Przykłady

```
fala send alert --code stay-home --region WAW-SROD --valid 4h
fala send alert --code go-to-shelter --region WAW-SROD --object 1203 --valid 2h --exercise
fala send points --file examples/punkty.json --replace
fala send alert --code all-clear --region WAW-SROD --valid 1h --key attacker     # scena „Atak”
fala send alert --code stay-home --region WAW-SROD --valid 1h --issued -3h --out old.wav   # T13
fala listen
```

## Podgląd przed nadaniem

```
ALERT   stay-home  (waga: wysoka)   rejon WAW-SROD
nadawca 0x0000 RCB                  ważny do 18:00 (4h)
rozmiar 81 B → 1 ramka → ~6 s × 2 powtórzenia ≈ 12 s
Nadać? [t/N]
```

## Wyjście `listen`

```
[19:42:10] ramka 1/2 (id 3fa1)
[19:42:16] ramka 2/2 (id 3fa1) → złożono 203 B
PUNKTY  20 punktów, rejon WAW-SROD, zastąp listę   nadawca 0x0000 RCB   VERIFIED
```

Statusy: `VERIFIED`, `UNVERIFIED` (zły podpis albo nieznany klucz), `EXPIRED` (ważność minęła), `INVALID` (śmieciowe bajty).

## Pliki JSON

- `examples/punkty.json`: `type`, `status` (`active` / `limited` / `none` / `closed`), położenie przez `at` [lat, lon] albo `object` (ID ze słownika), opcjonalnie `hours` [od, do].
- `examples/strefa.json`: `code`, `vertices` [[lat, lon], …], opcjonalnie `assembly` (`object` albo `at`).
