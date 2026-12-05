# Fala

Zweryfikowane komunikaty kryzysowe przez dźwięk.

```
npm install                          # cały monorepo (Node 22+)
npm test                             # testy packages/protocol
npm run typecheck                    # wszystkie paczki
npm run ios:device -w @fala/decoder  # build przez Xcode i instalacja na iPhonie z kabla
npm run ios:device -w @fala/decoder -- --configuration Release  # demo: JS w aplikacji, bez Maca
```

Pierwsze uruchomienie na iPhonie: Apple ID zalogowane w Xcode, na iPhonie Developer Mode
(Ustawienia → Prywatność i ochrona), po instalacji zaufaj certyfikatowi (Ustawienia → Ogólne →
VPN i urządzenia zarządzane). iPhone i Mac w tej samej sieci Wi‑Fi (Metro na porcie 8081).
