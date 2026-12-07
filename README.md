# Fala

> This project was prepared for the BHL hackathon.

Verified crisis messages over sound.

When there is no cellular network or internet, Fala broadcasts the state of a region (alerts, zones, aid points) as sound: over FM radio, from a laptop, through any speaker or megaphone. The phone listens with its microphone, assembles the frames, checks the signature and shows the message on an offline map. There is no server and no return channel.

Anyone with a speaker can broadcast, so the receiver does not trust what it hears. Every message carries a BLS12-381 signature (a 53 B footer: key ID, issue time, validity, signature). The app shows content only with the `verified` status. Forgeries, altered bytes, expired recordings and replays are rejected without showing their content.

## How it works

```
sender console (Electron)                air                         phone (Expo, iOS)
region state → content → signature  ──►  ggwave (≤140 B/frame)  ──►  mic → ggwave (Swift/C++)
             → frames → audio            speaker / radio             → frames → Assembler → verify() → map
```

The byte format is the contract between both sides and lives in `packages/protocol/SPEC.md` together with the test vectors. The throughput of the acoustic path measured in `docs/bench.md` is about 164 bit/s at 1 m. Frame loss is 0% in silence and about 40% with people talking next to the microphone.

## Structure

```
packages/
  protocol/        frames, STATE content, point codec, signing and verification, frame assembly; no Node/RN/audio
    README.md      how the codec works: broadcasting and receiving
    SPEC.md        contract: byte layout, verify() statuses, test vectors
    SECURITY.md    why we secure it this way (decisions and their history)
    THREATS.md     threat model: attacks T1…, defence and test for each
  tokens/          design tokens (colours, typography) for the encoder; the decoder has a copy in src/theme/
apps/
  encoder/         sender console: Electron + React, region map, signing, broadcasting via ggwave
    src/main/      signing and broadcasting (main process)
    src/renderer/  console UI
    src/audio/     ggwave → WAV/speaker, CLI
  decoder/         receiver app: Expo / React Native (iOS dev build)
    modules/mic/   native Expo module (Swift + ggwave C++): audio → bytes only
    src/           atomic design screens, hooks, offline MapLibre map
tools/
  bench/           WAV generator and log analysis for acoustic path measurements
  keys/            demo key generation (password-encrypted, outside the repo)
  map/             downloading and cutting the offline map
docs/bench.md      measurement results
```

All protocol and cryptography logic lives only in `packages/protocol`. The apps use it, and the native module does not parse frames.

## Running

Requires Node 22+. The decoder needs Xcode and an iPhone connected by cable.

```
npm install                          # whole monorepo
npm test                             # tests (protocol, encoder)
npm run typecheck                    # all packages
node tools/keys/keygen.mts           # demo key → keys/demo.key.enc (once)
npm run map:warsaw -w @fala/encoder  # offline map for the console (once, needs internet)
npm run dev -w @fala/encoder         # console; key from keys/demo.key.enc or the path in FALA_KEY_FILE
npm run ios:device -w @fala/decoder  # build with Xcode and install on the iPhone
```

Private keys never go into the repo (`*.key`, `*.key.enc` and `keys/` are in `.gitignore`).

Technical documentation of the sender console: `apps/encoder/README.md`; of the mobile app: `apps/decoder/README.md`.
