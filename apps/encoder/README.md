# Fala Console (`@fala/encoder`)

Technical documentation of the sender app. It is for people who develop the console or want to understand how it works inside.

The console UI is in Polish only. Labels and messages quoted below are given in Polish as they appear on screen, with an English translation.

## Contents

1. [In short](#1-in-short)
2. [Running](#2-running)
3. [How the app is built](#3-how-the-app-is-built)
4. [Message path: from click to sound](#4-message-path-from-click-to-sound)
5. [Key and signature](#5-key-and-signature)
6. [Broadcasting](#6-broadcasting)
7. [Operator data and region](#7-operator-data-and-region)
8. [Offline map](#8-offline-map)
9. [Window security](#9-window-security)
10. [Tests](#10-tests)
11. [Command-line tool](#11-command-line-tool)
12. [Error messages](#12-error-messages)
13. [Limitations and plans](#13-limitations-and-plans)
14. [Glossary](#14-glossary)

## 1. In short

The console is a laptop app for a crisis management centre. The operator picks messages from the dictionary and marks aid points on the map. The console turns this into a **region state**, signs it with the centre's key, splits it into **frames** and turns them into sound. A phone with the Fala app picks up this sound with its microphone, checks the signature and shows the messages.

Key assumptions:

- **Fully offline.** The console has no server and sends nothing to the network. The map, signing and sound generation all work locally.
- **Protocol logic lives in one place.** The byte layout and cryptography are implemented by `packages/protocol`, and the console only uses it. The contract is described in `packages/protocol/SPEC.md`, and the security decisions in `packages/protocol/SECURITY.md`.
- **The private key never reaches the interface.** Only the app's main process signs (see [section 3](#3-how-the-app-is-built)).

## 2. Running

Requirements: Node 22+. Commands are run from the repository root.

```
npm install                           # dependencies of the whole monorepo
npm run map:warsaw -w @fala/encoder   # download the offline map (once, needs internet)
node tools/keys/keygen.mts            # generate the centre's key (once, password of at least 12 characters)
npm run dev -w @fala/encoder          # start the console in development mode
```

- **The map** goes to `apps/encoder/resources/map/` and is not in git.
- **The key** goes to `keys/demo.key.enc`, encrypted with the password. `keygen` also prints the public key in hex.
- **The mobile app** has the centre's public key hard-coded in `apps/decoder/src/data/trustedKeys.ts` (`keyId: 0`). After generating a new key you have to replace the value there, otherwise the phone will reject every signature.

| Environment variable | Default | Meaning |
|---|---|---|
| `FALA_KEY_FILE` | `<repo>/keys/demo.key.enc` | path to the encrypted key file |

## 3. How the app is built

The console is written in **Electron**, a framework for desktop apps built with web technologies. An Electron app consists of two kinds of processes that deliberately have different privileges:

| Part | What it is | What it does in the console | Directory |
|---|---|---|---|
| **Main process** (*main*) | a Node.js process with access to the disk and the system | holds the key, signs, generates sound, serves the map | `src/main/` |
| **Renderer** | the app window, i.e. a React page | operator interface, sound playback | `src/renderer/` |
| **Preload** | a small script run in the window before the interface | exposes 4 strictly defined main-process functions to the window | `src/preload/` |

The window has no access to the disk or the key. When it needs something signed, it sends a message to the main process and waits for the answer. This mechanism is **IPC** (*inter-process communication*). Thanks to this split, even a bug in the interface does not give access to the key.

```mermaid
flowchart LR
  subgraph win [Renderer: app window]
    UI[Operator interface] --> HB[useBroadcast]
    HB --> WA[Sound playback]
  end
  subgraph mainproc [Main process]
    B[Broadcaster] --> S[Signer: key and signature]
    S --> PR["@fala/protocol"]
    B --> GG[ggwave: frames to sound]
  end
  HB -- "IPC: prepare broadcast" --> B
  B -- "IPC: sound and summary" --> HB
```

### Functions available to the window

Preload exposes a `window.fala` object in the window, and the window talks to the main process only through it:

| Function | IPC channel | Response |
|---|---|---|
| `keyStatus()` | `key:status` | whether the key is unlocked |
| `unlockKey(password)` | `key:unlock` | success or the reason for refusal |
| `lockKey()` | `key:lock` | locks the key and clears the broadcast cache |
| `prepareBroadcast(state, validMinutes)` | `broadcast:prepare` | ready sound (`Float32Array`, 48 kHz) with a summary, or the reason for refusal |

The main process only handles calls from its own app window. Any other call gets the `forbidden` response.

### Directory layout

```
src/
  main/       main process: window, IPC, key, signing, message counter, map
  preload/    bridge between the window and the main process
  renderer/   React interface
    domain/   pure functions: points, alerts, region, airtime estimate
    state/    app state (operator draft, broadcasting)
    hooks/    broadcasting and key unlock logic
    components/  components in atomic design (CLAUDE.md, section 7)
  audio/      ggwave: frames to sound and back, WAV files, CLI
```

## 4. Message path: from click to sound

1. **The operator edits the draft.** The interface keeps messages, range, drill mode and points as a `ConsoleDraft`.
2. **The draft becomes a region state.** `toRegionState` removes fields needed only by the console (e.g. the point name) and leaves a `RegionState`, i.e. exactly what goes on air.
3. **The window asks for a broadcast.** `prepareBroadcast(state)` passes the state over IPC to the main process.
4. **The main process signs.** `buildBroadcast` from `@fala/protocol` encodes the state, appends the 53-byte footer with the signature and splits the result into frames (up to 140 B each, at most 15 frames).
5. **Frames become sound.** `framesToSamples` turns each frame into one ggwave signal in `audible-fastest` mode (audible, fastest), with 0.1 s of silence between frames.
6. **The window plays the sound** through WebAudio, once or in a loop (see [section 6](#6-broadcasting)).

## 5. Key and signature

Code: `src/main/signer.ts`, `src/main/issue.ts`, `src/main/signing.ts`.

**Unlocking.** The key is stored on disk encrypted with a password. After the password is entered, the main process decrypts it and keeps it only in memory. Locking overwrites the key bytes with zeros. The console refuses to unlock the test key from `SPEC.md`, because its private part is public and anyone could use it to sign a fake message.

**Message number.** Every new message gets the next 16-bit number. The phone recognises repeats by it, so the same number must not go to two different messages:

- The number and issue time of the last message are saved in `<app data directory>/issue-key0.json` **before** the frames reach the window. Even a crash during broadcasting will not cause a number to be reused.
- The write is atomic: first a temporary file, then a swap.
- Signatures are made one after another, in a queue. Two simultaneous requests will not get the same number.
- After 65,535 the counter wraps to 0.
- If the counter file is corrupted, the console refuses to sign instead of starting from zero.

**The issue time** is rounded down to the full minute and never goes backwards. If the computer clock is more than 300 s behind the last signed message, the console refuses to sign, because phones would reject such a message anyway. With a smaller step back it signs and warns the operator.

**Signature parameters:** `keyId = 0`, validity selectable only in the „Komunikaty” (Messages) tab, below the message list: 30 min or 1 h (default) (BHL-107). The main process accepts only these two values and rejects any other that comes from the window. Shorter than 30 min is not possible, because SPEC requires signing a new message when < 15 min of validity is left. We do not offer more than 1 h, because longer validity means a longer window in which an old, still valid recording can fool a phone that has not heard the newer state (THREATS T13). A validity change takes effect from the next signed message.

## 6. Broadcasting

Code: `src/main/broadcast.ts`, `src/renderer/src/hooks/useBroadcast.ts`, `src/renderer/src/domain/airtime.ts`.

### Modes

| Mode | Number of passes | Behaviour on state change |
|---|---|---|
| **Nadaj 2×** (Broadcast 2×) | 2 | a change during broadcasting does not go on air; you have to broadcast again |
| **Nadawaj w pętli** (Broadcast in a loop) | until stopped | the new state goes on air 2 s after the last edit |

A **pass** is one playback of all frames of a message. There is 0.1 s of silence between passes. A new message starts playing only after the current pass ends, so frames of two messages never mix.

### Signature reuse

The main process remembers the last signed message. If the state has not changed and at least 15 minutes of validity are left, it returns the same sound without signing again. Repeats therefore have identical bytes, and a new message number is created only when it is really needed. In loop mode the window asks every 60 s whether the message needs refreshing. When validity runs out, the main process signs it anew.

### Airtime

The console estimates airtime live with the formula:

```
time = 0.9 s × number of frames + 0.033 s × bytes on air + 0.1 s × (number of frames − 1)
```

The constants come from measurement, not from the protocol. The measurement in `docs/bench.md` confirmed the formula (368 B in 15.3 s) and gave a throughput of 164 bit/s.

| Content | Size with signature | Frames | One pass | Two passes |
|---|---|---|---|---|
| 3 points | 79 B | 1 | 3.6 s | 7.3 s |
| 20 points | 181 B | 2 | 8.1 s | about 16 s |

**Why two passes.** The phone assembles a message from frames coming from different passes. `SPEC.md` assumes about 6% lost frames, and at that loss rate two passes give at least a 99% chance of reception. In the measurement, loss was 0% in silence at 1 m and 42.5% with people talking right next to the phone's microphone. In noise it is therefore better to broadcast in a loop.

## 7. Operator data and region

Code: `src/renderer/src/domain/`, `src/renderer/src/state/`.

- **Saving the draft.** Everything the operator sets is saved in `localStorage` (key `fala.v3.draft`) and comes back after a restart.
- **Checking saved data.** At startup `parseDraft` checks the draft and drops what the protocol cannot encode: unknown and duplicate alert codes, excess alerts (over 15), corrupted points and points that would make the state not fit in 15 frames.
- **Region.** For now there is one fixed region: Warsaw, centre (52.2297, 21.0122). The phone tells regions apart by their centre, so it must not change between messages.
- **Alert range:** 20 km, 52 km, 100 km, 200 km or all of Poland (`ALERT_RADII` in `domain/region.ts`).
- **The message dictionary** (`domain/alerts.ts`) is a copy of the table in `SPEC.md`. Eventually it should move to `packages/protocol`, shared with the mobile app.
- **Aid points** (`domain/points.ts`):
  - position rounded to 10 m, within 20 km of the region centre
  - hours only on the full hour and half hour (quarter hours are rejected with a message, not rounded)
  - the point name stays in the console and does not go on air

## 8. Offline map

Code: `src/main/mapFiles.ts`.

The map is a single file in **PMTiles** format (OpenStreetMap data in the Protomaps style). The window does not read files directly, so the main process serves the map under its own `fala://` address, which works like a small local file server without a network:

- it responds with parts of the file (HTTP `Range` header), because that is how the PMTiles library reads the map
- it rejects paths that go outside the map directory (403) and ranges outside the file (416)

The map area is the same as in the mobile app (`tools/map/fetch-map.mjs`).

## 9. Window security

Code: `src/main/index.ts`, `src/renderer/index.html`.

- **Context isolation and sandbox** (`contextIsolation`, `sandbox`). Interface code has no access to Node.js or the system.
- **No navigation.** The window cannot go to another address. Attempts to open a new window are blocked, and `https:` links are opened by the system browser.
- **Content Security Policy** in `index.html` restricts script and resource sources.

## 10. Tests

```
npm test -w @fala/encoder   # console tests (vitest)
npm run typecheck           # type check of all packages
```

| File | Scope |
|---|---|
| `main/signer.test.ts` | signature matching the demo key, every allowed validity and rejection of any other, wrong password, missing file, counter after restart, clock set back, parallel signing, corrupted counter, rejection of the test key, locking |
| `main/issue.test.ts` | numbering from 0, counter wrap past 65,535, issue time never going back, the 300 s boundary |
| `main/broadcast.test.ts` | sound decodes to correctly signed frames, no re-signing of the same state, re-signing before validity ends (also for 30 min), new validity only from the next signature, parallel requests |
| `audio/audio.test.ts` | frames → WAV → frames without a bit changed, loop audible in every pass, time matching the formula, rejection of frames over 140 B |
| `domain/airtime.test.ts` | estimate matching the airtime table in `SPEC.md`, 12 points in 1 frame, 13 in 2 |
| `domain/draft.test.ts` | checking the saved draft |
| `domain/points.test.ts` | position rounding, 20 km limit, hours, removal of console-only fields |
| `domain/alerts.test.ts` | grouping of the message dictionary |

The tests cover the whole path without a speaker: state → signature → sound → decoding → verification. Over-the-air reception is measured separately in `docs/bench.md`.

## 11. Command-line tool

For working with sound without starting the console:

```
npm run audio -w @fala/encoder -- wav <file.wav> <frame-hex>...   # write one pass to a WAV file
npm run audio -w @fala/encoder -- play <frame-hex>...             # play in a loop (macOS only)
npm run audio -w @fala/encoder -- decode <file.wav>               # read frames from a recording
```

## 12. Error messages

On refusal the main process returns `{ ok: false, reason }` to the window, and the console shows `reason` to the operator:

| Message | Cause | What to do |
|---|---|---|
| „Brak pliku klucza” (No key file) | there is no file at `FALA_KEY_FILE` nor `keys/demo.key.enc` | run `keygen` or set the path |
| „Złe hasło albo uszkodzony plik klucza” (Wrong password or corrupted key file) | the key could not be decrypted | enter the correct password |
| „To publiczny klucz testowy ze SPEC” (This is the public test key from SPEC) | the test key was unlocked | use a key from `keygen` |
| „Klucz jest zablokowany” (The key is locked) | broadcast attempted without unlocking | unlock the key |
| „Zapisany licznik wiadomości jest uszkodzony” (The saved message counter is corrupted) | the `issue-key0.json` file has bad contents | fix it or delete the file deliberately |
| „Zegar komputera jest N min za…” (The computer clock is N min behind…) | clock set back by more than 300 s | fix the clock |
| „Stanu rejonu nie da się zakodować” (The region state cannot be encoded) | e.g. the state does not fit in 15 frames | remove some points or messages |
| „Nie da się zapisać licznika” (The counter cannot be saved) | disk write error | check permissions and free space |

## 13. Limitations and plans

- **One region and one key.** The message counter is local, so only one console can sign with a given key.
- **Zones** (e.g. a flood area) are already supported by the protocol, but the console does not draw them yet.
- **No installer.** The console is run from the repository.

Planned for the future:

- **Light theme.** Today the console has only a dark theme. We plan a light theme switch, useful e.g. in a brightly lit operations room. Colours come from design tokens (`packages/tokens`, loaded by `renderer/src/styles/applyTokens.ts`), so a light theme is mostly a second set of tokens and a switch in the interface. A light version of the map style (`renderer/src/map/style.ts`, `styles/map.css`) has to be prepared separately, because it has its own hard-coded colours.

## 14. Glossary

| Term | Meaning |
|---|---|
| Electron | a framework for desktop apps built with web technologies (HTML, JS, React) |
| Main process (main) | the part of the app with access to the disk and the system; in the console it holds the key and signs |
| Renderer | the app window, i.e. the React interface; no access to the disk or the key |
| Preload | a script that exposes selected main-process functions to the window |
| IPC | inter-process communication: the window sends a request, the main process replies |
| ggwave | a library that turns bytes into sound and back |
| Frame | a part of a message sent as one signal, up to 140 B |
| Pass | one playback of all frames of a message |
| Region state | everything in force in a region: messages, range, drill mode, points |
| Footer | 53 bytes at the end of a message: key ID, issue time, validity, BLS12-381 signature |
| Message number | the next 16-bit number, by which the phone recognises repeats |
| Validity | how long the phone treats a message as current (30 min or 1 h in the console) |
| PMTiles | an offline map format stored in a single file |
| WebAudio | the browser interface for playing sound |
