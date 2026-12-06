# Fala Konsola: aplikacja nadawcy

Konsola to aplikacja na laptopa, z której sztab kryzysowy mówi ludziom, co robić, gdy nie działa internet ani sieć komórkowa. Operator wybiera komunikaty („Zagrożenie powodziowe”, „Przegotuj wodę przed piciem”) i zaznacza na mapie punkty pomocy. Konsola podpisuje to kluczem sztabu i zamienia w dźwięk. Telefon z aplikacją Fala słyszy go z głośnika albo radia, sprawdza podpis i pokazuje komunikaty, także bez zasięgu.

![Ekran Komunikaty: słownik, komunikaty w rejonie, podgląd telefonu i panel nadawania](docs/komunikaty.png)

Aplikacja mobilna (odbiornik) ma osobny dokument w `apps/decoder`. Format bajtów opisuje `packages/protocol/SPEC.md`, a podpis i klucze `packages/protocol/SECURITY.md`.

## Jak to działa

```mermaid
flowchart LR
  A[Operator wybiera<br/>komunikaty i punkty] --> B[Stan rejonu]
  B --> C[Podpis<br/>kluczem sztabu]
  C --> D[Ramki<br/>do 140 B]
  D --> E[Dźwięk ggwave]
  E --> F((Głośnik<br/>albo radio))
  F --> G[Telefon: Słuchaj,<br/>weryfikacja, ekran]
```

- **Wszystko działa offline:** mapa, kodowanie, podpis i dźwięk liczą się na laptopie.
- **Jedna wiadomość opisuje cały rejon.** Nowa wiadomość zastępuje na telefonie poprzednią w całości, więc odwołanie alertu to po prostu stan bez tego alertu.
- **Każdy bajt kosztuje czas.** Modem akustyczny nadaje kilkadziesiąt bajtów na sekundę. Dlatego zamiast tekstu leci 2-bajtowy kod ze słownika, który telefon ma u siebie, a konsola na bieżąco pokazuje, ile potrwa nadanie.

## Szybki start

Z roota repo (Node 22+):

```
npm install
npm run map:warsaw -w @fala/encoder   # mapa offline, raz, potrzebny internet
node tools/keys/keygen.mts            # klucz sztabu do keys/demo.key.enc, hasło min. 12 znaków
npm run dev -w @fala/encoder          # uruchamia konsolę
```

`keygen` wypisuje też klucz publiczny. Telefon musi go mieć na liście zaufanych, inaczej odrzuci komunikaty z konsoli (patrz [Gdy coś nie działa](#gdy-coś-nie-działa)). Inny plik klucza można wskazać zmienną `FALA_KEY_FILE`.

## Pierwsze nadanie krok po kroku

1. **Odblokuj klucz.** W panelu *Nadawanie* wpisz hasło do klucza. Bez tego konsola niczego nie podpisze ani nie nada.
2. **Wybierz komunikaty.** Na zakładce *Komunikaty* kliknij pozycje w słowniku po lewej (jest wyszukiwarka). Trafiają na listę *Komunikaty w rejonie*, gdzie strzałkami ustawiasz kolejność: najważniejszy na górze, najwyżej 15.
3. **Ustaw zasięg i tryb.** Wybierz zasięg (20 km, 52 km, 100 km, 200 km albo cała Polska). Na próbę włącz *Tryb ćwiczeń*: telefony oznaczą wszystko plakietką „ĆWICZENIA”.
4. **Dodaj punkty pomocy (opcjonalnie).** Na zakładce *Punkty* przeciągnij pinezkę na mapę, np. wodę albo schron, i uzupełnij godziny i stan.
5. **Sprawdź podgląd.** *Na telefonach* pokazuje dokładnie to, co zobaczą ludzie, a pod listą widać rozmiar i czas nadania.
6. **Nadaj.** Kliknij **Nadaj 2×**. Konsola podpisze stan, zagra go dwa razy przez głośnik i sama skończy. Na telefonie wystarczy wcześniej nacisnąć „Słuchaj”.

## Ekrany

### Komunikaty

- **Słownik:** 33 gotowe komunikaty w grupach (Ogólne, Ewakuacja, Powódź, Skażenie…). Wolnego tekstu nie ma celowo, bo zdanie kosztowałoby kilkadziesiąt razy więcej czasu nadawania niż kod.
- **Komunikaty w rejonie:** kolejność na tej liście to kolejność na telefonie.
- **Zasięg:** telefon poza tym kołem pokaże komunikaty jako dotyczące innego obszaru.
- **Tryb ćwiczeń:** pozwala testować na żywych ludziach bez ryzyka, że ktoś weźmie ćwiczenie za prawdziwy alarm.
- **Na telefonach:** podgląd ekranu telefonu. Plakietka „Zweryfikowano” pojawia się tylko podczas nadawania podpisanej wiadomości, tak jak na telefonie.

### Punkty

![Ekran Punkty: paleta pinezek, mapa Warszawy z punktami i lista punktów w rejonie](docs/punkty.png)

- **9 typów punktów:** woda, agregat, ładowanie telefonów, apteka, schron, paliwo, jedzenie, punkt medyczny, punkt zbiórki. Pinezkę przeciąga się na mapę albo klika w palecie, a potem w mapę.
- **Stan punktu:** czynny, ograniczony, brak (punkt stoi, ale np. skończyła się woda) albo zamknięty.
- **Lista punktów** obok mapy. Kliknięcie otwiera punkt do edycji, a pod listą jest panel nadawania, więc po zmianach nie trzeba wracać na *Komunikaty*.

![Okno punktu: nazwa dla sztabu, godziny i stan](docs/punkt.png)

- **Nazwa nie leci w eterze.** Służy tylko sztabowi, telefon pokazuje typ punktu i miejsce na swojej mapie.
- **Godziny co pół godziny.** Tak koduje je protokół. Konsola odrzuca kwadranse z wyjaśnieniem, zamiast cicho zaokrąglać. Puste pola oznaczają całą dobę.
- **Położenie z dokładnością do 10 m**, czyli tak, jak zobaczy je telefon. Punkt dalej niż 20 km od środka rejonu się nie zmieści.

### Historia

Na razie pusta (patrz [Czego jeszcze nie ma](#czego-jeszcze-nie-ma)).

Wszystko, co operator ustawi, zapisuje się na bieżąco i wraca po ponownym uruchomieniu konsoli.

## Nadawanie: 2× czy w pętli

| Przycisk | Co robi | Kiedy używać |
|---|---|---|
| **Nadaj 2×** | podpisuje stan, gra go dwa razy i kończy | jednorazowe ogłoszenie, demo |
| **Nadawaj w pętli** | gra bez przerwy do zatrzymania | stałe nadawanie, np. przez radio |

**Dlaczego dwa razy.** Telefon składa wiadomość z kawałków (ramek) z różnych powtórzeń. Przy ok. 6% zgubionych ramek dwa pełne przebiegi dają co najmniej 99% szans na odbiór.

**Kiedy pętla.** Telefon, który zacznie słuchać po dwóch przebiegach, nic już nie usłyszy. W pętli konsola sama dba o aktualność: po zmianie stanu (2 s po ostatniej edycji) albo gdy do końca 60-minutowej ważności zostaje mniej niż 15 minut, podpisuje nową wiadomość i gra już ją. Przy „Nadaj 2×” zmiana w trakcie nadawania nie leci sama, trzeba nacisnąć przycisk jeszcze raz.

**Bez marnowania numerów.** Powtórne nadanie tego samego stanu gra dokładnie te same bajty. Nowy numer wiadomości, nowy czas i nowy podpis powstają tylko przy zmianie stanu albo kończącej się ważności.

*Zatrzymaj nadawanie* przerywa w każdej chwili. Zablokowanie klucza też zatrzymuje nadawanie.

## Bezpieczeństwo

- **Każdy komunikat jest podpisany.** Telefon pokazuje treść tylko wtedy, gdy podpis pasuje do klucza sztabu. Ktoś z własnym głośnikiem nie podrobi komunikatu.
- **Klucz jest zaszyfrowany hasłem** i odblokowuje się go tylko na czas pracy. *Zablokuj klucz* wymazuje go z pamięci.
- **Klucz nie opuszcza procesu, który podpisuje.** Okno aplikacji dostaje tylko gotowy dźwięk, więc nawet błąd w interfejsie nie da dostępu do klucza.
- **Konsola nie przyjmie publicznego klucza testowego** z dokumentacji, bo podpisany nim komunikat mógłby podrobić każdy.
- **Numery wiadomości się nie powtarzają**, także po awarii i restarcie, więc telefon nie weźmie nowego komunikatu za powtórkę starego.

Szczegóły (schemat BLS12-381, 53-bajtowa stopka, ochrona przed powtórkami) są w `packages/protocol/SECURITY.md`.

## Gdy coś nie działa

| Objaw | Przyczyna i co zrobić |
|---|---|
| Zamiast mapy „Brak mapy offline” | Mapa nie jest pobrana. Uruchom `npm run map:warsaw -w @fala/encoder` (potrzebny internet) i uruchom konsolę ponownie. |
| „Brak pliku klucza” | Nie ma `keys/demo.key.enc`. Uruchom `node tools/keys/keygen.mts` albo wskaż plik w `FALA_KEY_FILE`. |
| „Złe hasło albo uszkodzony plik klucza” | Złe hasło. Konsola nic nie nada, dopóki klucz nie zostanie odblokowany. |
| „Zegar komputera jest … min za ostatnią podpisaną wiadomością” | Zegar cofnął się o ponad 5 minut. Telefony odrzuciłyby taką wiadomość, więc konsola odmawia. Popraw zegar. Przy mniejszym cofnięciu konsola tylko ostrzega i nadaje dalej. |
| „Zapisany licznik wiadomości jest uszkodzony” | Plik z numerem ostatniej wiadomości jest zepsuty. Konsola nie zaczyna od zera, żeby nie powtórzyć numeru. Ścieżka do pliku jest w komunikacie. |
| „Stan rejonu nie mieści się w 15 ramkach” | Za dużo punktów albo komunikatów na jedną wiadomość. Usuń część z nich. |
| Telefon słyszy, ale nie pokazuje komunikatu | Telefon nie ma klucza publicznego konsoli na liście zaufanych (BHL-84). Klucz z `keygen` trzeba dopisać w aplikacji mobilnej. |

## Czego jeszcze nie ma

- **Jeden rejon: Warszawa.** Środek rejonu i obszar mapy są stałe. Nadawanie kilku rejonów w jednej pętli nie jest zrobione.
- **Strefy na mapie.** Protokół umie zakodować obszar (np. strefę zalewową), ale konsola jeszcze ich nie rysuje.
- **Historia** nadanych wiadomości.
- **Instalator.** Konsolę uruchamia się z repo.
- **Potwierdzenie odbioru.** Kanał jest jednokierunkowy: konsola nie wie, czy ktoś usłyszał komunikat.
- **Wielu nadawców.** Konsola ma jeden klucz (ID `0x00`), a jednym kluczem może podpisywać tylko jedna konsola.

## Dla programistów

### Struktura

```
apps/encoder/src/
  main/       proces główny Electrona: klucz, licznik wiadomości, podpis, dźwięk, pliki mapy
  preload/    most do okna: 4 wywołania (stan klucza, odblokuj, zablokuj, przygotuj nadanie)
  renderer/   interfejs React: ekrany, szkic stanu, odtwarzanie dźwięku (WebAudio)
  audio/      ggwave: ramki ↔ próbki, WAV, narzędzie CLI
```

- **Logika protokołu i kryptografii jest tylko w `packages/protocol`.** Konsola woła `buildBroadcast` i nie powiela kodowania ani podpisu.
- **Podpis jest w procesie głównym** (`main/signer.ts`). Okno wysyła stan rejonu i dostaje próbki dźwięku z podsumowaniem. Proces główny przyjmuje wywołania tylko z własnego okna, a podpisy idą po kolei, żeby dwa nie wzięły tego samego numeru.
- **Licznik wiadomości** (`main/issue.ts`) jest zapisywany w katalogu danych aplikacji **przed** nadaniem, przez plik tymczasowy i podmianę. Czas wydania nigdy się nie cofa, a przy zegarze cofniętym o ponad 300 s podpis jest odrzucany.
- **Zapamiętana wiadomość** (`main/broadcast.ts`): ten sam stan nie jest podpisywany drugi raz, dopóki zostaje co najmniej 15 min ważności.
- **Tryby nadawania** są w `renderer/src/hooks/useBroadcast.ts`. Przebiegi oddziela 0,1 s ciszy, jak ramki (SPEC, „Nadawanie”).
- **Mapa** to plik PMTiles z Protomaps (dane OpenStreetMap) w `apps/encoder/resources/map`, poza gitem. Okno czyta go przez własny protokół `fala://` z obsługą zakresów bajtów, bez serwera. Obszar jest ten sam co na telefonie (`tools/map/fetch-map.mjs`). Na mapie zostały tylko ulice, bo sklepy i numery domów zasłaniały pinezki.
- **Okno** działa w piaskownicy, z izolacją kontekstu i polityką CSP bez zewnętrznych źródeł. Nawigacja jest zablokowana.
- **Interfejs** w atomic design (CLAUDE.md §7), kolory i typografia z `packages/tokens`, wspólnych z aplikacją mobilną.
- **Słownik komunikatów** jest na razie skopiowany ze SPEC do `renderer/src/domain/alerts.ts`. Docelowo powinien być w `packages/protocol`, wspólny z telefonem.

### Testy

```
npm test -w @fala/encoder   # testy konsoli
npm run typecheck           # typy wszystkich paczek
```

Testy sprawdzają cały tor bez głośnika: stan rejonu → podpis → dźwięk → dekodowanie → weryfikacja. Pilnują też licznika (restart, równoległe podpisy, cofnięty zegar, uszkodzony plik), odrzucenia klucza testowego, ponownego podpisu przed końcem ważności i walidacji zapisanego szkicu. Przy każdym PR konsola jest też uruchamiana z kluczem testowym i sterowana skryptem, który liczy przebiegi naprawdę zagrane przez głośnik. Pomiar w powietrzu (głośnik → mikrofon iPhone'a) to BHL-90.

### Narzędzie CLI

```
npm run audio -w @fala/encoder -- wav <out.wav> <ramka-hex>...   # jeden przebieg do pliku
npm run audio -w @fala/encoder -- play <ramka-hex>...            # pętla na głośniku (macOS)
npm run audio -w @fala/encoder -- decode <in.wav>                # ramki usłyszane w nagraniu
```

## Słowniczek

| Pojęcie | Znaczenie |
|---|---|
| Rejon | obszar wokół stałego środka (tu Warszawa), którego dotyczy wiadomość |
| Stan rejonu | wszystko, co obowiązuje w rejonie: komunikaty, zasięg, tryb ćwiczeń, punkty. Jedna wiadomość = cały stan |
| Ramka | kawałek wiadomości nadawany jednym sygnałem, do 140 B. Wiadomość ma 1–15 ramek |
| Przebieg | jednorazowe zagranie wszystkich ramek wiadomości |
| Pętla | przebiegi powtarzane do zatrzymania |
| Numer (ID) wiadomości | kolejny numer każdej nowo podpisanej wiadomości, z którego telefon rozpoznaje powtórki |
| Ważność | jak długo telefon uznaje wiadomość za aktualną, w konsoli 60 min |
