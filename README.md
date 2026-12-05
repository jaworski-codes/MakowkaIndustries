# Fala

Zweryfikowane komunikaty kryzysowe przez dźwięk.

```
npm install                          # cały monorepo (Node 22+)
npm test                             # testy packages/protocol
npm run typecheck                    # wszystkie paczki
npm run ios:device -w @fala/decoder  # build przez Xcode i instalacja na iPhonie z kabla
npm run map:warsaw -w @fala/encoder  # raz: mapa offline Warszawy (internet, ~kilkadziesiąt MB)
npm run dev -w @fala/encoder         # konsola nadawcy (Electron)
npm run build:mac -w @fala/encoder   # .dmg/.zip w apps/encoder/dist (tylko na Macu)
```
