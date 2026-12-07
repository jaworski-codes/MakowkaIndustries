# THREATS.md: Fala threat model

The format of the frame, footer, verification and receiving rules is described in `SPEC.md`. Every attack marked as MVP has a test whose name starts with the attack ID: T1–T8 in `src/auth.test.ts`, T9 and T13 with frame assembly and state comparison, which are also in `packages/protocol` (BHL-58).

## Keys and who has them

| Key | Who has it | Where |
|---|---|---|
| sender's private key (32 B) | only the encoder operator of the given sender (`0x00` = RCB, `0x01…` = further senders) | the encoder laptop, a password-encrypted file, **never in the repo** (`.gitignore`) |
| sender's public key (96 B) | everyone | built into the app as a `key ID → key` list |
| test key (vector 1 in SPEC) | everyone (it is in the repo) | tests only, never on the list in the demo build |

RCB (Rządowe Centrum Bezpieczeństwa) is the Polish Government Centre for Security. The app does not accept keys over sound. A new sender means a new app build.

## Attacks

| ID | Attack | Defence | Result | MVP |
|---|---|---|---|---|
| T1 | Forging a message without the private key | BLS signature with a key from the list | `invalid` | yes |
| T2 | Changing a byte in transit (content, region, time, validity, type, message ID) | everything except frame numbers is signed | `invalid` / `unknown_sender` | yes |
| T3 | Replaying an old recording after validity has passed | issue time and validity are signed | `expired` | yes |
| T4 | Replaying a recording within validity | the `seen` set in the decoder | `replayed` (not shown a second time) | yes |
| T5 | Moving a signature from another protocol or version | DST `FALA1…` in hash-to-curve, version signed | `invalid` | yes |
| T6 | Message from an unknown sender | trusted key list | `unknown_sender` | yes |
| T7 | Issue time in the future (a message prepared "in advance") | 300 s clock tolerance | `invalid` | yes |
| T8 | Garbage bytes from the microphone, broken curve point | length and field validation, `try` around point decoding | `malformed` / `invalid`, no exception | yes |
| T9 | Swapping frame numbers | numbers deliberately unsigned | at most an assembly error, never a fake message | yes (test in BHL-58) |
| T10 | Private key leak | password-encrypted file; key revocation outside MVP | — | no |
| T11 | Jamming | none (physics) | no reception | no |
| T12 | Fake app with a swapped key list | distribution through the store; outside the protocol's scope | — | no |
| T13 | Rolling back a region's state: jamming the current loop and replaying an older, still valid STATE message (e.g. an empty one, i.e. "nothing is in force") | the phone keeps a marker of the newest `(issue time, message ID)` for each `(key ID, region centre)` pair, **also after the state expires and after a restart** (stored on disk), and ignores anything older; the UI shows the state's issue time ("as of 12:00") | older message ignored; attack window only for a phone that has not yet received a newer one, and at most for the validity period | yes (rule in SPEC "Receiving" step 4, PR #15; test in `packages/protocol`, BHL-58) |
| T14 | Poisoning assembly: injecting a fake frame with the same message ID and number in every loop, so that the genuine message never assembles | none; a newer frame replaces an older one in the buffer, and the assembled message does not pass `verify()` | no reception, never a fake message (effect like T11, similar cost) | no |
| T15 | Flooding: many frames with different IDs (assembly buffers) or full forgeries with a trusted key ID (BLS verifications) | modem throughput: the shortest frame takes about 1.1 s, and the shortest forgery that reaches the signature check (4 B header + 1 B content + 53 B footer = 58 B on air) about 2.8 s; buffers removed after 5 min without a new frame; the assembler keeps at most 64 buffers (`MAX_BUFFERS`), and at the full limit removes the one that has gone longest without a frame | at most 64 buffers and about 40 KB in total: the bytes are limited by airtime (about 270 frames of ≤ 136 B in 5 min), because one buffer holds up to 15 frames. Fewer than 1 BLS verification per second (about 0.35/s). The flood can evict a partly assembled genuine message only if more than 64 fake buffers arrive between its frames (about 70 s), so at most it delays reception to the next repeat | no |

## Known limitations

- **A replay within validity carries genuine content.** The signature cannot tell it apart from a retransmission by the sender. The only harm would be showing it a second time as new: `seen` gives `replayed`, and after a restart the message is "equal" to the marker (SPEC, "Receiving" step 4).
- **Phone clock.** Without a network the phone counts time from its own clock. If the clock has drifted by more than ±5 min, a genuine message gets `invalid` or `expired`. This is a safe failure, because it will not show a forgery as a genuine message.
- **A verified state can remove an alert.** Since a newer STATE replaces an older one entirely, attack T13 can show a genuine but outdated "nothing is in force" on a phone that has not received the newer message. This is the only case without a key leak and without a sender error in which an attack achieves more than no reception. That is why the marker of the newest state must survive a restart and expiry, and the UI must show the state's age.
- **One ID counter per key.** A message ID from the counter is unique only if one encoder with one counter signs with the key. Two encoders with the same key may issue the same ID in the same minute: the second message will get `replayed`, and the tie in the state comparison will be decided by chance.
- **Keys have no area scope.** The region is the centre given in the message (BHL-58), so any trusted key can broadcast a state anywhere. In the demo there is one key, so this does not matter. The defence costs no bytes: next to a key on the app's list we could keep an allowed area and check whether the centre lies in it (such an `out_of_scope` status existed in the unmerged design from BHL-27).
- **Key leak and alert radius (part of T10).** Since BHL-58 a message carries an alert radius of up to 508 km, so with a stolen key a single message can show a verified "affects your area" alert across all of Poland. Limiting the maximum radius for a given key in the app would cost no bytes (like the area scope above).
- **Key leak and the broadcast loop (part of T10).** The loop repeats identical bytes with the original issue time. An attacker with a stolen key signs a message with the time "now", so it wins over the genuine one until the genuine one is re-signed (state change or < 15 min of validity left).
- **Region changed by moving the centre.** State is keyed by the pair (key, exact 6 B of the centre). If the sender moves a region's centre, an old message with the old centre is not "older" than the new one; it concerns a different region. Until its validity ends it can be replayed and shown next to the new one, e.g. an outdated "nothing is in force" next to an evacuation. That is why the sender does not move the centre of a region once broadcast (a SPEC requirement).
- **Encoder clock ahead.** If one genuine message is issued with a time in the future (within the 5 min tolerance), its marker wins over newer genuine states until the sender's clock catches up with them, i.e. at most about 5 min plus the clock offset of the phone that accepted it. The encoder should have a synchronised clock. The opposite case (encoder clock set back) is handled by the SPEC rule: the issue time never goes backwards.
- **Key delegation (outside v1).** A message with a BLS public key (96 B) plus fields and footer (53 B) will not fit in the 136 B of data of one frame, so it will take 2 frames.
