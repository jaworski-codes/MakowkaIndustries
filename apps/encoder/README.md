# Konsola nadawcy: jak działa i dlaczego tak

Ten dokument opisuje aplikację desktopową Fali, czyli konsolę, z której sztab kryzysowy nadaje stan rejonu. Gdyby coś się tu nie zgadzało z innymi plikami, wiążący jest `packages/protocol/SPEC.md` (format ramek, treść, reguły nadawania). Podpis i klucze uzasadnia `packages/protocol/SECURITY.md`, a ataki i testy wymienia `packages/protocol/THREATS.md`. Aplikacja mobilna (odbiornik) ma osobny dokument w `apps/decoder`.

## 1. Problem

Gdy padnie prąd albo sieć komórkowa, sztab nadal musi powiedzieć ludziom, co robić i gdzie jest woda albo schron. Fala nadaje to dźwiękiem: z laptopa przez dowolny głośnik albo radio do telefonu, który nie ma internetu. Konsola musi więc:

- **działać bez internetu.** Mapa, kodowanie, podpis i dźwięk działają lokalnie na laptopie.
- **dać się obsłużyć w stresie.** Operator wybiera gotowe komunikaty ze słownika i stawia punkty na mapie, zamiast pisać wolny tekst.
- **nie wypuścić niczego bez podpisu.** Telefon pokazuje tylko komunikaty zweryfikowane kluczem nadawcy, więc konsola bez odblokowanego klucza nic nie nada.
- **liczyć się z każdym bajtem.** Modem akustyczny nadaje kilkadziesiąt bajtów na sekundę, więc konsola pokazuje, ile potrwa nadanie, i nie pozwala przekroczyć limitu ramek.

## 2. Rozwiązanie w skrócie

```
operator → stan rejonu (komunikaty + punkty) → podpis kluczem → ramki → ggwave → głośnik
```

- Operator składa **jeden stan rejonu**: do 15 komunikatów ze słownika, zasięg, tryb ćwiczeń i punkty na mapie. Każda nowa wiadomość zastępuje na telefonie całą poprzednią (SPEC, „Nadawanie”).
- Proces główny Electrona odszyfrowuje klucz hasłem, podpisuje stan, tnie go na ramki i zamienia na dźwięk. Okno aplikacji dostaje tylko gotowe próbki i podsumowanie, nigdy klucz.
- Dźwięk gra okno aplikacji przez WebAudio: **„Nadaj 2×”** (dwa przebiegi i koniec) albo **„Nadawaj w pętli”** (do zatrzymania).

## 3. Uruchomienie

Z roota repo:

```
npm install                          # cały monorepo (Node 22+)
npm run map:warsaw -w @fala/encoder  # mapa offline, raz, potrzebny internet
node tools/keys/keygen.mts           # klucz demo do keys/demo.key.enc, hasło co najmniej 12 znaków
npm run dev -w @fala/encoder         # konsola
```

- `keygen` wypisuje klucz publiczny w hex. Ten klucz musi trafić na listę zaufanych kluczy w aplikacji mobilnej, inaczej telefon odrzuci komunikaty z konsoli (rozdział 10).
- Inny plik klucza wskazuje zmienna `FALA_KEY_FILE`.
- Bez mapy konsola działa, a zakładka Punkty pokazuje komendę, którą trzeba uruchomić.
- `npm test -w @fala/encoder` uruchamia testy konsoli, a `npm run typecheck` sprawdza typy wszystkich paczek.

## 4. Ekrany

### Komunikaty (ekran startowy)

| Część | Co robi | Dlaczego tak |
|---|---|---|
| Słownik | 33 komunikaty z SPEC w grupach (Ogólne, Ewakuacja, Powódź…), z wyszukiwarką | Komunikat to 2 B kodu zamiast zdania. Telefon ma ten sam słownik, więc tekst nie leci w eterze. Wolnego tekstu nie ma, bo kosztowałby kilkadziesiąt razy więcej czasu nadawania. |
| Komunikaty w rejonie | Wybrane komunikaty w kolejności ważności, z przesuwaniem i usuwaniem, najwyżej 15 | Telefon pokazuje je w tej samej kolejności, najważniejszy na górze. Limit 15 wynika ze SPEC. |
| Zasięg | 20 km, 52 km, 100 km, 200 km albo cała Polska | Telefon poza tym kołem pokaże komunikaty jako dotyczące innego obszaru. Pięć wartości zamiast suwaka, bo operator nie powinien liczyć kilometrów. |
| Ćwiczenia | Przełącznik trybu ćwiczeń | Telefon oznacza taki stan plakietką „ĆWICZENIA”, więc można bezpiecznie testować na żywych ludziach. |
| Rozmiar | Bajty, liczba ramek i czas nadania (dla 2 przebiegów) | Operator widzi koszt każdego komunikatu i punktu, zanim cokolwiek nada. |
| Na telefonach | Podgląd ekranu telefonu | Plakietka „Zweryfikowano” pojawia się w podglądzie tylko podczas nadawania podpisanej wiadomości, tak jak na telefonie. |
| Nadawanie | Hasło do klucza, przyciski nadawania, numer i ważność nadawanej wiadomości | Rozdziały 5 i 6. |

### Punkty

- **Paleta 9 typów punktów** (woda, agregat, ładowanie, apteka, schron, paliwo, żywność, pomoc medyczna, punkt zbiórki) w kolejności kodów ze SPEC. Punkt stawia się kliknięciem w mapę albo przeciągnięciem z palety.
- **Okno punktu:** nazwa dla sztabu, godziny i stan (czynny, ograniczony, brak, zamknięty).
  - **Nazwa nie leci w eterze.** Służy tylko sztabowi. Telefon pokazuje typ punktu i jego miejsce na swojej mapie.
  - **Godziny co 30 minut.** Tyle mieści się w kodowaniu z SPEC. Kwadranse konsola odrzuca z wyjaśnieniem zamiast cicho zaokrąglać. Puste pola oznaczają całą dobę.
  - **Stan „brak”** to punkt, który stoi, ale chwilowo nic nie wydaje, np. skończyła się woda. Telefon odróżnia go od zamkniętego.
- **Położenie przyciągane do siatki 10 m**, czyli dokładności, którą dostaje telefon. Punkt dalej niż 20 km od środka rejonu konsola odrzuca, bo nie da się go zakodować.
- **Limit 15 ramek.** Konsola nie zapisze punktu, przez który stan rejonu nie zmieściłby się w 15 ramkach (SPEC), i mówi, co usunąć.
- Lista punktów obok mapy i panel nadawania są też na tej zakładce, więc po zmianie punktów nie trzeba przełączać ekranów.

### Historia

Zakładka jest pusta. Historia nadanych wiadomości jest poza MVP.

### Szkic stanu

Stan rejonu zapisuje się na bieżąco w pamięci okna (`localStorage`) i wraca po restarcie konsoli. Przy wczytaniu konsola odrzuca wszystko, czego protokół nie zakoduje: nieznane kody, duplikaty, punkty spoza zakresu i nadmiar ponad 15 ramek. Inaczej uszkodzony szkic wywaliłby interfejs przy starcie.

## 5. Nadawanie

| Tryb | Co robi | Kiedy |
|---|---|---|
| **Nadaj 2×** (domyślny) | podpisuje stan, gra go 2 razy i kończy | demo, jednorazowe ogłoszenie |
| **Nadawaj w pętli** | gra do zatrzymania i sam podpisuje nową wiadomość, gdy zmieni się stan albo zostanie mniej niż 15 min ważności | stała radiolatarnia, tak jak opisuje SPEC |

**Dlaczego 2 przebiegi.** Telefon składa wiadomość z ramek z różnych powtórzeń. Przy ok. 6% strat na ramkę 2 pełne przebiegi dają co najmniej 99% odbioru (SPEC, „Nadawanie”). Tę samą liczbę przebiegów pokazuje szacunek czasu nadania.

**Dlaczego pętla zostaje.** Telefon, który zacznie słuchać po dwóch przebiegach, nic nie dostanie. Pętla to zachowanie ze SPEC i właściwy tryb, gdy konsola ma nadawać bez przerwy, np. przez radio. Przy „Nadaj 2×” zmiana stanu w trakcie nadawania nie leci sama, więc trzeba nacisnąć przycisk jeszcze raz.

**Jedna wiadomość, wiele powtórzeń.** Proces główny pamięta podpisaną wiadomość dla bieżącego stanu. Powtórne „Nadaj” z tym samym stanem gra te same bajty i nie zużywa nowego ID. Nową wiadomość, czyli nowe ID, nowy czas wydania i nowy podpis, konsola tworzy tylko wtedy, gdy:

- zmienił się stan rejonu (w pętli dopiero 2 s po ostatniej edycji, żeby każde naciśnięcie klawisza nie zużywało ID),
- zostało mniej niż 15 min z 60 min ważności (pętla sprawdza to co minutę).

**Licznik ID wiadomości.** SPEC wymaga, żeby dwa różne komunikaty z tego samego klucza w tej samej minucie miały różne ID, bo inaczej telefon uzna drugi za powtórkę (`replayed`). Dlatego ID bierzemy z licznika, a nie losujemy:

- licznik jest w pliku `issue-key0.json` w katalogu danych aplikacji i przeżywa restart,
- konsola zapisuje go **zanim** ramki wyjdą z procesu głównego (zapis do pliku tymczasowego i podmiana), więc awaria w trakcie nadawania nigdy nie powtórzy ID,
- uszkodzony plik licznika blokuje podpisywanie, zamiast zaczynać od zera.

**Zegar.** Czas wydania nigdy się nie cofa: jeśli zegar komputera jest za ostatnią wiadomością, konsola zostawia poprzedni czas i ostrzega. Gdy zegar cofnął się o ponad 5 min (tolerancja z `verify()`), konsola odmawia podpisu, bo telefon i tak odrzuciłby taką wiadomość. Komunikat mówi, jak to naprawić.

**Dźwięk.** ggwave `audible-fastest` przy 48 kHz, jedna ramka na transmisję, 0,1 s ciszy między ramkami i między przebiegami (SPEC, „Nadawanie”). Szacunek czasu w konsoli używa zmierzonych stałych: 0,9 s na ramkę + 0,033 s na bajt.

**Zatrzymanie.** „Zatrzymaj nadawanie” przerywa przebieg w połowie, w obu trybach. Gdy konsola dopiero podpisuje, ten sam przycisk anuluje nadanie. Zablokowanie klucza zatrzymuje nadawanie i czyści zapamiętaną wiadomość.

## 6. Klucz i podpis

- **Klucz prywatny jest tylko w procesie głównym.** Okno aplikacji wysyła stan rejonu i dostaje próbki dźwięku oraz numer, czas i ważność wiadomości. Nawet błąd w interfejsie nie da dostępu do klucza.
- **Plik klucza zaszyfrowany hasłem** (format w `SECURITY.md`, rozdział 9). Hasło wpisuje się w panelu nadawania, a odblokowany klucz leży tylko w pamięci. „Zablokuj klucz” nadpisuje go zerami.
- **Złe hasło blokuje wszystko.** Nieudane odblokowanie zapomina też klucz odblokowany wcześniej, więc nie da się nadać „na starym” kluczu po pomyłce.
- **Konsola odrzuca klucz testowy ze SPEC.** Jest publiczny, więc podpisany nim komunikat mógłby podrobić każdy.
- **Podpis i kodowanie robi `packages/protocol`** (`buildBroadcast`). Konsola nie powiela logiki protokołu ani kryptografii (CLAUDE.md §7).
- **Jedna operacja naraz.** Podpisywanie i przygotowanie dźwięku idą w kolejce. Dwa równoległe podpisy mogłyby odczytać ten sam licznik i wydać to samo ID.

## 7. Mapa offline

- Wektorowa mapa Warszawy (Protomaps, dane OpenStreetMap) w jednym pliku `region.pmtiles` z czcionkami i ikonami, w `apps/encoder/resources/map`. Ten folder nie trafia do gita.
- Pobiera ją `tools/map/fetch-map.mjs` dla tego samego obszaru co mapa w telefonie, więc każdy punkt postawiony w konsoli ma na telefonie swój kafelek.
- Konsola czyta plik przez własny protokół `fala://` z obsługą zakresów bajtów (HTTP Range), bez serwera i bez internetu.
- Mapa pokazuje tylko ulice i ich nazwy. Sklepy, numery domów i oznaczenia dróg są ukryte, bo zasłaniały pinezki.
- Wyszukiwarki ulic nie ma. Przeszukiwała tylko kafelki widoczne na ekranie i nie radziła sobie z polskimi znakami, więc zwykle nic nie znajdowała (PR #58).

## 8. Architektura

```
apps/encoder/src/
  main/       proces główny: okno, klucz, licznik, podpis, dźwięk, pliki mapy
  preload/    most: 4 wywołania IPC wystawione jako window.fala
  renderer/   interfejs React: ekrany, stan szkicu, odtwarzanie WebAudio
  audio/      ggwave: ramki ↔ próbki, WAV, narzędzie CLI
```

| Plik | Rola |
|---|---|
| `main/signer.ts` | odblokowanie klucza, licznik ID, podpis przez `buildBroadcast` |
| `main/issue.ts` | następne ID i czas wydania, reguły zegara |
| `main/broadcast.ts` | zapamiętana wiadomość dla stanu, ponowny podpis poniżej 15 min |
| `main/signing.ts` | kanały IPC `key:*` i `broadcast:prepare` |
| `main/mapFiles.ts` | protokół `fala://` dla mapy |
| `renderer/src/hooks/useBroadcast.ts` | tryby 2× i pętla, odtwarzanie przebiegów |
| `renderer/src/domain/` | słownik, punkty, szacunek czasu, walidacja szkicu |
| `audio/ggwave.ts` | `framesToSamples` i `decodeSamples` |

**Bezpieczeństwo okna.** Okno działa z izolacją kontekstu i w piaskownicy, z polityką CSP bez zewnętrznych źródeł. Nawigacja jest zablokowana, a linki otwiera tylko przeglądarka systemowa i tylko po `https`. Proces główny przyjmuje wywołania IPC tylko z własnego okna.

**Interfejs: atomic design** (CLAUDE.md §7): `atoms` bez stanu, `molecules` składające atomy, `organisms` ze stanem, `screens` z danymi. Stan szkicu i nadawania jest nad ekranami, więc przełączenie zakładki nie zatrzymuje nadawania ani nie blokuje klucza. Kolory i typografia pochodzą z `packages/tokens`, wspólnych z aplikacją mobilną.

**Narzędzie CLI** do pracy bez okna:

```
npm run audio -w @fala/encoder -- wav <out.wav> <ramka-hex>...   # jeden przebieg do pliku
npm run audio -w @fala/encoder -- play <ramka-hex>...            # pętla na głośniku (macOS)
npm run audio -w @fala/encoder -- decode <in.wav>                # ramki usłyszane w nagraniu
```

## 9. Jak sprawdzamy, że to działa

- **Testy w `npm test -w @fala/encoder`:**
  - **dźwięk (`audio/audio.test.ts`):** wektor 3 ze SPEC przechodzi przez ramki → WAV → ramki bit w bit i się weryfikuje, każdy przebieg pętli jest słyszalny, nagranie dekoduje się przy 22–96 kHz, czas nadania mieści się w szacunku ze SPEC.
  - **podpis (`main/signer.test.ts`):** podpisany stan weryfikuje się kluczem publicznym, złe hasło niczego nie podpisuje, licznik przeżywa restart, równoległe podpisy dostają różne ID, klucz testowy i uszkodzony licznik są odrzucane.
  - **licznik (`main/issue.test.ts`):** zawinięcie `u16`, czas nigdy się nie cofa, granica 300 s.
  - **nadawanie (`main/broadcast.test.ts`):** ten sam stan nie jest podpisywany drugi raz, zmieniony dostaje następne ID, ponowny podpis poniżej 15 min, po zablokowaniu klucza nic nie zostaje w pamięci.
  - **interfejs (`renderer/src/domain/*.test.ts`):** szacunek czasu zgodny z tabelą w SPEC, punkty na siatce 10 m przechodzą przez kodek protokołu, uszkodzony szkic nie wywala aplikacji.
- **Aplikacja w działaniu:** przy każdym PR uruchamiamy konsolę z tymczasowym kluczem testowym (`FALA_KEY_FILE`) i sterujemy nią skryptem przez Chrome DevTools Protocol. Skrypt liczy przebiegi, które naprawdę zagrały, i sprawdza teksty w panelu. Wyniki są w sekcji Verify każdego PR.
- **Pomiar w eterze** (głośnik → mikrofon iPhone'a, straty ramek, przepływność) jest w BHL-90.

## 10. Czego konsola nie robi

- **Jeden rejon, Warszawa.** Środek rejonu i obszar mapy są stałe. Nadawanie kilku rejonów w jednej pętli i wplatanie komunikatów o zasięgu ponad 20 km po każdej wiadomości rejonowej (SPEC) nie są zrobione.
- **Bez stref na mapie.** Protokół koduje obszary (np. strefę zalewową), ale konsola ich jeszcze nie rysuje.
- **Bez historii** nadanych wiadomości.
- **Bez instalatora.** Konsolę uruchamia się z repo (`npm run dev`), pakowania aplikacji nie ma.
- **Telefon nie ufa jeszcze kluczowi demo** (BHL-84). Aplikacja mobilna ma na liście tylko klucz testowy, a konsola tego klucza nie przyjmuje. Do pełnego toru konsola → telefon klucz publiczny z `keygen` musi trafić do `apps/decoder/src/data/trustedKeys.ts`.
- **Słownik jest skopiowany** ze SPEC do `renderer/src/domain/alerts.ts`. Docelowo powinien być w `packages/protocol`, wspólny z telefonem.
- **Jeden klucz, ID `0x00`.** Kilku nadawców na jednym laptopie konsola nie obsługuje. Kluczem może podpisywać tylko jeden encoder, bo każdy ma własny licznik ID (SPEC).
- **Zagłuszanie i słaby głośnik:** konsola nie wie, czy ktoś usłyszał komunikat. Kanał jest jednokierunkowy.

## 11. Historia decyzji

| Kiedy | Co | Gdzie |
|---|---|---|
| BHL-16 (anulowany) | Pierwszy plan: najpierw konsola w terminalu, GUI później. Zastąpiony aplikacją Electron z BHL-59 | Linear BHL-16, BHL-59 |
| BHL-59 | Wspólne design tokeny dla konsoli i telefonu w `packages/tokens` | PR #40 |
| BHL-59 | Mapa offline (Protomaps, PMTiles) zamiast kafelków z internetu | PR #37, #48 |
| BHL-59 | Szkielet konsoli w Electronie, model stanu rejonu z protokołu | PR #42 |
| BHL-59 | Komunikaty ze słownika zamiast wolnego tekstu, walidacja zapisanego szkicu | PR #46 |
| BHL-59 | Punkty na mapie: paleta, okno, lista; nazwa punktu nie leci w eterze | PR #49 |
| BHL-71 | Konwerter ramki ↔ dźwięk ggwave, WAV i CLI w encoderze | PR #41 |
| BHL-82 | Zaszyfrowany plik klucza i `keygen` w `packages/protocol` | PR #38 |
| BHL-83 | Podpis tylko w procesie głównym, klucz nigdy nie trafia do okna | PR #51 |
| BHL-88 | Pętla nadawania, licznik ID zapisywany przed nadaniem, ponowny podpis poniżej 15 min ważności; dźwięk przez WebAudio w oknie | PR #52 |
| BHL-88 | Wybór zasięgu komunikatów (5 wartości) | PR #53 |
| BHL-59 | Mapa tylko z ulicami, panel nadawania także na zakładce Punkty, nowy układ Komunikatów | PR #57 |
| BHL-59 | „Nadaj 2×” jako domyślny tryb obok pętli ze SPEC; usunięta wyszukiwarka ulic | PR #58 |
