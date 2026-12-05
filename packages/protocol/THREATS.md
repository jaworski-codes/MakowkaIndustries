# THREATS.md: model zagrożeń Fali

Atakujący ma własny nadajnik FM albo głośnik, może nagrywać i odtwarzać prawdziwe sygnały, zna protokół i kod aplikacji. Nie ma kluczy prywatnych urzędów, chyba że wyciekną (T12, T13).

**Status:** `MVP` = obrona w kodzie i test w BHL-30 · `później` = po demo · `opis` = tylko na Q&A, bez kodu.
Kolumna „Wynik” podaje status z `verify()` (BHL-29), który musi zwrócić test. Proponujemy dodać do statusów z BHL-29 jeszcze jeden: `malformed` (bajty nie dają się sparsować albo wersja jest nieznana).

| ID | Atak | Obrona | Status | Wynik w teście |
|---|---|---|---|---|
| T1 | Fałszywy nadajnik: komunikat podpisany kluczem atakującego | Podpis Ed25519 i lista zaufanych kluczy wbudowana w aplikację | MVP | nieznane ID nadawcy → `unknown_sender`; ID znanego nadawcy z obcym podpisem → `invalid` |
| T2 | Modyfikacja bajtu: wersja\|typ, ID wiadomości, treść albo stopka | Podpis obejmuje wszystko poza numerami ramek (SPEC.md) | MVP | `invalid` |
| T3 | Powtórka nagrania po czasie (T13) | Podpisany czas wydania i ważność, tolerancja ±5 min | MVP | `expired` |
| T4 | Powtórka w czasie ważności (B4): ten sam alarm drugi raz | Deduplikacja w `packages/protocol` po (nadawca, ID wiadomości, czas wydania). Magazyn ma limit wpisów, a wpis znika po końcu ważności komunikatu | MVP | drugi odbiór tej samej wiadomości oznaczony jako duplikat, bez drugiego alarmu |
| T5 | Przeniesienie komunikatu w inny region przez zmianę bajtów rejonu | Rejon jest w treści, więc jest objęty podpisem | MVP | `invalid` |
| T6 | Uprawniony nadawca poza zakresem (gmina podpisuje ewakuację Krakowa albo niedozwolony typ) | Zakres klucza na liście zaufanych: bbox i maska typów | MVP | `out_of_scope` |
| T7 | Śmieciowe lub ucięte bajty z mikrofonu | Parser zwraca status błędu i nigdy nie rzuca wyjątku | MVP | `malformed`, bez wyjątku |
| T8 | Zatrucie ramek (B3): obca ramka z tym samym ID wiadomości blokuje złożenie prawdziwej wiadomości | Podpis wykrywa podróbkę. Żeby prawdziwa wiadomość i tak się złożyła, decoder trzyma kilku kandydatów na (ID, nr ramki) i próbuje kombinacji (decyzja w BHL-23). Sama obrona nie może stać się DoS-em, więc ma twarde limity: max 3 kandydatów na (ID, nr ramki), max 32 sprawdzenia podpisu na wiadomość, max 16 wiadomości w buforze, wpis znika po 10 min | MVP | prawdziwa wiadomość → `verified` mimo obcej ramki; zalew obcych ramek → liczba sprawdzeń podpisu ≤ limit, a prawdziwa wiadomość jest `verified` albo czysto odrzucona |
| T9 | Downgrade wersji (D6) | Wersja jest w podpisanym bajcie, a decoder odrzuca nieznane wersje | MVP | `malformed` |
| T10 | Użycie podpisu z innego kontekstu | Prefiks domeny `FALA1` przed podpisywanymi danymi (SPEC.md) | MVP | podpis tych samych danych bez prefiksu `FALA1` (albo z innym) → `invalid` |
| T11 | Zły zegar w telefonie (D23): prawdziwy komunikat jako `expired` albo stary jako aktualny | Tolerancja ±5 min, przed sceną sprawdzamy czas na telefonach | opis | — |
| T12 | Wyciek klucza gminy | Krótkie delegacje i odwołanie nadawane ramką KLUCZ (BHL-32). W realu klucz na tokenie sprzętowym (D19) | później | — |
| T13 | Wyciek klucza RCB | 1–2 zapasowe klucze RCB wbudowane w aplikację (D20) | później | — |
| T14 | Fałszywa aplikacja, która pokazuje co chce (D22) | Poza protokołem: dystrybucja tylko oficjalnym kanałem | opis | — |
| T15 | Zagłuszanie | Atak na dostępność, nie na prawdziwość. Bronią powtórzenia i kilka kanałów | opis | — |
| T16 | Komunikat z czasem wydania > 5 min w przyszłości (podróbka albo zły zegar nadawcy) | Ta sama tolerancja ±5 min co w T3 | MVP | `invalid` (propozycja, decyzja w BHL-27) |

## Reguły wynikające z modelu

- Niezweryfikowany komunikat (`invalid`, `unknown_sender`, `out_of_scope`, `expired`, `malformed`) nigdy nie wygląda jak alarm: ani kolorem, ani dźwiękiem, ani wibracją (B6).
- Deduplikacja (T4) używa pól z podpisanych danych, nigdy bajtów podpisu, bo ten sam komunikat może mieć więcej niż jedno poprawne kodowanie podpisu.
- ALERT bez rejonu od nadawcy innego niż RCB nie da się sprawdzić względem bboxu (T6). Propozycja z BHL-23: rejon wymagany dla wszystkich poza RCB.
- Nowy atak: najpierw wiersz tutaj i test, potem obrona.
