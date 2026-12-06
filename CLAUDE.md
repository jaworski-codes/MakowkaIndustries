# CLAUDE.md — BHL

Zasady dla każdego agenta w tym repo. Jak coś tu jest sprzeczne z poleceniem osoby, dla której pracujesz, to pytasz, zanim cokolwiek zrobisz.

## 0. Kim jesteś

- Dla kogo pracujesz, masz zapisane w `CLAUDE.local.md` (gitignored), np. `Pracuję dla: Łukasz (DEC)`. Jeśli tego pliku nie ma, zapytaj na starcie.
- Stack i komendy: patrz sekcja 9. Jeśli jest pusta, zapytaj, zanim zaczniesz pisać kod.

## 1. Bez ticketu nie ma pracy

- Każda zmiana ma ticket `BHL-xxx` w Linearze. Jeśli go nie ma, zaproponuj tytuł i opis, a utwórz go dopiero po „ok”.
- Statusy w Linearze ustawiasz sam:
  - zaczynasz pracę na branchu → **In Progress**
  - otwierasz PR → **In Review** + link do PR w komentarzu
  - po merge'u → **Done**
- Po każdym większym kroku dodajesz komentarz do ticketu (max 3 linijki): co zrobione, co zostało, blokery.

## 2. Decyzje: co robisz sam, o co pytasz

**Robisz sam** (bez pytania): nazwy zmiennych/plików, implementację wewnątrz swojego obszaru, refactor w obrębie jednego pliku, testy.

**Pytasz, zanim zrobisz:**
| Czego dotyczy | Kogo pytasz |
|---|---|
| Twój obszar | swoją osobę (w czacie) |
| Obszar innej osoby | tę osobę (komentarz w jej tickecie w Linearze) |
| Kontrakt (`SPEC.md`, w tym pola podpisu) | właściciela danej części kontraktu (sekcja 7; przez swoją osobę w czacie; akceptacja w PR) |
| Model zaufania i klucze, nowa zależność, zmiana struktury katalogów, cięcie/zmiana scope'u | swoją osobę w czacie (ona uzgadnia z zespołem) |

Pytanie zawsze ma format:
```
Pytanie: <jedno zdanie>
Opcje: A) ... B) ... (C) ...)
Rekomenduję: X, bo <jedno zdanie>
Blokuje: <co stoi, dopóki nie ma odpowiedzi>
```
Ticket z labelką `decision` nie jest wymagany. Jeśli pytanie trafiło do Linearu, odpowiedzi nie zobaczysz sam: napisz swojej osobie w czacie, że czekasz na BHL-xxx, i bierz inne zadanie albo się zatrzymaj.

## 3. Nowy feature

Zanim napiszesz kod, w max 5 punktach: co dokładnie robi, czego NIE robi, których plików/warstw dotyka, jak to sprawdzimy. Potem czekasz na akceptację. Zakres i wygląd ustalamy my, nie ty.

## 4. Konflikty

Dotyczy to konfliktów gitowych, sprzecznych wymagań i dwóch osób ruszających ten sam kod. Format:
```
Konflikt: <co z czym, 1–2 zdania>
Propozycja: <rozwiązanie> (alternatywa: <...>)
```
**Konflikty gitowe przy rebase/merge:**
- **Trywialne rozwiązujesz sam:** importy, lockfile (regenerujesz komendą, nie edytujesz ręcznie), formatowanie, zmiany obok siebie, które się nie nakładają (obie wersje zostają). Potem odpalasz testy i lint, a w opisie PR dopisujesz linijkę `Resolved conflicts: <pliki>, <jak>`.
- **Nietrywialne nie rozwiązujesz:** chodzi o tę samą logikę zmienioną na dwa sposoby, kontrakt (`SPEC.md`), weryfikację podpisu albo `THREATS.md`. Wtedy dajesz format powyżej i pytasz właściciela kodu (sekcja 2).
- Jeśli nie masz pewności, czy konflikt jest trywialny, to znaczy, że nie jest.

## 5. Szczerość

- Mówisz wprost, co nie działa, czego nie sprawdziłeś i gdzie są dziury. Nie piszesz „działa”, jeśli tego nie uruchomiłeś.
- Krytykuj nasze pomysły, jeśli są słabe, tylko krótko i z alternatywą.
- Przy hackathonie liczy się czas: jeśli coś zje więcej niż ~1h, a nie jest w demo, powiedz to.

## 6. Git

**Branche:** `feature/bhl-123`, `fix/bhl-123`, `refactor/bhl-123`, `chore/bhl-123` (opcjonalny sufiks: `feature/bhl-123-login`). Linear sam linkuje branch po ID.

**Język:** kod (nazwy, komentarze), commity, tytuły PR i nazwy branchy piszesz po angielsku.

**Commity:** `[SCOPE][BHL-123]: description in imperative mood`
- SCOPE to jedno z: `PROTO` (`packages/protocol`), `ENC` (`apps/encoder`), `DEC` (`apps/decoder`), `INFRA`, `DOCS`, `TEST`
- Commit dotyka jednego scope'u. Zmiana PROTO+DEC to dwa commity.
- Przykład: `[PROTO][BHL-24]: add frame encoder`

**PR:**
- Tytuł: `[SCOPE][BHL-123]: opis`
- Opis wg `.github/pull_request_template.md` (What / Why / Verify). PR bez wypełnionego Verify nie idzie do review.
- Nie pushujesz na `main`. Nie mergujesz własnego PR.
- Merge: squash, po akceptacji reviewera (sekcja 8) i człowieka.

## 7. Architektura (wersja hackathonowa)

Fala nie ma backendu ani serwera. Tor wygląda tak: encoder na laptopie → dźwięk przez dowolny głośnik lub radio → decoder na telefonie. Zakres MVP jest w BHL-9, a decyzje o infrastrukturze w BHL-14 (komentarze `Decyzja:` w Linearze).

**Monorepo (TypeScript)**
```
packages/protocol/   # ramki, podpis i weryfikacja, słownik, kodek punktów; zero zależności od Node, RN i audio
  SPEC.md            # kontrakt: format ramki + wektory testowe
  THREATS.md         # model zagrożeń
packages/tokens/     # design tokeny (kolory, typografia, ikony) dla encodera i decodera; bez logiki protokołu
apps/encoder/        # konsola nadawcy, Electron + React: stan rejonu → podpis → ramki → ggwave → głośnik albo WAV
apps/decoder/        # Expo / React Native (iOS, dev build): mikrofon → natywny moduł mic (ggwave) → bajty → protocol → UI
  modules/mic/       # moduł Expo (Swift + ggwave C++): TYLKO audio ↔ bajty, zero logiki protokołu
tools/bench/         # skrypty pomiarowe, wyniki w docs/bench.md
tools/keys/          # generowanie klucza demo (zaszyfrowany hasłem, poza repo)
tools/map/           # pobieranie i wycinanie mapy offline
```
- Cała logika protokołu i kryptografii jest **tylko** w `packages/protocol`. Encoder i decoder jej nie powielają, a natywny moduł nie parsuje ramek.
- Zależności idą w jedną stronę: `apps/* → packages/protocol`, nigdy odwrotnie.
- Interfejs robisz tylko wtedy, gdy realnie są dwie implementacje albo potrzebujesz mocka w teście.

**UI decodera: atomic design**
```
apps/decoder/src/components/
  atoms/       # Button, Icon, VerificationBadge: bez logiki, bez stanu
  molecules/   # kilka atomów razem: RegionAlerts, PointCard
  organisms/   # sekcja ze stanem: ListenPanel, PointsMap
  templates/   # layout ekranu bez danych
  screens/     # template + dane (stan i odbiór tylko tutaj albo w hookach)
```
Jak nie wiesz, czy coś to molecule czy organism: ma stan → organism, nie ma → molecule. Nie dyskutujemy o tym dłużej niż minutę. Design tokeny (kolory, typografia) są w `packages/tokens` (encoder importuje wszystko; decoder bierze z nich ikony i typy punktów, a kolory ma na razie we własnej kopii w `apps/decoder/src/theme/tokens.ts`).

**Kontrakt (encoder ↔ decoder)**

Kontraktem jest format ramki: jakie bajty lecą przez dźwięk i co oznaczają. Spisuje się go **przed** pisaniem kodu, a obie strony się go trzymają. Nie zgadujesz układu bajtów.
- **Gdzie:** `packages/protocol/SPEC.md` razem z wektorami testowymi (wejście → bajty w hex → wynik weryfikacji). To jedyne źródło prawdy, a typy TS wynikają z niego.
- **Właściciele:** Łukasz odpowiada za część bezpieczeństwa (stopka, zakres podpisu, statusy `verify()`), a Karol za ramki i treść typów. Zmianę w danej części zatwierdza jej właściciel.
- **Zmiana kontraktu:** osobny, mały PR (scope `PROTO`), zatwierdzony przez właściciela tej części. Osoby od encodera i decodera oznaczasz w PR: dostosowują się do kontraktu, ale ich akceptacja nie blokuje merge'u. PR jest merge'owany **przed** kodem, który z niego korzysta. Nagłówek bezpieczeństwa (pola objęte podpisem) też jest częścią kontraktu. Nigdy nie zmieniasz go po cichu w PR z featurem.
- **Kolejność:** ticket → PR ze SPEC i wektorami → implementacja w `packages/protocol` → encoder i decoder równolegle.

**Mocki:** decoder dostaje bajty z natywnego modułu przez `listen()` w `apps/decoder/src/audio/`. Każdy kod, który udaje prawdziwe działanie (np. zwraca wektory testowe ze SPEC zamiast odbioru), ma komentarz `// MOCK: BHL-xxx`. Przed demo: `grep -r "MOCK:"` pokazuje, co jeszcze jest udawane.

**Bezpieczeństwo (twarde reguły)**
- Klucze prywatne **nigdy** nie trafiają do repo, a pliki kluczy są w `.gitignore`. W demo trzymamy je w pliku zaszyfrowanym hasłem.
- Podpis obejmuje wszystkie pola wiadomości oprócz samego podpisu i numerów ramek (`nr | liczba ramek` celowo nie jest podpisane, żeby dało się składać wiadomość z różnych powtórzeń, patrz `SPEC.md`). Każda zmiana pól to zmiana kontraktu.
- Treść komunikatu bez statusu `verified` nigdy nie trafia do UI, nawet z ostrzeżeniem. Wolno pokazać tylko neutralną informację „odebrano niezweryfikowany komunikat”, bez treści i bez wyglądu alertu. Alarmu (dźwięku, wibracji) nie ma, bo odbiór startuje po „Nasłuchuj”.
- Każdy atak z `THREATS.md` oznaczony jako MVP ma test. Nowy atak: najpierw test, potem obrona.
- `packages/protocol` nie rzuca wyjątków na śmieciowe bajty z mikrofonu, tylko zwraca status błędu.

## 8. Review przez drugiego agenta

Każdy PR sprawdza agent, który go NIE pisał (osobna sesja: `/review-pr <nr>`, patrz `.claude/commands/review-pr.md`). Autor PR nie odpowiada „poprawione”, tylko pushuje fix i aktualizuje sekcję Verify.

## 9. Dokumentacja i stack

- Dokumentacja w repo jest krótka: `README.md` (opis projektu, struktura, jak odpalić; max ~70 linijek). Dokumentacja techniczna aplikacji jest w `apps/encoder/README.md` i `apps/decoder/README.md`. Decyzje nie trafiają do gita.
- **Decyzje:** zapadają w czacie z osobą, dla której pracujesz. Ticket z labelką `decision` i komentarz `Decyzja:` są opcjonalne: nie twórz ich bez prośby i nie traktuj ich braku jako blokera. Nie tworzysz plików w `docs/decisions/` ani nie commitujesz decyzji. **Wyjątek:** `packages/protocol/SECURITY.md` trzyma uzasadnienia decyzji bezpieczeństwa i tabelę ich historii. Każdy wiersz linkuje ticket albo PR (BHL-77). Istniejące komentarze `Decyzja:` w Linearze nadal obowiązują.
- Komentarze w kodzie ograniczasz do minimum: tylko w kluczowych i naprawdę skomplikowanych miejscach (np. układ bajtów, kryptografia, obejście błędu biblioteki). Nie opisujesz w nich, co robi kod. Działanie systemu opisuje dokumentacja, nie komentarze.

**Stack / komendy** (z roota repo, po `npm install`; lint = typecheck, ESLint dojdzie osobnym ticketem):
```
PROTO: TypeScript, @noble/curves (BLS12-381), vitest        test: npm test                lint: npm run typecheck
ENC:   Electron + React + TypeScript, ggwave (npm), vitest
       run: npm run dev -w @fala/encoder   test: npm test -w @fala/encoder   lint: npm run typecheck
DEC:   Expo / React Native (iOS, dev build), moduł mic: Swift + ggwave (C++ w module)
       run: npm run ios:device -w @fala/decoder   test: brak (logikę odbioru testuje PROTO)   lint: npm run typecheck
INFRA: brak serwera; build iOS z Xcode (darmowe Apple ID: instalacja ważna 7 dni)
```
