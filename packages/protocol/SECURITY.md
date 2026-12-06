# SECURITY.md: jak Fala zabezpiecza komunikaty i dlaczego tak

Ten dokument tłumaczy działanie zabezpieczenia i uzasadnia każdą decyzję. Gdyby coś się tu nie zgadzało z innymi plikami, wiążący jest układ bajtów i statusów w `SPEC.md`. Lista ataków i testów jest w `THREATS.md`, a kod w `src/auth.ts` (podpis i weryfikacja), `src/receiver.ts` (znacznik stanu, T13), `src/assembler.ts` (limit buforów, T15) i `src/keyfile.ts` (plik klucza).

## 1. Problem

Fala nadaje komunikaty kryzysowe dźwiękiem: z laptopa przez dowolny głośnik albo radio do telefonu. Kanał ma trzy cechy, które ustawiają cały projekt:

- **Każdy może nadawać.** Nadajnik FM albo głośnik kosztuje grosze, więc odbiorca nie może ufać samemu faktowi, że coś usłyszał.
- **Kanał jest jednokierunkowy.** Telefon nie odpowie nadawcy, więc nie ma uzgadniania kluczy, wyzwań ani potwierdzeń. Wszystko, co potrzebne do weryfikacji, musi przyjść w samym komunikacie albo być wcześniej w aplikacji.
- **Każdy bajt kosztuje czas nadawania.** Modem akustyczny (ggwave) przesyła ułamek tego, co sieć. Bajty zabezpieczenia wydłużają każdy komunikat i zwiększają szansę, że zakłócenie zepsuje którąś ramkę.

Cel z BHL-60: odbiorca wie, że komunikat pochodzi od zaufanego nadawcy i nie został zmieniony ani nadany ponownie, a narzut jest jak najmniejszy.

## 2. Rozwiązanie w skrócie

Każda wiadomość kończy się **53-bajtową stopką**:

```
ID klucza (1 B) | czas wydania (3 B) | ważność (1 B) | podpis BLS12-381 (48 B)
```

- Nadawca podpisuje kluczem prywatnym: nagłówek (wersja, typ, ID wiadomości), treść i pierwsze 5 B stopki.
- Telefon ma wbudowaną listę kluczy publicznych zaufanych nadawców i sprawdza podpis, czas i to, czy już widział ten komunikat.
- Jako prawdziwy komunikat (plakietka „zweryfikowano”) aplikacja pokazuje **tylko** status `verified`. Przy `unknown_sender` i `invalid` aplikacja pokazuje tylko, że odebrała niezweryfikowany komunikat, bez jego treści. Alarmu (dźwięku, wibracji) nie ma: odbiór startuje po kliknięciu „Słuchaj”, więc użytkownik patrzy w ekran.

## 3. Wybór schematu podpisu

### Dlaczego podpis asymetryczny, a nie wspólny sekret (HMAC)

Przy HMAC ten sam klucz służy do tworzenia i do sprawdzania znacznika. Weryfikacja odbywa się na telefonie, więc klucz musiałby być w każdym egzemplarzu aplikacji. Wystarczy go z niej raz wyciągnąć, żeby podrabiać dowolne komunikaty. Krótki znacznik HMAC (8–16 B) byłby najmniejszy, ale nie daje bezpieczeństwa. **Odrzucone.**

W podpisie asymetrycznym telefon ma tylko klucz publiczny. Jego wyciągnięcie z aplikacji nic atakującemu nie daje.

### Porównanie kandydatów

| Schemat | Podpis | Bezpieczeństwo | Uwagi | Decyzja |
|---|---|---|---|---|
| HMAC-SHA256 obcięty | 8–16 B | brak przy kluczu w aplikacji | patrz wyżej | odrzucone |
| BN254 (BLS) | 32 B | ok. 100 bitów | krzywa osłabiona atakami na logarytm dyskretny w ciałach rozszerzonych, brak standardu serializacji | odrzucone |
| **BLS12-381, krótkie podpisy** | **48 B** | **ok. 117–120 bitów** | standard IETF (draft-irtf-cfrg-bls-signature), używany w Ethereum, audytowana biblioteka | **wybrane** |
| Schnorr ze skróconym wyzwaniem | ok. 48 B | ok. 128 bitów | konstrukcja niestandardowa, brak gotowej biblioteki, łatwo o błąd | odrzucone |
| Ed25519 | 64 B | ok. 128 bitów | najprostszy, najszybszy, w Node wbudowany | odrzucone (16 B więcej) |
| ECDSA P-256 | 64 B | ok. 128 bitów | wymaga dobrej losowości przy każdym podpisie | odrzucone |

**Dlaczego BLS12-381.** To najmniejszy podpis asymetryczny, który jest jednocześnie standardem, ma audytowaną implementację w JS (`@noble/curves`) i działa w React Native bez natywnego kodu. Wobec Ed25519 oszczędza 16 B na każdym komunikacie.

**Koszty tej decyzji, przyjęte świadomie:**

- **Trochę niższy margines bezpieczeństwa:** ok. 117–120 bitów zamiast ok. 128. Przy komunikatach ważnych najwyżej 64 h ten margines i tak jest ogromny.
- **Wolniejsza weryfikacja:** ok. 35 ms na laptopie i ok. 51 ms bez JIT (`node --jitless`), wobec ułamka milisekundy dla Ed25519. Telefon weryfikuje jeden komunikat co kilka sekund, więc to nie jest wąskie gardło. Na iPhonie czasu nie mierzyliśmy, zespół uznał to za zbędne.
- **Większy klucz publiczny:** 96 B zamiast 32 B. Klucz siedzi w aplikacji i nie leci w sygnale, więc nie ma to znaczenia.
- **Nowa zależność:** `@noble/curves`. Zatwierdzona przez zespół (BHL-60).

**Dlaczego wariant „krótkie podpisy”.** BLS ma dwa warianty: podpis w G1 (48 B) i klucz w G2 (96 B), albo odwrotnie. Przez dźwięk leci podpis, a klucz nie, więc wybieramy wariant z mniejszym podpisem.

**Dodatkowe zalety BLS:**

- **Podpis jest deterministyczny.** Nie wymaga losowości przy podpisywaniu, więc nie ma klasy błędów jak przy ECDSA, gdzie powtórzony nonce zdradza klucz.
- **Te same bajty przy każdym nadaniu.** Każde powtórzenie komunikatu ma identyczny podpis, co ułatwia składanie ramek z kilku powtórzeń.
- **Agregacja nieużywana.** Z możliwości łączenia podpisów nie korzystamy, więc nie dotyczą nas ataki *rogue-key* typowe dla agregacji.

## 4. Pola stopki: każdy bajt i dlaczego tyle

| Pole | Rozmiar | Alternatywa | Dlaczego tak |
|---|---|---|---|
| ID klucza | 1 B | 2 B (stary projekt) albo 0 B (sprawdzać wszystkie klucze) | 256 nadawców wystarczy z dużym zapasem. 0 B oznaczałoby kilka weryfikacji BLS na każdą podróbkę (kilkadziesiąt ms każda) i niejasność, kto podpisał. 1 B to rozsądny kompromis. |
| Czas wydania | 3 B, minuty od 2026-01-01 | 4 B, sekundy unix | Tolerancja zegara wynosi ±5 min, a ważność liczymy w kwadransach, więc sekundy nic nie dają. 2²⁴ minut to ok. 31 lat, czyli do 2057 r. Własna epoka zamiast 1970 oszczędza bity. |
| Ważność | 1 B, jednostki po 15 min | 2 B, minuty | Daje zakres od 15 min do 63 h 45 min. Komunikat żyjący dłużej i tak jest nadawany cyklicznie, więc każde nadanie może mieć nowy czas wydania. Nadawca zaokrągla w górę (50 min → 60 min), bo komunikat nie może wygasnąć wcześniej, niż chciał nadawca. `0` jest niepoprawne (`malformed`), bo komunikat ważny 0 minut nie ma sensu. |
| Podpis | 48 B | 64 B (Ed25519) | patrz rozdział 3 |

**Razem 53 B zamiast 72 B** w pierwszym projekcie (2 + 4 + 2 + 64). To 19 B mniej, ok. 26%.

Stopka jest **raz na wiadomość**, a nie na ramkę. Wiadomość z kilku ramek płaci te 53 B tylko raz. Podpis pojedynczych ramek kosztowałby 53 B razy liczba ramek.

Wszystkie pola wielobajtowe są big-endian. To kolejność sieciowa i domyślna w `DataView`.

## 5. Co jest podpisane, a co nie

```
signed = wersja|typ ‖ ID wiadomości ‖ treść ‖ ID klucza ‖ czas wydania ‖ ważność
```

Zasada: **podpis obejmuje wszystko, co wpływa na znaczenie komunikatu.**

- **Wersja.** Atakujący nie podmieni wersji, żeby odbiorca zinterpretował te same bajty według innego formatu.
- **Typ.** Te same bajty nie zostaną odczytane jako inny rodzaj wiadomości.
- **ID wiadomości.** Jest częścią klucza do wykrywania powtórek, więc musi być nienaruszalne.
- **Treść w całości.** W treści jest między innymi rejon, więc komunikatu nie da się przenieść do innego rejonu.
- **Pola stopki przed podpisem.** Nie da się wydłużyć ważności, zmienić czasu ani podstawić innego ID klucza.

**Numer ramki i liczba ramek nie są podpisane, celowo.** Komunikat jest nadawany kilka razy, a odbiorca może złożyć wiadomość z ramek pochodzących z różnych powtórzeń. Gdyby numery były podpisane, każda kombinacja musiałaby pochodzić z jednego nadania. Podmiana numeru może co najwyżej zepsuć składanie, a wtedy złożona wiadomość nie przejdzie weryfikacji podpisu. Fałszywego komunikatu w ten sposób nie da się uzyskać.

**Oddzielenie domeny (DST).** Wiadomość jest haszowana na krzywą ze znacznikiem `FALA1_BLS_SIG_BLS12381G1_XMD:SHA-256_SSWU_RO_NUL_`. Podpis złożony tym samym kluczem w innym systemie, albo w przyszłej wersji Fali z innym DST, nie przejdzie u nas weryfikacji i odwrotnie. Znacznik nie leci w sygnale, więc nic nie kosztuje. W pierwszym projekcie tę rolę miał prefiks `"FALA1"` doklejany do podpisywanych danych. DST to standardowe miejsce na to samo w BLS.

## 6. Jak nadawca podpisuje

1. Encoder koduje treść (BHL-58).
2. Woła `sign(header, content, { keyId, issuedAt, validMinutes }, secretKey)`:
   - sprawdza zakresy pól; przy błędzie rzuca `RangeError`, bo to błąd operatora, a nie bajty z eteru, i lepiej go zatrzymać niż nadać coś zepsutego,
   - obcina czas do pełnej minuty i zaokrągla ważność w górę do 15 min,
   - składa `signed`, haszuje je na G1 z DST i podpisuje kluczem prywatnym,
   - zwraca `treść ‖ stopka`.
3. Silnik tnie wynik na ramki i dodaje nagłówki.

**Wymóg dla nadawcy:** dwa różne komunikaty z tego samego klucza w tej samej minucie muszą mieć różne ID wiadomości (rozdział 8). Encoder bierze ID z jednego licznika na klucz, co to spełnia (rozdział 8).

## 7. Jak odbiorca weryfikuje

Silnik składa komplet ramek i woła `verify(header, body, trustedKeys, now, seen)`. Kolejność sprawdzeń:

| Krok | Sprawdzenie | Wynik przy błędzie | Dlaczego w tym miejscu |
|---|---|---|---|
| 1 | długość > 53 B, wersja 1, ważność ≠ 0 | `malformed` | najtańsze sprawdzenie, odsiewa szum z mikrofonu, zanim zaczniemy liczyć kryptografię |
| 2 | ID klucza jest na liście | `unknown_sender` | bez klucza nie ma czego weryfikować, a to sprawdzenie nic nie kosztuje |
| 3 | podpis | `invalid` | jedyne drogie sprawdzenie; do kroku 4 dochodzą tylko bajty autentyczne |
| 4 | czas wydania nie jest dalej niż 5 min w przyszłości | `invalid` | patrz niżej |
| 5 | komunikat nie wygasł (z tolerancją 5 min) | `expired` | czas sprawdzamy dopiero po podpisie, bo niepodpisanemu czasowi nie można ufać |
| 6 | komunikatu nie ma jeszcze w `seen` | `replayed` | powtórka jest autentyczna, ale nie jest pokazana drugi raz jako nowa |

**`verify()` nigdy nie rzuca wyjątku.** Na wejściu jest wszystko, co usłyszał mikrofon: szum, ucięte ramki, uszkodzone punkty krzywej. Wyjątek wywaliłby nasłuch, a status błędu da się pokazać. Nawet zepsute kodowanie podpisu, które biblioteka zgłasza wyjątkiem, zamieniamy na `invalid`.

**Dlaczego czas z przyszłości to `invalid`, a nie osobny status.** Taki komunikat to albo podróbka przygotowana „na zapas”, albo nadawca ze złym zegarem. W żadnym z tych przypadków nie wolno pokazać go jako prawdziwego, a osobny status wymagałby osobnego widoku w UI bez zysku w demo (decyzja z BHL-27, przeniesiona tutaj).

**Dlaczego tolerancja 5 min.** Telefon bez sieci liczy czas z własnego zegara, a ten może się rozjechać. Tolerancja na tyle mała, że nie przedłuża sensownie życia komunikatu, i na tyle duża, że zwykły dryf zegara nie odrzuca prawdziwych komunikatów.

**Statusy i UI:**

| Status | Znaczenie | Co pokazuje aplikacja |
|---|---|---|
| `verified` | podpis poprawny, czas w oknie, pierwszy raz | komunikat jako prawdziwy, plakietka „zweryfikowano” |
| `replayed` | jak `verified`, ale już pokazany | nic nowego, komunikat już jest na ekranie |
| `expired` | prawdziwy, ale nieaktualny | nic; stan, który wygasł już po przyjęciu, aplikacja sama przenosi do historii (SPEC, „Odbiór” krok 5) |
| `unknown_sender` | podpisany kluczem spoza listy | „odebrano niezweryfikowany komunikat”, bez treści |
| `invalid` | podróbka, zmiana po drodze albo czas z przyszłości | „odebrano niezweryfikowany komunikat”, bez treści |
| `malformed` | śmieci, zły format | nic albo log |

Reguła z CLAUDE.md: treść bez `verified` nigdy nie trafia do UI, nawet z ostrzeżeniem, bo podróbka z ostrzeżeniem nadal niesie treść atakującego. `verify()` i tak zwraca treść tylko przy `verified` i `replayed`. Sam fakt odebrania niezweryfikowanego komunikatu aplikacja pokazuje neutralnie (bez koloru i ikon alertu), żeby użytkownik wiedział, że ktoś nadaje coś niepodpisanego. Atakujący może tym zasypywać ekran, więc to jedna informacja z godziną ostatniego takiego odbioru, a nie lista. Znika 5 min po ostatnim niezweryfikowanym odbiorze (jak bufor składania). Informacja nie oskarża nadawcy o fałszerstwo, bo `invalid` dostaje też prawdziwy komunikat na telefonie z zegarem przesuniętym o ponad 5 min, a przekłamany bajt ID klucza daje `unknown_sender` (THREATS, „Zegar telefonu”). Dlatego brzmi „niezweryfikowany”, a nie „fałszywy”.

## 8. Powtórki (replay)

Ktoś nagrywa prawdziwy komunikat i odtwarza go później. Podpis tego nie wykryje, bo bajty są oryginalne. Bronimy się na dwa sposoby:

- **Po upływie ważności:** czas wydania i ważność są podpisane, więc odtworzenie starego nagrania daje `expired`. Stąd ważność w każdym komunikacie zamiast komunikatów „na zawsze”.
- **W czasie ważności:** telefon pamięta w `seen` klucz `(ID klucza, ID wiadomości, czas wydania)` każdego zweryfikowanego komunikatu. Drugi odbiór daje `replayed`. `verify()` sam usuwa z `seen` wpisy, które już by wygasły, więc pamięć nie rośnie bez końca.

Uczciwie: w czasie ważności powtórka niesie **prawdziwą** treść, którą nadawca rzeczywiście wydał. Szkodą byłoby tylko pokazanie jej drugi raz jako nowej, i to blokujemy. Odróżnić powtórkę atakującego od celowej retransmisji nadawcy się nie da i nie jest to potrzebne. Po restarcie aplikacji `seen` jest pusty, ale znacznik najnowszego stanu jest na dysku, więc powtórka tej samej wiadomości nie jest pokazana drugi raz (patrz niżej).

Klucz w `seen` zawiera czas wydania, żeby ID wiadomości (2 B) mogło się powtarzać w dłuższym okresie. Stąd wymóg: unikalne ID w obrębie klucza i minuty. Po #12 i #15 encoder bierze ID z licznika, co spełnia wymóg, o ile jeden klucz ma jeden licznik.

### Powtórka starszego stanu rejonu (T13)

Od BHL-58 jest jeden typ wiadomości: STAN, czyli cały stan rejonu. Nowsza wiadomość zastępuje starszą w całości, a pusta kończy wszystkie alerty. To otwiera atak, którego wcześniej nie było. O 12:00 RCB nadaje pusty stan, o 12:10 ewakuację. Atakujący zagłusza prawdziwą pętlę i odtwarza nagranie z 12:00. Telefon, który nie odebrał jeszcze wiadomości z 12:10, pokazuje **zweryfikowane** „nic nie obowiązuje”. To gorsze niż brak odbioru, bo wygląda jak potwierdzenie bezpieczeństwa.

Obrona:
- Telefon trzyma dla każdej pary `(ID klucza, środek rejonu)` znacznik najnowszego `(czas wydania, ID wiadomości)` i ignoruje wszystko starsze.
- Znacznik zostaje **po wygaśnięciu stanu**. Inaczej po wygaśnięciu krótkiej wiadomości dałoby się wrócić do starszej z dłuższą ważnością.
- Znacznik i bieżący stan zostają **po restarcie aplikacji**, bo są zapisane na dysku. Wiadomość równa znacznikowi (ta sama, którą encoder powtarza w pętli) niczego nie zmienia.
- UI pokazuje czas wydania stanu („stan na 12:00”), żeby nieaktualny stan nie wyglądał na bieżący.

Reguła jest w SPEC, „Odbiór” krok 4 (PR #15). Porównanie ze znacznikiem jest logiką protokołu, więc implementacja i test T13 są w `packages/protocol`, a aplikacja tylko przechowuje znacznik. Zostaje okno dla telefonu, który nowszej wiadomości jeszcze nie słyszał, najwyżej do końca ważności starszej wiadomości + 5 min tolerancji (domyślnie ok. 65 min).

## 9. Klucze i kto je ma

| Klucz | Rozmiar | Kto ma | Gdzie |
|---|---|---|---|
| prywatny nadawcy | 32 B | tylko operator encodera danego nadawcy | laptop z encoderem, plik zaszyfrowany hasłem, nigdy w repo (`.gitignore`: `*.key`, `*.key.enc`, `/keys/`) |
| publiczny nadawcy | 96 B | wszyscy | wbudowany w aplikację jako lista `ID klucza → klucz` |
| testowy | 32 B / 96 B | wszyscy (jest w SPEC) | tylko testy, nigdy na liście w buildzie demo |

- `0x00` to RCB (centrala), kolejne ID to inni nadawcy.
- Klucze generuje `generateKeyPair()` (BLS `keygen`, losowe ziarno 48 B).
- **Model zaufania: płaska lista.** Telefon ufa dokładnie tym kluczom, które ma w buildzie. Klucze nie przychodzą przez dźwięk, bo wtedy atakujący mógłby nadać własny. Nowy nadawca oznacza nowy build aplikacji. To najprostszy model, który da się pokazać w demo. Łańcuch delegacji (RCB → wojewoda → gmina) i odwoływanie kluczy są poza MVP.
- **Plik klucza zaszyfrowany hasłem** (BHL-82): `encryptSecretKey` / `decryptSecretKey` w `packages/protocol`, bo CLAUDE.md §7 trzyma całą kryptografię w tym pakiecie. Plik ma 77 B: wersja, sól 16 B, IV 12 B, AES-256-GCM(klucz prywatny) + tag. Klucz szyfrujący to PBKDF2-SHA256 z 600 000 iteracji (zalecenie OWASP, ok. 230 ms), a wersja i sól są w AAD, więc ich zmiana psuje odszyfrowanie. Złe hasło albo zepsuty plik zawsze dają błąd, nigdy śmieciowy klucz. Tylko WebCrypto, bez nowych zależności (odrzucone: scrypt/argon2 z nową biblioteką). Klucz demo generuje `node tools/keys/keygen.mts`.

## 10. Jak sprawdzamy, że to działa

- **Wektor testowy w `SPEC.md`:** klucz, treść i oczekiwane bajty. `sign()` musi go odtworzyć bajt w bajt, a reviewer przeliczył go niezależnie tą samą biblioteką.
- **Testy ataków w `src/auth.test.ts`**, po jednym na każdy atak MVP z `THREATS.md`:
  - **T1 podróbka:** podpis cudzym kluczem pod zaufanym ID.
  - **T2 zmiana po drodze:** każdy bit każdego bajtu przestawiony osobno, wynik sprawdzany co do statusu.
  - **T3 powtórka po wygaśnięciu:** z granicą tolerancji ±1 s.
  - **T4 powtórka w czasie ważności:** sprawdza też przycinanie `seen`.
  - **T5 podpis z innego protokołu:** ten sam klucz, inny DST.
  - **T6 nieznany nadawca.**
  - **T7 czas z przyszłości:** z granicą tolerancji.
  - **T8 śmieci z mikrofonu:** nic nie rzuca wyjątku.
- **Składanie i odbiór w `src/codec.test.ts`:**
  - **T9 podmiana numerów ramek:** nigdy nie daje fałszywego komunikatu.
  - **T13 starszy stan:** ignorowany, znacznik przeżywa restart i wygaśnięcie stanu.
  - **T15 zalewanie:** najwyżej 64 bufory składania, wyrzucany ten, który najdłużej nie dostał ramki.
- **Plik klucza w `src/keyfile.test.ts`:** zaszyfruj → odszyfruj → `verified`; złe hasło, zmieniony bajt albo zła długość dają błąd; klucz prywatny nie leży w pliku jawnie.
- **Walidacja wejścia `sign()`:** pola spoza zakresu są odrzucane, a nie obcinane.

Uruchomienie: `npm test` i `npm run typecheck` z roota repo.

## 11. Czego zabezpieczenie nie robi

- **Wyciek klucza prywatnego:** kto ma klucz, ten podpisze wszystko. Obrona to szyfrowanie pliku i odwołania (poza MVP).
- **Zagłuszanie:** fizyki nie obejdziemy. Komunikat po prostu nie dotrze, ale też nie da fałszywego komunikatu. Ten sam skutek ma wstrzykiwanie śmieciowych ramek do składania (T14).
- **Zdjęcie alertu starszym stanem (T13):** to jedyny atak bez wycieku klucza i bez błędu nadawcy, który daje więcej niż brak odbioru, czyli zweryfikowany, ale nieaktualny stan. Ograniczamy go do telefonów, które nie słyszały nowszej wiadomości, i do czasu ważności (rozdział 8).
- **Zalewanie (T15):** dużo fałszywych ramek albo podróbek. Ogranicza je przepustowość modemu (mniej niż 1 weryfikacja BLS na sekundę) i limit 64 buforów składania, więc zalew najwyżej opóźnia odbiór do kolejnego powtórzenia.
- **Fałszywa aplikacja z podmienioną listą kluczy:** to poza protokołem, chroni przed tym dystrybucja aplikacji.
- **Poufność:** komunikaty są publiczne z natury, więc nic nie szyfrujemy. Gwarantujemy autentyczność, nie tajność.
- **Zły zegar telefonu (ponad ±5 min):** prawdziwy komunikat dostanie `invalid` albo `expired`. To błąd w bezpieczną stronę, bo nie pokaże podróbki, ale też nie pokaże treści, najwyżej informację „odebrano niezweryfikowany komunikat”.

## 12. Historia decyzji

| Kiedy | Co | Gdzie |
|---|---|---|
| BHL-27 (anulowany) | Pierwszy projekt: Ed25519, stopka 72 B, prefiks `FALA1`, big-endian, czas z przyszłości → `invalid` | Linear, PR #3 (niezmergowany) |
| BHL-60 | Przejście na BLS12-381 (48 B), kompaktowe pola, stopka 53 B, `@noble/curves`; zatwierdził cały zespół | Linear BHL-60, komentarz `Decyzja:` |
| BHL-60, review #9 | Układ bitów nagłówka zostaje przy BHL-58 (Karol), SPEC wymienia tylko pola podpisane; pusta treść → `malformed`; przycinanie `seen` | PR #9 |
| BHL-60, review #10 | `sign()` odrzuca pola spoza zakresu; wymóg unikalnego ID na klucz i minutę | PR #9, PR #10 |
| BHL-60 | Pomiar weryfikacji na iPhonie pominięty | Linear BHL-60 |
| BHL-72 | Przegląd reguł STAN z BHL-58: nowe ataki T13–T15, znacznik najnowszego stanu trwały po wygaśnięciu i restarcie, jeden licznik ID na klucz | THREATS.md, PR #12 |
| BHL-72, review #16 i #39 | Alarm tylko przy alercie, który na telefonie jeszcze nie dzwonił (lista kodów zapisana ze znacznikiem); alarm oceniany też przy powtórce, więc `replayed` może dzwonić; najpierw alarm, potem zapis listy | PR #39 |
| BHL-72 | Bez alarmu (dźwięku, wibracji): odbiór tylko po „Słuchaj”, więc użytkownik i tak patrzy w ekran. Usunięte `shouldAlarm`, lista alertów, które dzwoniły, i reguła 30 min dla pozycji. Zostają plakietka `verified` i znacznik stanu (T13). Zastępuje wiersz wyżej | PR #45 |
| BHL-72 | Treść bez `verified` nigdy niepokazana, bo podróbka z ostrzeżeniem to nadal dezinformacja. Przy `unknown_sender` i `invalid` sama informacja „odebrano niezweryfikowany komunikat” | PR #55 |
| BHL-82 | Format zaszyfrowanego pliku klucza: PBKDF2-SHA256 600k + AES-256-GCM, wersja i sól w AAD, kod w `packages/protocol` zamiast w encoderze | PR #38 |
