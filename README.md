# Fala

Zweryfikowane komunikaty kryzysowe przez dźwięk.

```
npm install                          # cały monorepo (Node 22+)
npm test                             # testy packages/protocol
npm run typecheck                    # wszystkie paczki
npm run map:warsaw -w @fala/encoder  # mapa offline dla konsoli (raz, potrzebny internet)
npm run dev -w @fala/encoder         # konsola; klucz z keys/demo.key.enc albo ze ścieżki w FALA_KEY_FILE
npm run ios:device -w @fala/decoder  # build przez Xcode i instalacja na iPhonie z kabla
```

Konsola nadawcy (aplikacja desktopowa): `apps/encoder/README.md`.
