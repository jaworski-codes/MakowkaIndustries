# Fala

Zweryfikowane komunikaty kryzysowe przez dźwięk.

Gdy nie ma sieci komórkowej ani internetu, Fala nadaje stan rejonu (alerty, strefy, punkty pomocy) jako dźwięk: radio FM, z laptopa, przez dowolny głośnik albo megafon. Telefon słucha mikrofonem, składa ramki, sprawdza podpis i pokazuje komunikat na mapie offline. Nie ma serwera ani kanału zwrotnego.

Nadawać może każdy, kto ma głośnik, więc odbiorca nie ufa temu, co usłyszał. Każda wiadomość ma podpis BLS12-381 (53 B stopki: ID klucza, czas wydania, ważność, podpis). Aplikacja pokazuje treść tylko ze statusem `verified`. Podróbki, zmienione bajty, przeterminowane nagrania i powtórki są odrzucane bez pokazywania treści.

## Jak to działa

```
konsola nadawcy (Electron)          eter                     telefon (Expo, iOS)
stan rejonu → treść → podpis  ──►  ggwave (≤140 B/ramkę)  ──►  mikrofon → ggwave (Swift/C++)
           → ramki → audio          głośnik / radio              → ramki → Assembler → verify() → mapa
```

Format bajtów jest kontraktem obu stron i siedzi w `packages/protocol/SPEC.md` razem z wektorami testowymi. Przepływność toru akustycznego zmierzona w `docs/bench.md` to ok. 164 bit/s z 1 m. W ciszy straty ramek wynoszą 0%, a przy rozmowie obok mikrofonu ok. 40%.

## Struktura

```
packages/
  protocol/        ramki, treść STAN, kodek punktów, podpis i weryfikacja, składanie ramek; bez Node/RN/audio
    README.md      jak działa kodek: nadawanie i odbiór
    SPEC.md        kontrakt: układ bajtów, statusy verify(), wektory testowe
    SECURITY.md    dlaczego tak zabezpieczamy (decyzje i ich historia)
    THREATS.md     model zagrożeń: ataki T1…, obrona i test dla każdego
  tokens/          design tokeny (kolory, typografia) encodera; decoder ma kopię w src/theme/
apps/
  encoder/         konsola nadawcy: Electron + React, mapa rejonu, podpis, nadawanie przez ggwave
    src/main/      podpis i nadawanie (proces główny)
    src/renderer/  UI konsoli
    src/audio/     ggwave → WAV/głośnik, CLI
  decoder/         aplikacja odbiorcy: Expo / React Native (iOS dev build)
    modules/mic/   natywny moduł Expo (Swift + ggwave C++): tylko audio → bajty
    src/           ekrany w atomic design, hooki, mapa MapLibre offline
tools/
  bench/           generator WAV i analiza logów do pomiarów toru akustycznego
  keys/            generowanie klucza demo (zaszyfrowany hasłem, poza repo)
  map/             pobieranie i wycinanie mapy offline
docs/bench.md      wyniki pomiarów
```

Cała logika protokołu i kryptografii jest tylko w `packages/protocol`. Aplikacje z niej korzystają, a natywny moduł nie parsuje ramek.

## Uruchomienie

Wymaga Node 22+. Do decodera potrzebne są Xcode i iPhone podłączony kablem.

```
npm install                          # cały monorepo
npm test                             # testy (protocol, encoder)
npm run typecheck                    # wszystkie paczki
node tools/keys/keygen.mts           # klucz demo → keys/demo.key.enc (raz)
npm run map:warsaw -w @fala/encoder  # mapa offline dla konsoli (raz, potrzebny internet)
npm run dev -w @fala/encoder         # konsola; klucz z keys/demo.key.enc albo ze ścieżki w FALA_KEY_FILE
npm run ios:device -w @fala/decoder  # build przez Xcode i instalacja na iPhonie
```

Klucze prywatne nigdy nie trafiają do repo (`*.key`, `*.key.enc` i `keys/` są w `.gitignore`).

Dokumentacja techniczna konsoli nadawcy: `apps/encoder/README.md`, aplikacji mobilnej: `apps/decoder/README.md`.
