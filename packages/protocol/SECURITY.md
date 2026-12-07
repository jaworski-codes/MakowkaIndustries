# SECURITY.md: how Fala secures messages and why this way

This document explains how the security works and justifies every decision. If anything here disagrees with other files, the byte and status layout in `SPEC.md` is binding. The list of attacks and tests is in `THREATS.md`, and the code in `src/auth.ts` (signing and verification), `src/receiver.ts` (state marker, T13), `src/assembler.ts` (buffer limit, T15) and `src/keyfile.ts` (key file).

## 1. The problem

Fala broadcasts crisis messages over sound: from a laptop through any speaker or radio to a phone. The channel has three properties that shape the whole design:

- **Anyone can broadcast.** An FM transmitter or a speaker costs next to nothing, so the receiver cannot trust the mere fact that it heard something.
- **The channel is one-way.** The phone cannot answer the sender, so there is no key exchange, no challenges and no acknowledgements. Everything needed for verification must arrive in the message itself or already be in the app.
- **Every byte costs airtime.** The acoustic modem (ggwave) carries a fraction of what a network does. Security bytes make every message longer and increase the chance that interference corrupts one of the frames.

Goal from BHL-60: the receiver knows that the message comes from a trusted sender and has not been altered or re-broadcast, with the smallest possible overhead.

## 2. The solution in short

Every message ends with a **53-byte footer**:

```
key ID (1 B) | issue time (3 B) | validity (1 B) | BLS12-381 signature (48 B)
```

- The sender signs with its private key: the header (version, type, message ID), the content and the first 5 B of the footer.
- The phone has a built-in list of public keys of trusted senders and checks the signature, the time and whether it has already seen the message.
- The app shows **only** the `verified` status as a genuine message (the "verified" badge). For `unknown_sender` and `invalid` the app shows only that it received an unverified message, without its content. There is no alarm (sound, vibration): receiving starts after "Listen" is tapped, so the user is looking at the screen.

## 3. Choosing the signature scheme

### Why an asymmetric signature and not a shared secret (HMAC)

With HMAC the same key is used to create and to check the tag. Verification happens on the phone, so the key would have to be in every copy of the app. Extracting it once would be enough to forge any message. A short HMAC tag (8–16 B) would be the smallest, but it gives no security. **Rejected.**

With an asymmetric signature the phone has only the public key. Extracting it from the app gives an attacker nothing.

### Comparison of candidates

| Scheme | Signature | Security | Notes | Decision |
|---|---|---|---|---|
| truncated HMAC-SHA256 | 8–16 B | none with the key in the app | see above | rejected |
| BN254 (BLS) | 32 B | about 100 bits | curve weakened by attacks on the discrete logarithm in extension fields, no serialisation standard | rejected |
| **BLS12-381, short signatures** | **48 B** | **about 117–120 bits** | IETF standard (draft-irtf-cfrg-bls-signature), used in Ethereum, audited library | **chosen** |
| Schnorr with a shortened challenge | about 48 B | about 128 bits | non-standard construction, no ready library, easy to get wrong | rejected |
| Ed25519 | 64 B | about 128 bits | simplest, fastest, built into Node | rejected (16 B more) |
| ECDSA P-256 | 64 B | about 128 bits | needs good randomness for every signature | rejected |

**Why BLS12-381.** It is the smallest asymmetric signature that is at the same time a standard, has an audited JS implementation (`@noble/curves`) and works in React Native without native code. Compared with Ed25519 it saves 16 B on every message.

**Costs of this decision, accepted deliberately:**

- **Slightly lower security margin:** about 117–120 bits instead of about 128. For messages valid for at most 64 h this margin is still huge.
- **Slower verification:** about 35 ms on a laptop and about 51 ms without JIT (`node --jitless`), compared with a fraction of a millisecond for Ed25519. The phone verifies one message every few seconds, so this is not a bottleneck. We did not measure the time on an iPhone; the team decided it was unnecessary.
- **Larger public key:** 96 B instead of 32 B. The key lives in the app and is not sent in the signal, so this does not matter.
- **New dependency:** `@noble/curves`. Approved by the team (BHL-60).

**Why the "short signatures" variant.** BLS has two variants: signature in G1 (48 B) and key in G2 (96 B), or the other way round. The signature goes over sound and the key does not, so we pick the variant with the smaller signature.

**Additional advantages of BLS:**

- **The signature is deterministic.** It needs no randomness when signing, so there is no class of bugs like in ECDSA, where a repeated nonce reveals the key.
- **The same bytes in every broadcast.** Every repeat of a message has an identical signature, which makes it easier to assemble frames from several repeats.
- **Aggregation unused.** We do not use signature aggregation, so the *rogue-key* attacks typical of aggregation do not affect us.

## 4. Footer fields: every byte and why this many

| Field | Size | Alternative | Why this way |
|---|---|---|---|
| Key ID | 1 B | 2 B (old design) or 0 B (check all keys) | 256 senders is plenty. 0 B would mean several BLS verifications for every forgery (tens of ms each) and ambiguity about who signed. 1 B is a reasonable compromise. |
| Issue time | 3 B, minutes since 2026-01-01 | 4 B, unix seconds | The clock tolerance is ±5 min and validity is counted in quarter hours, so seconds add nothing. 2²⁴ minutes is about 31 years, i.e. until 2057. A custom epoch instead of 1970 saves bits. |
| Validity | 1 B, units of 15 min | 2 B, minutes | Gives a range from 15 min to 63 h 45 min. A message that lives longer is broadcast periodically anyway, so each broadcast can have a new issue time. The sender rounds up (50 min → 60 min), because a message must not expire earlier than the sender intended. `0` is invalid (`malformed`), because a message valid for 0 minutes makes no sense. |
| Signature | 48 B | 64 B (Ed25519) | see section 3 |

**53 B in total instead of 72 B** in the first design (2 + 4 + 2 + 64). That is 19 B less, about 26%.

The footer is **once per message**, not per frame. A message of several frames pays these 53 B only once. Signing individual frames would cost 53 B times the number of frames.

All multi-byte fields are big-endian. That is network order and the default in `DataView`.

## 5. What is signed and what is not

```
signed = version|type ‖ message ID ‖ content ‖ key ID ‖ issue time ‖ validity
```

Principle: **the signature covers everything that affects the meaning of the message.**

- **Version.** An attacker cannot swap the version to make the receiver interpret the same bytes according to a different format.
- **Type.** The same bytes will not be read as a different kind of message.
- **Message ID.** It is part of the replay detection key, so it must be tamper-proof.
- **The whole content.** The content includes, among other things, the region, so the message cannot be moved to another region.
- **Footer fields before the signature.** It is impossible to extend validity, change the time or substitute another key ID.

**Frame number and frame count are not signed, deliberately.** A message is broadcast several times, and the receiver may assemble it from frames coming from different repeats. If the numbers were signed, every combination would have to come from a single broadcast. Swapping a number can at most break assembly, and then the assembled message does not pass signature verification. A fake message cannot be obtained this way.

**Domain separation (DST).** The message is hashed to the curve with the tag `FALA1_BLS_SIG_BLS12381G1_XMD:SHA-256_SSWU_RO_NUL_`. A signature made with the same key in another system, or in a future version of Fala with a different DST, will not pass our verification, and vice versa. The tag is not sent in the signal, so it costs nothing. In the first design this role was played by a `"FALA1"` prefix prepended to the signed data. DST is the standard place for the same thing in BLS.

## 6. How the sender signs

1. The encoder encodes the content (BHL-58).
2. It calls `sign(header, content, { keyId, issuedAt, validMinutes }, secretKey)`:
   - checks field ranges; on error it throws `RangeError`, because it is an operator error, not bytes from the air, and it is better to stop it than to broadcast something broken,
   - truncates the time to the full minute and rounds validity up to 15 min,
   - builds `signed`, hashes it to G1 with the DST and signs it with the private key,
   - returns `content ‖ footer`.
3. The engine cuts the result into frames and adds headers.

**Sender requirement:** two different messages from the same key in the same minute must have different message IDs (section 8). The encoder takes the ID from one counter per key, which meets this (section 8).

## 7. How the receiver verifies

The engine assembles a complete set of frames and calls `verify(header, body, trustedKeys, now, seen)`. Order of checks:

| Step | Check | Result on failure | Why at this point |
|---|---|---|---|
| 1 | length > 53 B, version 1, validity ≠ 0 | `malformed` | the cheapest check, filters out microphone noise before we start computing cryptography |
| 2 | key ID is on the list | `unknown_sender` | without a key there is nothing to verify, and this check costs nothing |
| 3 | signature | `invalid` | the only expensive check; only authentic bytes reach step 4 |
| 4 | issue time is no more than 5 min in the future | `invalid` | see below |
| 5 | the message has not expired (with 5 min tolerance) | `expired` | time is checked only after the signature, because an unsigned time cannot be trusted |
| 6 | the message is not yet in `seen` | `replayed` | the replay is authentic, but it is not shown a second time as new |

**`verify()` never throws.** The input is whatever the microphone heard: noise, truncated frames, damaged curve points. An exception would crash listening, while an error status can be shown. Even a broken signature encoding, which the library reports with an exception, is turned into `invalid`.

**Why a time in the future is `invalid` and not a separate status.** Such a message is either a forgery prepared "in advance" or a sender with a wrong clock. In neither case may it be shown as genuine, and a separate status would need a separate UI view with no gain in the demo (decision from BHL-27, moved here).

**Why a 5 min tolerance.** A phone without a network counts time from its own clock, and that clock can drift. The tolerance is small enough not to meaningfully extend a message's life, and large enough that ordinary clock drift does not reject genuine messages.

**Statuses and UI:**

| Status | Meaning | What the app shows |
|---|---|---|
| `verified` | valid signature, time within the window, first time | the message as genuine, "verified" badge |
| `replayed` | like `verified`, but already shown | nothing new, the message is already on screen |
| `expired` | genuine, but outdated | nothing; a state that expires after being accepted is moved to history by the app itself (SPEC, "Receiving" step 5) |
| `unknown_sender` | signed with a key not on the list | "unverified message received", without content |
| `invalid` | forgery, change in transit or time in the future | "unverified message received", without content |
| `malformed` | garbage, wrong format | nothing or a log entry |

Rule from CLAUDE.md: content without `verified` never reaches the UI, not even with a warning, because a forgery with a warning still carries the attacker's content. `verify()` returns content only for `verified` and `replayed` anyway. The app shows the mere fact of receiving an unverified message neutrally (without alert colours and icons), so that the user knows someone is broadcasting something unsigned. An attacker could flood the screen with this, so it is a single notice with the time of the last such reception, not a list. It disappears 5 min after the last unverified reception (like the assembly buffer). The notice does not accuse the sender of forgery, because a genuine message also gets `invalid` on a phone whose clock is off by more than 5 min, and a corrupted key ID byte gives `unknown_sender` (THREATS, "Phone clock"). That is why it says "unverified", not "fake".

## 8. Replays

Someone records a genuine message and plays it back later. The signature will not detect this, because the bytes are original. We defend in two ways:

- **After validity has passed:** issue time and validity are signed, so replaying an old recording gives `expired`. Hence validity in every message instead of "forever" messages.
- **Within validity:** the phone remembers in `seen` the key `(key ID, message ID, issue time)` of every verified message. A second reception gives `replayed`. `verify()` itself removes from `seen` entries that would already have expired, so memory does not grow without bound.

To be honest: within validity a replay carries **genuine** content that the sender really issued. The only harm would be showing it a second time as new, and we block that. Telling an attacker's replay apart from a deliberate retransmission by the sender is impossible and not needed. After an app restart `seen` is empty, but the marker of the newest state is on disk, so a replay of the same message is not shown a second time (see below).

The key in `seen` includes the issue time, so that the message ID (2 B) can repeat over a longer period. Hence the requirement: a unique ID within a key and a minute. Since #12 and #15 the encoder takes the ID from a counter, which meets the requirement as long as one key has one counter.

### Replay of an older region state (T13)

Since BHL-58 there is one message type: STATE, i.e. the whole state of a region. A newer message replaces an older one entirely, and an empty one ends all alerts. This opens an attack that did not exist before. At 12:00 RCB (the Polish Government Centre for Security) broadcasts an empty state, at 12:10 an evacuation. The attacker jams the genuine loop and plays the recording from 12:00. A phone that has not yet received the 12:10 message shows a **verified** "nothing is in force". This is worse than no reception, because it looks like a confirmation of safety.

Defence:
- For each `(key ID, region centre)` pair the phone keeps a marker of the newest `(issue time, message ID)` and ignores anything older.
- The marker stays **after the state expires**. Otherwise, after a short message expired, it would be possible to go back to an older one with a longer validity.
- The marker and the current state stay **after an app restart**, because they are stored on disk. A message equal to the marker (the same one the encoder repeats in a loop) changes nothing.
- The UI shows the state's issue time ("as of 12:00"), so that an outdated state does not look current.

The rule is in SPEC, "Receiving" step 4 (PR #15). Comparison with the marker is protocol logic, so the implementation and the T13 test are in `packages/protocol`, and the app only stores the marker. A window remains for a phone that has not yet heard the newer message, at most until the older message's validity ends + 5 min tolerance (about 65 min by default).

## 9. Keys and who has them

| Key | Size | Who has it | Where |
|---|---|---|---|
| sender's private key | 32 B | only the encoder operator of the given sender | the encoder laptop, a password-encrypted file, never in the repo (`.gitignore`: `*.key`, `*.key.enc`, `/keys/`) |
| sender's public key | 96 B | everyone | built into the app as a `key ID → key` list |
| test key | 32 B / 96 B | everyone (it is in SPEC) | tests only, never on the list in the demo build |

- `0x00` is RCB (the headquarters), further IDs are other senders.
- Keys are generated by `generateKeyPair()` (BLS `keygen`, random 48 B seed).
- **Trust model: a flat list.** The phone trusts exactly the keys it has in the build. Keys do not arrive over sound, because then an attacker could broadcast their own. A new sender means a new app build. This is the simplest model that can be shown in the demo. A delegation chain (RCB → voivode → municipality) and key revocation are outside the MVP.
- **Password-encrypted key file** (BHL-82): `encryptSecretKey` / `decryptSecretKey` in `packages/protocol`, because CLAUDE.md §7 keeps all cryptography in this package. The file is 77 B: version, 16 B salt, 12 B IV, AES-256-GCM(private key) + tag. The encryption key is PBKDF2-SHA256 with 600,000 iterations (OWASP recommendation, about 230 ms), and the version and salt are in the AAD, so changing them breaks decryption. A wrong password or a corrupted file always gives an error, never a garbage key. WebCrypto only, no new dependencies (rejected: scrypt/argon2 with a new library). The demo key is generated by `node tools/keys/keygen.mts`.

## 10. How we check that it works

- **Test vector in `SPEC.md`:** key, content and expected bytes. `sign()` must reproduce it byte for byte, and the reviewer recomputed it independently with the same library.
- **Attack tests in `src/auth.test.ts`**, one for each MVP attack in `THREATS.md`:
  - **T1 forgery:** a signature with someone else's key under a trusted ID.
  - **T2 change in transit:** every bit of every byte flipped separately, the result checked down to the status.
  - **T3 replay after expiry:** with the tolerance boundary ±1 s.
  - **T4 replay within validity:** also checks pruning of `seen`.
  - **T5 signature from another protocol:** same key, different DST.
  - **T6 unknown sender.**
  - **T7 time in the future:** with the tolerance boundary.
  - **T8 garbage from the microphone:** nothing throws.
- **Assembly and receiving in `src/codec.test.ts`:**
  - **T9 swapped frame numbers:** never gives a fake message.
  - **T13 older state:** ignored; the marker survives a restart and the state's expiry.
  - **T15 flooding:** at most 64 assembly buffers, evicting the one that has gone longest without a frame.
- **Key file in `src/keyfile.test.ts`:** encrypt → decrypt → `verified`; a wrong password, a changed byte or a wrong length give an error; the private key is not stored in the file in plain form.
- **`sign()` input validation:** out-of-range fields are rejected, not truncated.

Run: `npm test` and `npm run typecheck` from the repo root.
