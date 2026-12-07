# @fala/protocol

Fala's codec turns a region state into signed frames that can be broadcast as sound, and on the receiver's side assembles them back and verifies them. The encoder and decoder use the same code. The package does not depend on Node, React Native or audio.

The byte layout is described in [SPEC.md](SPEC.md), and the signature and trust model in [SECURITY.md](SECURITY.md).

## Broadcasting

`buildBroadcast(state, messageId, signInput, secretKey)` works in three steps:

1. `encodeState` serialises the region state: centre, flags, alerts, zones and points. Positions are stored as offsets from the centre in 10 m steps, within ±20 km.
2. `sign` appends the 53-byte footer with the key ID, issue time, validity and BLS12-381 signature.
3. `splitFrames` splits the result into frames: each has a 4 B header and up to 136 B of data. A message can have at most 15 frames.

Each frame is one ggwave transmission. The encoder broadcasts them in a loop until the state changes.

Data the format cannot hold ends with a `RangeError`, e.g. a point more than 20 km from the centre or more than 15 alerts. The operator should see such an error before broadcasting. The message ID counter and the issue time are managed by the encoder, not the codec.

Offsets are computed from `quantizeCenter(center)`, i.e. from the centre at the precision with which it goes on air. That way both sides compute from the same value.

## Receiving

`Receiver.push(bytes, now)` accepts any bytes from the microphone and does not throw. Every frame goes through five stages:

1. **Frame validation** (`parseFrame`): checks the length, version, type and numbering.
2. **Assembly** (`Assembler`): groups frames by message ID and frame count. Frames can arrive in any order and from different repeats of the loop. An incomplete buffer expires after 5 minutes without a new frame. There are at most 64 buffers, and on overflow the one that has gone longest without a frame is dropped.
3. **Verification** (`verify`): checks the signature, trust in the key, validity and whether the message has already been accepted.
4. **Content decoding** (`decodeState`).
5. **Comparison with the marker**: the marker is the newest (issue time, message ID) pair accepted for a given region, i.e. key and centre. Only a newer state passes; an older one is dropped as an attempt to roll the state back (THREATS T13).

The result takes one of three forms:

| Result | Meaning |
|---|---|
| `pending` | message still incomplete or frame rejected |
| `state` | a new, verified region state |
| `rejected` | message complete but rejected; `status` says why |

The rejection statuses are the `verify()` statuses (`invalid`, `unknown_sender`, `expired`, `malformed`, `replayed`) plus `bad_content`, `same` and `older`. The `replayed` status is a normal effect of the loop: every further repeat assembles the same message again.

Frame numbers are deliberately not signed, so that a message can be assembled from different repeats. A swapped number gives at most a wrong assembly, and `verify()` rejects that (THREATS T9).

## App responsibilities

`Receiver` keeps state only in memory, so the receiver app must itself:

- store the markers (`markers`) persistently, in a single write together with the displayed state, and pass them to the constructor after a restart;
- expire the region state after `validUntil`;
- use one `Receiver` instance for the whole time it is listening.

## Structure

| Module | Scope |
|---|---|
| `geo.ts` | region centre, offsets, distance, alert range |
| `content.ts` | region STATE content ↔ bytes |
| `frame.ts` | splitting into frames and frame validation |
| `assembler.ts` | frame assembly |
| `broadcast.ts` | sender path: state → frames |
| `receiver.ts` | receiver path: frames → state |
| `auth.ts`, `keyfile.ts` | signing, verification, key file |

The SPEC test vectors are available under `@fala/protocol/testing`. The tests (`npm test -w @fala/protocol`) check byte-for-byte encoding of the vectors, frame assembly, resistance to random bytes and the T9 and T13 defences.
