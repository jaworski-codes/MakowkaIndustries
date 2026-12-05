# Fala

Zweryfikowane komunikaty kryzysowe przez dźwięk. Zasady pracy: `CLAUDE.md`.

```
npm install                          # cały monorepo (Node 22+)
npm test                             # testy packages/protocol
npm run typecheck                    # wszystkie paczki
npm run ios:device -w @fala/decoder  # build przez Xcode i instalacja na iPhonie z kabla
```

iPhone: włącz Developer Mode, w Xcode zaloguj Apple ID (Signing & Capabilities).
Darmowe Apple ID: instalacja ważna 7 dni.
