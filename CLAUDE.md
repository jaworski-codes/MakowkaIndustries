# CLAUDE.md — BHL

Zasady dla każdego agenta w tym repo. Jak coś tu jest sprzeczne z poleceniem osoby, dla której pracujesz, to pytasz, zanim cokolwiek zrobisz.

## 0. Kim jesteś

- Dla kogo pracujesz, masz zapisane w `CLAUDE.local.md` (gitignored), np. `Pracuję dla: Łukasz (BE)`. Jeśli tego pliku nie ma, zapytaj na starcie.
- Kto za co odpowiada, jest w `PODZIAL.md`. Przeczytaj go przed pierwszym zadaniem.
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
| Twój obszar z `PODZIAL.md` | swoją osobę (w czacie) |
| Obszar innej osoby | tę osobę (komentarz w jej tickecie w Linearze) |
| Kontrakt API, schemat DB, nowa zależność, zmiana struktury katalogów, cięcie/zmiana scope'u | cały zespół (ticket z labelką `decision`) |

Pytanie zawsze ma format:
```
Pytanie: <jedno zdanie>
Opcje: A) ... B) ... (C) ...)
Rekomenduję: X, bo <jedno zdanie>
Blokuje: <co stoi, dopóki nie ma odpowiedzi>
```
Odpowiedzi w Linearze nie zobaczysz sam. Po zadaniu pytania napisz swojej osobie w czacie, że czekasz na BHL-xxx, i bierz inne zadanie albo się zatrzymaj. Zanim wrócisz do tematu, przeczytaj komentarze w tickecie.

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
- **Nietrywialne nie rozwiązujesz:** chodzi o tę samą logikę zmienioną na dwa sposoby, kontrakt API, schemat DB albo migracje. Wtedy dajesz format powyżej i pytasz właściciela kodu (sekcja 2).
- Jeśli nie masz pewności, czy konflikt jest trywialny, to znaczy, że nie jest.

## 5. Szczerość

- Mówisz wprost, co nie działa, czego nie sprawdziłeś i gdzie są dziury. Nie piszesz „działa”, jeśli tego nie uruchomiłeś.
- Krytykuj nasze pomysły, jeśli są słabe, tylko krótko i z alternatywą.
- Przy hackathonie liczy się czas: jeśli coś zje więcej niż ~1h, a nie jest w demo, powiedz to.

## 6. Git

**Branche:** `feature/bhl-123`, `fix/bhl-123`, `refactor/bhl-123`, `chore/bhl-123` (opcjonalny sufiks: `feature/bhl-123-login`). Linear sam linkuje branch po ID.

**Język:** kod (nazwy, komentarze), commity, tytuły PR i nazwy branchy piszesz po angielsku.

**Commity:** `[SCOPE][BHL-123]: description in imperative mood`
- SCOPE to jedno z: `FE`, `BE`, `INFRA`, `DOCS`, `TEST`
- Commit dotyka jednego scope'u. Zmiana FE+BE to dwa commity.
- Przykład: `[BE][BHL-42]: add POST /alerts endpoint`

**PR:**
- Tytuł: `[SCOPE][BHL-123]: opis`
- Opis wg `.github/pull_request_template.md` (What / Why / Verify). PR bez wypełnionego Verify nie idzie do review.
- Nie pushujesz na `main`. Nie mergujesz własnego PR.
- Merge: squash, po akceptacji reviewera (sekcja 8) i człowieka.

## 7. Architektura (wersja hackathonowa)

**Backend: clean architecture lite**
```
backend/src/
  domain/          # encje + reguły, zero importów frameworka i DB
  application/     # use case'y, jeden plik = jedna akcja
  infrastructure/  # DB, zewnętrzne API, repozytoria
  api/             # routery/kontrolery: tylko parsowanie requestu i wywołanie use case'a
```
Zależności idą tylko do środka: `api → application → domain`, `infrastructure → domain`. Interfejs (port) robisz tylko wtedy, gdy realnie są dwie implementacje albo potrzebujesz mocka w teście. Przy jednej implementacji nie ma interfejsu.

**Frontend: atomic design**
```
frontend/src/components/
  atoms/       # Button, Input, Icon: bez logiki, bez fetchy
  molecules/   # kilka atomów razem: SearchField, FormRow
  organisms/   # sekcja z logiką/stanem: Navbar, AlertList
  templates/   # layout strony bez danych
  pages/       # template + dane (fetch tylko tutaj albo w hookach)
```
Jak nie wiesz, czy coś to molecule czy organism: ma stan albo fetch → organism, nie ma → molecule. Nie dyskutujemy o tym dłużej niż minutę.

**Kontrakt API (FE↔BE)**

Kontrakt mówi, jakie są endpointy, co się do nich wysyła i co wraca. Spisuje się go **przed** pisaniem kodu, w jednym miejscu, i obie strony się go trzymają. Nie zgadujesz kształtu danych.
- **Gdzie:** `<UZUPEŁNIJCIE: shared/types/ albo api/openapi.yaml>`. To jedyne źródło prawdy, a typy na FE i BE wynikają z niego.
- **Właściciel:** `<UZUPEŁNIJCIE po podziale, patrz PODZIAL.md>`. Tylko on zatwierdza zmiany.
- **Zmiana kontraktu:** osobny, mały PR (scope `BE` albo `DOCS`), zatwierdzony przez właściciela i osobę z FE, merge'owany **przed** kodem, który z niego korzysta. Nigdy nie zmieniasz kontraktu po cichu w PR z featurem.
- **Kolejność:** ticket → PR z kontraktem → BE robi endpoint, a FE równolegle robi UI na mockach → podmiana mocka na prawdziwe API.

**Mocki na FE:** każde wywołanie API to funkcja w `frontend/src/api/` (np. `getAlerts()`). Dopóki BE nie jest gotowy, funkcja zwraca na sztywno przykładowe dane zgodne z kontraktem i ma komentarz `// MOCK: BHL-xxx`. Kiedy endpoint jest gotowy, podmieniasz ciało funkcji na prawdziwy `fetch`, a komponenty nic nie zmieniają. Przed demo: `grep -r "MOCK:"` pokazuje, co jeszcze jest udawane.

## 8. Review przez drugiego agenta

Każdy PR sprawdza agent, który go NIE pisał (osobna sesja: `/review-pr <nr>`, patrz `.claude/commands/review-pr.md`). Autor PR nie odpowiada „poprawione”, tylko pushuje fix i aktualizuje sekcję Verify.

## 9. Dokumentacja i stack

- Dokumentacja jest krótka: `README.md` (jak odpalić, max 15 linijek) + decyzje.
- **Decyzje:** dyskusja toczy się w tickecie z labelką `decision`. Po rozstrzygnięciu zapisujesz osobny plik `docs/decisions/BHL-xxx.md` (max 5 linijek: co, dlaczego, odrzucone opcje). Nigdy nie dopisujesz do jednego wspólnego pliku, bo to robi konflikty przy każdym merge'u.
- Komentarze w kodzie tylko przy nieoczywistych rzeczach.

**Stack / komendy** (UZUPEŁNIJCIE na starcie):
```
BE:    <język/framework>   run: <...>   test: <...>   lint: <...>
FE:    <framework>         run: <...>   test: <...>   lint: <...>
INFRA: <docker/hosting>    up:  <...>
```
