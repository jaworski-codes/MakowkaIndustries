# Bench: speaker → iPhone mic (BHL-90)

Pomiar skuteczności i przepływności toru akustycznego Fali: głośnik komputera → powietrze → mikrofon iPhone'a → natywny moduł ggwave → `packages/protocol`. Bez radia i bez sieci; Metro służy tylko do zbierania logów.

## Metoda

- **Sygnał.** Jeden przebieg to wektory 2–4 ze `SPEC.md`: 4 ramki (81, 140, 57 i 90 B), czyli 3 wiadomości (dwie jednoramkowe i jedna dwuramkowa), z przerwą 0,1 s między ramkami i 1 s między przebiegami. Jeden przebieg trwa 15,3 s.
- **Odbiór.** Decoder (dev build) loguje każdą ramkę w hex z czasem i poziomem sygnału (`[fala] frame …`), a każdą wykrytą, ale nieodczytaną transmisję jako `[fala] undecoded …`.
- **Analiza.** Ramki odebrane łączymy z wysłanymi po treści (zegary telefonu i komputera nie są zsynchronizowane). Wiadomości składa `Assembler`, a `verify()` sprawdza je kluczem testowym ze SPEC. Każde powtórzenie liczy się osobno.
- **Definicje.** Ramka stracona = wysłana − odebrana z dokładnie tymi samymi bajtami. Przepływność netto = poprawne bajty ramek × 8 / czas od pierwszej do ostatniej linii logu.

```
B="node --experimental-transform-types --import ./tools/bench/ts-hook.mjs tools/bench"
$B/make-wav.mts 30 local/bench-30.wav         # plik do odtworzenia (local/ jest w .gitignore, WAV ma ok. 88 MB)
$B/analyze.mts local/<log z Metro> 30         # wyniki
```

## Wyniki: 1 m, 30 przebiegów (2026-12-06, 06:33–06:41)

Telefon 1 m od głośnika. Przez pierwsze 20 przebiegów w pomieszczeniu była cisza. Przez ostatnie 10 przebiegów ktoś prowadził rozmowę bezpośrednio przy mikrofonie telefonu. Głośności i modelu głośnika nie zanotowano.

| Odcinek | Ramki odebrane | Straty | `undecoded` | Średni peak |
|---|---|---|---|---|
| przebiegi 1–20, cisza | 80/80 | **0%** | 1 | −27,0 dBFS |
| przebiegi 21–30, rozmowa przy mikrofonie | 23/40 | **42,5%** | 6 | −25,3 dBFS |
| razem | 103/120 | 14,2% | 7 | |

- **Ramki z błędnymi bajtami: 0.** ggwave nie oddał ani jednej przekłamanej ramki: ramka dociera cała albo wcale. Weryfikacja nie odrzuciła żadnej złożonej wiadomości (76 `verified`, 0 odrzuconych).
- **Na ramkę (cały pomiar):** 81 B: 25/30, 140 B: 24/30, 57 B: 27/30, 90 B: 27/30. Przy 30 próbach to za mało, żeby wiązać straty z długością ramki.
- **Przepływność netto:** 164 bit/s w całym pomiarze. Bez strat górna granica dla tego sygnału to ok. 180 bit/s (368 B w 16,3 s z przerwą między przebiegami).
- **Czas do pierwszej wiadomości: niezmierzony.** Skrypt liczy czas i przepływność od pierwszej odczytanej ramki, nie od startu nadawania, bo log nie ma czasu startu z nadajnika. Gdy pierwsza ramka to wiadomość jednoramkowa, wychodzi 0,0 s; gdyby zginęły pierwsze ramki, czas wyszedłby krótszy, a przepływność trochę wyższa. Tutaj pierwsza ramka przebiegu 1 dotarła, ale czas liczony od jej końca pomija jej trwanie (ok. 2,5 s z 459 s), więc przepływność jest zawyżona o niecały 1%.
- **`undecoded` nie zawsze oznacza stratę.** W ciszy była 1 taka linia przy komplecie 80/80 ramek, więc ggwave czasem wykrywa transmisję w samym hałasie.

## Wnioski

- **Przy 1 m w ciszy tor działa bez strat** (80/80). To mniej niż „~6% strat na ramkę” zapisane w SPEC, ale przy 80 próbach przedział niepewności jest szeroki (do ok. 4,5% strat przy 95% ufności), więc SPEC poprawiamy dopiero po kolejnych seriach.
- **Mowa przy mikrofonie jest głównym zagrożeniem dla odbioru.** Pasmo AUDIBLE_FASTEST pokrywa się z pasmem mowy. Przy rozmowie przy telefonie strata sięga ok. 40%. Obronę dają powtórzenia: składanie ramek z różnych przebiegów sprawia, że wiadomość i tak dociera, tylko później.
- **Zalecenie operacyjne:** telefon w odległości do 1 m od głośnika i bez rozmowy przy mikrofonie w trakcie odbioru. Większych odległości jeszcze nie mierzyliśmy (scenariusze poniżej).

## Do zmierzenia

| Scenariusz | Przebiegi | Status |
|---|---|---|
| 1 m, cisza | 30 | zmierzone (przebiegi 1–20 jako cisza) |
| 1 m, rozmowa przy mikrofonie | 10 | zmierzone (przebiegi 21–30) |
| 0,5 m, cisza | 10 | — |
| 3 m, cisza | 10 | — |
| 0,5 / 1 / 3 m, stały szum w tle | 10 | — |
| przerwa w nagraniu (składanie z powtórzeń) | 10 | — |
