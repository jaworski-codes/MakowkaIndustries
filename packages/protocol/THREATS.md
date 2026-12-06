# THREATS.md: model zagrożeń Fali

Format ramki, stopki, weryfikacji i reguły odbioru opisuje `SPEC.md`. Każdy atak oznaczony jako MVP ma test, którego nazwa zaczyna się od ID ataku: T1–T8 w `src/auth.test.ts`, T9 i T13 przy składaniu ramek i porównaniu stanów, które też są w `packages/protocol` (BHL-58).

## Klucze i kto je ma

| Klucz | Kto ma | Gdzie |
|---|---|---|
| prywatny nadawcy (32 B) | tylko operator encodera danego nadawcy (`0x00` = RCB, `0x01…` = kolejni nadawcy) | laptop z encoderem, plik zaszyfrowany hasłem, **nigdy w repo** (`.gitignore`) |
| publiczny nadawcy (96 B) | każdy | wbudowany w aplikację jako lista `ID klucza → klucz` |
| testowy (wektor 1 w SPEC) | każdy (jest w repo) | tylko testy, nigdy na liście w buildzie demo |

Aplikacja nie przyjmuje kluczy przez dźwięk. Nowy nadawca oznacza nowy build aplikacji.

## Ataki

| ID | Atak | Obrona | Wynik | MVP |
|---|---|---|---|---|
| T1 | Podrobienie komunikatu bez klucza prywatnego | podpis BLS kluczem z listy | `invalid` | tak |
| T2 | Zmiana bajtu po drodze (treść, rejon, czas, ważność, typ, ID wiadomości) | wszystko oprócz numerów ramek jest podpisane | `invalid` / `unknown_sender` | tak |
| T3 | Odtworzenie starego nagrania po upływie ważności | czas wydania i ważność są podpisane | `expired` | tak |
| T4 | Odtworzenie nagrania w czasie ważności | zbiór `seen` w decoderze | `replayed` (bez drugiego alarmu) | tak |
| T5 | Przeniesienie podpisu z innego protokołu lub wersji | DST `FALA1…` w hash-to-curve, wersja podpisana | `invalid` | tak |
| T6 | Komunikat od nieznanego nadawcy | lista zaufanych kluczy | `unknown_sender` | tak |
| T7 | Czas wydania w przyszłości (komunikat „na zapas”) | tolerancja zegara 300 s | `invalid` | tak |
| T8 | Śmieciowe bajty z mikrofonu, zepsuty punkt krzywej | walidacja długości i pól, `try` przy dekodowaniu punktu | `malformed` / `invalid`, bez wyjątku | tak |
| T9 | Podmiana numerów ramek | numery niepodpisane celowo | najwyżej błąd składania, nigdy fałszywy komunikat | tak (test w BHL-58) |
| T10 | Wyciek klucza prywatnego | szyfrowanie pliku hasłem; odwołania kluczy poza MVP | — | nie |
| T11 | Zagłuszanie | brak (fizyka) | brak odbioru | nie |
| T12 | Fałszywa aplikacja z podmienioną listą kluczy | dystrybucja przez sklep; poza zakresem protokołu | — | nie |
| T13 | Cofnięcie stanu rejonu: zagłuszenie bieżącej pętli i odtworzenie starszej, wciąż ważnej wiadomości STAN (np. pustej, czyli „nic nie obowiązuje”) | telefon trzyma znacznik najnowszego `(czas wydania, ID wiadomości)` dla każdej pary `(ID klucza, środek rejonu)`, **także po wygaśnięciu stanu i po restarcie** (zapis na dysku), i ignoruje wszystko starsze; UI pokazuje czas wydania stanu („stan na 12:00”) | starsza wiadomość ignorowana; okno ataku tylko dla telefonu, który nie odebrał jeszcze nowszej, i najwyżej na czas ważności | tak (reguła w SPEC „Odbiór” krok 4, PR #15; test w `packages/protocol`, BHL-58) |
| T14 | Zatruwanie składania: wstrzykiwanie w każdej pętli fałszywej ramki z tym samym ID wiadomości i numerem, żeby prawdziwa wiadomość nigdy się nie złożyła | brak; nowsza ramka zastępuje starszą w buforze, a złożona wiadomość nie przechodzi `verify()` | brak odbioru, nigdy fałszywy komunikat (skutek jak T11, koszt podobny) | nie |
| T15 | Zalewanie: dużo ramek z różnymi ID (bufory składania) albo pełnych podróbek z zaufanym ID klucza (weryfikacje BLS) | przepustowość modemu: najkrótsza ramka trwa ok. 1,1 s, a najkrótsza podróbka, która dochodzi do sprawdzenia podpisu (4 B nagłówka + 1 B treści + 53 B stopki = 58 B w eterze), ok. 2,8 s; bufory usuwane po 5 min bez nowej ramki; assembler trzyma najwyżej 64 bufory (`MAX_BUFFERS`), a przy pełnym limicie usuwa ten, który najdłużej nie dostał ramki | najwyżej 64 bufory i łącznie ok. 40 KB: bajty ogranicza czas nadawania (ok. 270 ramek po ≤ 136 B w 5 min), bo jeden bufor mieści do 15 ramek. Mniej niż 1 weryfikacja BLS na sekundę (ok. 0,35/s). Zalew może wyrzucić częściowo złożoną prawdziwą wiadomość tylko wtedy, gdy między jej ramkami przyjdzie ponad 64 fałszywe bufory (ok. 70 s), więc najwyżej opóźnia odbiór do kolejnego powtórzenia | nie |

## Znane ograniczenia

- **Powtórka w czasie ważności niesie prawdziwą treść.** Podpis nie odróżni jej od retransmisji nadawcy. Przed podwójnym alarmem chroni lista kodów, które już dały alarm, zapisana na dysku razem ze znacznikiem i stanem (SPEC, „Zasięg alertów”), więc powtórka nie dzwoni drugi raz także po restarcie aplikacji. `seen` tylko odróżnia powtórkę (`replayed`) od pierwszego odbioru.
- **Zegar telefonu.** Bez sieci telefon liczy czas z własnego zegara. Jeśli zegar uciekł o więcej niż ±5 min, prawdziwy komunikat dostanie `invalid` lub `expired`. To błąd bezpieczny, bo nie wywoła alarmu.
- **Wydajność.** Weryfikacja BLS trwa na laptopie ok. 35 ms w Node z JIT i ok. 51 ms bez JIT (`node --jitless`, najbliższy odpowiednik Hermesa). Na iPhonie szacunkowo 0,1–0,3 s, niemierzone (decyzja zespołu).
- **Zweryfikowany stan może zdjąć alarm.** Od kiedy nowszy STAN zastępuje starszy w całości, atak T13 może pokazać prawdziwe, ale nieaktualne „nic nie obowiązuje” na telefonie, który nie odebrał nowszej wiadomości. To jedyny przypadek bez wycieku klucza i bez błędu nadawcy, w którym atak daje coś więcej niż brak odbioru. Dlatego znacznik najnowszego stanu musi przeżyć restart i wygaśnięcie, a UI musi pokazywać wiek stanu.
- **Jeden licznik ID na klucz.** ID wiadomości z licznika jest unikalne tylko wtedy, gdy kluczem podpisuje jeden encoder z jednym licznikiem. Dwa encodery z tym samym kluczem mogą wydać to samo ID w tej samej minucie: drugi komunikat dostanie `replayed`, a remis w porównaniu stanów będzie przypadkowy.
- **Klucze nie mają zakresu obszaru.** Rejon to środek podany w wiadomości (BHL-58), więc każdy zaufany klucz może nadać stan w dowolnym miejscu. W demo jest jeden klucz, więc to bez znaczenia. Obrona nie kosztuje bajtów: przy kluczu na liście w aplikacji można trzymać dozwolony obszar i sprawdzać, czy środek w nim leży (taki status `out_of_scope` był w niezmergowanym projekcie z BHL-27).
- **Alarm bez pozycji przy `R = 0`.** Telefon bez pozycji (żadnej albo starszej niż 30 min, np. cały dzień w budynku) daje alarm dla każdej zweryfikowanej wiadomości lokalnej (`R = 0`), także usłyszanej z radia ogólnopolskiego dla innego rejonu. Przyjmujemy to, bo radio nadaje tylko rejony objęte kryzysem (SPEC, „Zasięg alertów”), a cichy alert ewakuacji jest gorszy. Pozycja młodsza niż 30 min może być nieaktualna o kilkadziesiąt km (jazda samochodem), więc przy granicy promienia alarm może się nie włączyć albo włączyć niepotrzebnie.
- **Wyciek klucza a promień alertów (część T10).** Od BHL-58 wiadomość niesie promień alertów do 508 km, więc wykradzionym kluczem da się jedną wiadomością wywołać alarm w całej Polsce. Alarm wymaga `verified` albo `replayed` i pozycji (< 30 min) w promieniu, a bez pozycji przy `R = 0` włącza się zawsze. Wykradziony klucz i jedna wiadomość `R = 0` w radiu ogólnopolskim dają więc alarm na każdym telefonie bez świeżej pozycji, niezależnie od środka rejonu. Ograniczenie maksymalnego promienia dla danego klucza w aplikacji nie kosztowałoby bajtów (jak zakres obszaru wyżej).
- **Wyciek klucza a pętla nadawania (część T10).** Pętla powtarza identyczne bajty z pierwotnym czasem wydania. Atakujący z wykradzionym kluczem podpisuje wiadomość z czasem „teraz”, więc wygrywa z prawdziwą do jej następnego przepodpisania (zmiana stanu albo < 15 min ważności).
- **Rejon zmieniony przez przesunięcie środka.** Stan jest kluczowany parą (klucz, dokładne 6 B środka). Jeśli nadawca przesunie środek rejonu, stara wiadomość ze starym środkiem nie jest „starsza” od nowej, tylko dotyczy innego rejonu. Do końca jej ważności da się ją powtórką pokazać obok nowej, np. nieaktualne „nic nie obowiązuje” obok ewakuacji. Dlatego nadawca nie przesuwa środka raz nadanego rejonu (wymóg z SPEC).
- **Zegar encodera do przodu.** Jeśli jedna prawdziwa wiadomość zostanie wydana z czasem z przyszłości (w granicach tolerancji 5 min), jej znacznik wygrywa z nowszymi prawdziwymi stanami, dopóki zegar nadawcy ich nie dogoni, czyli maks. ok. 5 min plus odchyłka zegara telefonu, który ją przyjął. Encoder powinien mieć zsynchronizowany zegar. Odwrotny przypadek (zegar encodera cofnięty) obsługuje reguła z SPEC: czas wydania nigdy się nie cofa.
- **Delegacja kluczy (poza v1).** Wiadomość z kluczem publicznym BLS (96 B) plus polami i stopką (53 B) nie zmieści się w 136 B danych jednej ramki, więc zajmie 2 ramki.
