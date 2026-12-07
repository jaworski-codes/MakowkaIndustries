# SPEC.md: Fala frame format (v1)

Encoder ↔ decoder contract. Changed only by a separate `[PROTO]` PR (CLAUDE.md, section 7).
All multi-byte numbers are **big-endian**, unsigned (exception: point position, section "Point").

> Owners: frame, content and broadcasting (BHL-58): Karol. Footer, signature scope and `verify()` (BHL-60): Łukasz, rationale in `SECURITY.md`.

Goal of the format: **the shortest total airtime**. Measurement (`audible-fastest`, 0.1 s gap): a frame takes ≈ **0.9 s + 0.033 s × bytes on air**. Each frame is ~0.9 s of fixed cost, each message is 53 B of footer (~1.75 s). That is why the whole region state goes in **one** signed message.

## Frame

One frame is one ggwave transmission: **max. 140 B** = 4 B header + max. 136 B of data.

| Offset | Field | B | Encoding |
|---|---|---|---|
| 0 | version \| type | 1 | bits 7–4: version (`1`), bits 3–0: type (`1` = STATE; `0`, `2..15` reserved) |
| 1 | message ID | 2 | `u16`, the same in all frames of a message |
| 3 | no \| frame count | 1 | bits 7–4: frame number `1..count`, bits 3–0: frame count `1..15` |
| 4 | data | 1–136 | the next piece of the message `content ‖ footer` |

The message (max. 15 × 136 = 2040 B) is cut in order into pieces of 136 B; the last one is shorter and **is not padded**.

## Type 1 content: region STATE

One message carries **the whole current state of the region**: active alerts, zones and points. A newer message replaces the previous one entirely (section "Receiving"), so an alert missing from the new message has ended. There are no separate "close alert" messages.

| Offset | Field | B | Encoding |
|---|---|---|---|
| 0 | region centre | 6 | latitude and longitude, section "Region" |
| 6 | flags | 1 | bit 7: **DRILL**; bits 6–0: **alert radius** `R` (section "Alert range") |
| 7 | counters | 1 | bits 7–4: number of zones `nS` (`0..15`), bits 3–0: number of alerts `nA` (`0..15`) |
| 8 | alerts | 2 × `nA` | `u16` alert code (table below), no duplicates; order = display order (most important first) |
| 8 + 2·`nA` | zones | variable | `nS` zones in order, section "Zone" |
| after the zones | points | 6 × `nP` | until the end of the content; `nP` = remainder / 6 |

The number of points is not sent; it follows from the content length. The content has at least 8 B (`nS = nA = 0` and no points = nothing is in force in the region). The content is invalid when it has < 8 B, when zones run past the end of the content, when a zone has < 3 corners, or when the remainder after the zones is not divisible by 6. The receiver then shows nothing (as with `malformed`).

A limit of 15 alerts and 15 zones per region is enough (there are 33 alert codes today), and thanks to it both counters fit in one byte.

### Region

A region is the area of ±20 km around a centre that the sender gives **in every message**. The app has no table of regions, so the sender can place a region anywhere without updating the app (in a crisis there will be no internet to update it). Cost: 4 B more than a 2-byte region code, i.e. ~0.13 s per message.

| Offset | Field | B | Encoding |
|---|---|---|---|
| 0 | latitude | 3 | 24-bit signed number (two's complement): `round(lat · 2²³ / 90)`; `90°` → `8388607` |
| 3 | longitude | 3 | 24-bit signed number (two's complement): `round(lon · 2²³ / 180)`; `180°` → `−2²³` (the same meridian as `−180°`) |

Resolution: ~1.2 m in latitude, ~1.5 m in longitude (in Poland). Receiver: `lat = v · 90 / 2²³`, `lon = v · 180 / 2²³`.

A region's state in the app is keyed by the pair **(key ID, 6 B of the centre)**. The sender must therefore always broadcast a given region with an identical centre, otherwise the app will show two regions instead of replacing the state.

Converting a point (`dx`, `dy` in metres) to coordinates, in degrees:

```
lat = lat0 + dy / 111320
lon = lon0 + dx / (111320 · cos(lat0))
```

`lat0`, `lon0` is the centre **after decoding from the 6 B** (the sender also computes from the rounded centre). The formula is a convention, not exact geodesy: the encoder computes `dx`, `dy` with the inverse of the same formula, so a point comes back to its place to within the 10 m rounding.

### Alert range

Alerts can cover a larger area than the points, e.g. a nationwide air raid alert broadcast in one message instead of separately in ~200 regions.

- `R = 0`: alerts apply to a circle with a radius of **20 km** around the region centre.
- `R = 1..127`: alerts apply to a circle with a radius of **`R · 4` km** (up to 508 km; all of Poland fits at `R = 110` with the centre around 52°N 19.4°E).
- Points always lie within ±20 km of the centre, regardless of `R`.

Distance from the phone to the centre: along the great circle (haversine, Earth radius 6371 km).

The app **has no alarm** (sound, vibration, notification): it receives only after "Listen" is tapped, so the user is looking at the screen anyway. The radius is used only for display:

- the alert area is marked on the map;
- when the app knows the phone's position (GPS works without internet), it marks the message as "affects your area" or "affects another area", and without a position it only shows the area on the map;
- **DRILL:** the message has a clear "DRILL" label. The bit is signed, so nobody can turn a drill into a real message or vice versa.

### Zone: 3 + 3 × `k` B

A hazard zone is a polygon on the map, e.g. a flooded or contaminated area.

| Offset | Field | B | Encoding |
|---|---|---|---|
| 0 | kind | 2 | `u16` alert code (table "Alert codes"), e.g. `0x0401` = flood danger |
| 2 | number of corners `k` | 1 | `3..255` |
| 3 | corners | 3 × `k` | each like a point position: `dx`, `dy` 12 bits each, in 10 m from the region centre |

- Corners in outline order. The last one connects to the first; we do not repeat it. The app fills the polygon with the even-odd rule, so self-intersection does not break reception.
- Corners lie within ±20 km of the centre, like points.
- The app may show "you are in the zone" when it knows the phone's position.
- Cost: 4 corners = 15 B (~0.5 s), 10 = 33 B (~1.1 s), 20 = 63 B (~2.1 s). The protocol does not limit `k` below 255. The sender console shows the estimated airtime while drawing.

### Point: 6 B

| Offset | Field | B | Encoding |
|---|---|---|---|
| 0 | point type | 1 | `u8`, table below |
| 1 | position | 3 | bits 23–12: `dx`, bits 11–0: `dy`; each is a **12-bit signed number** (two's complement, `−2048..2047`) in units of **10 m** from the region centre; `dx` to the east, `dy` to the north |
| 4 | status and hours | 2 | bitfield below |

The sender rounds metres to the nearest multiple of 10 m: error ≤ 5 m per axis (≤ ~7 m diagonally). Range: −20,480…+20,470 m from the centre. The sender picks the centre so that all points of the region fit in this range.

Status and hours (`u16`):

| Bits | Field | Values |
|---|---|---|
| 15–14 | status | `00` open, `01` limited, `10` out of stock (e.g. the water ran out), `11` closed |
| 13–8 | from | 30-minute slot `0..47` in Polish time (e.g. `16` = 8:00) |
| 7–2 | to | slot `0..47`; `to < from` = past midnight |
| 1–0 | reserved | `00` |

`from = to = 63` means "24 hours". Other values `48..63` or `from = to < 48`: the app shows the point without hours.

### Point types

| Code | Type | Code | Type |
|---|---|---|---|
| 1 | water | 6 | fuel |
| 2 | generator | 7 | food |
| 3 | phone charging | 8 | medical point |
| 4 | pharmacy | 9 | assembly point |
| 5 | shelter | 0, 10–255 | reserved |

Unknown point type code: the app shows the point as "other".

### Alert codes

Codes are only ever added, never reused. The high byte groups them by topic and means nothing to the protocol. Unknown code: the app shows "unknown message, update the app".

| Code | Alert | Code | Alert |
|---|---|---|---|
| 0x0101 | Listen for further messages | 0x0501 | Fire nearby |
| 0x0102 | System test, no action needed | 0x0502 | Forest closed to the public |
| 0x0103 | Save your phone battery | 0x0601 | Air contamination |
| 0x0104 | Beware of false information | 0x0602 | Chemical hazard |
| 0x0201 | Stay at home | 0x0603 | Radiation hazard |
| 0x0202 | Close windows and doors, turn off ventilation | 0x0701 | Strong wind / storm |
| 0x0203 | Go to the nearest shelter | 0x0702 | Severe frost |
| 0x0204 | Do not go outside unless necessary | 0x0703 | Heatwave |
| 0x0205 | Movement is prohibited | 0x0801 | Power outage |
| 0x0301 | Prepare to evacuate | 0x0802 | Water not safe to drink |
| 0x0302 | Evacuate immediately | 0x0803 | Boil water before drinking |
| 0x0303 | Go to the assembly point | 0x0804 | No mobile network |
| 0x0304 | Take documents, medicines and water | 0x0805 | Do not use generators indoors |
| 0x0401 | Flood danger | 0x0901 | Hospital accepts emergencies only |
| 0x0402 | Stay away from the river | 0x0A01 | Air raid alert |
| 0x0403 | Move to a higher floor | 0x0A02 | Road closed |
| 0x0404 | Stay out of the water, do not drive on flooded roads | | |

## Broadcasting (encoder)

- Modem: ggwave **`audible-fastest`**, one frame per transmission, **0.1 s gap** between frames.
- **One message per region** with all active alerts and points. We do not split a region's state into several messages: each newer one replaces the whole.
- The message is broadcast **in a loop** (frames `1..n`, then again from the start) with identical bytes until the state changes. The receiver assembles frames from different repeats, so with ~6% loss per frame, 2 full repeats give ≥ 99% reception.
- **Message ID from a counter** (`+1` for every newly signed message, `u16` with wrap-around), not random. The counter survives an encoder restart. **One counter per key:** only one encoder signs with a given key, otherwise two encoders may issue the same ID in the same minute.
- **The issue time never goes backwards:** the encoder persistently stores the last issue time together with the counter and signs with `issue time = max(now, last issue time)`, but only within the tolerance: when `last issue time − now > 300 s`, the encoder **refuses to sign**. The operator fixes the clock or deliberately deletes the stored time (phones will then ignore messages until they pass the old marker). Without this limit a large clock error silently blocks broadcasting: messages from the future give `invalid`, and ones pinned to an old minute quickly become `expired`. Without the never-backwards rule, setting the laptop clock back (a correction, a reset after a restart) makes phones silently reject every new message as "older" (step 4 of "Receiving") until the clock catches up with the old time. Within the same minute the message is still newer thanks to the higher counter ID. When `now < last issue time`, the encoder warns the operator.
- Several regions: their messages are broadcast one after another in a single loop (region A frames `1..n`, region B frames `1..m`, …).
- A message with `R > 5` (range over 20 km) is interleaved in the loop **after every** regional message, so the listener does not wait a whole cycle for it. With many regions (nationwide radio) we broadcast only regions affected by the crisis: each one is ≥ ~3 s of the cycle.
- A new message (new ID, new issue time, new signature) is created when the state changes or when < 15 min of validity is left. Default validity: 60 min.

## Receiving (decoder)

1. A frame is rejected when: it has < 5 B, version ≠ `1`, type ≠ `1`, no = `0`, count = `0`, no > count, or a frame other than the last has ≠ 136 B of data.
2. Assembly buffer: key `(version|type, message ID, frame count)`, holding a piece for each no (a newer one replaces an older one). Buffers without a new frame for 5 min are removed. There are at most 64 buffers: when a frame opens a 65th, the one that has gone longest without a frame is removed first.
3. When all nos `1..count` are present, they are joined and `verify()` (the security part) is called. On `invalid` or `malformed` the buffer is cleared and we wait for the next repeat.
4. After `verified` the content is parsed (`replayed` is a message already accepted, so it is skipped). Invalid content (section "Type 1 content"): the message is ignored entirely and the marker does not change. Valid content is compared by `(issue time, message ID)` with the **marker**, i.e. the newest message ever accepted for the pair `(key ID, region centre)`:
   - **newer** (later issue time, or with an equal time a higher message ID) or no marker: the state replaces the current one and the marker moves;
   - **equal** to the marker: it is the same message, e.g. after an app restart when `seen` is empty. The state is not changed: it is already loaded from persistent storage, and if it has expired (step 5), it stays expired;
   - **older**: ignored, because it is a state rollback (THREATS T13).

   The marker and the current state are stored persistently **together, in a single write** (otherwise a crash between writes would leave the marker ahead of the state and the current message would be ignored as "equal"), so they survive an app restart. The marker also stays after the state expires (step 5). The app shows the issue time of the current state (e.g. "as of 12:00").

   API in `packages/protocol` (BHL-58): `compareToMarker(marker: { issuedAt, messageId } | undefined, received: { issuedAt, messageId }) → 'newer' | 'same' | 'older'`, where `issuedAt` is unix seconds as in `VerifyResult`, and `messageId` comes from the frame header. Frame assembly and this comparison are protocol logic, so their tests (T9, T13) are in `packages/protocol`. The app only stores the marker and the state.
5. After validity ends the region state expires: alerts and points move to history. The marker stays.

## Airtime

| Message | Content | On air | Frames | Time |
|---|---|---|---|---|
| 1 alert | 10 B | 67 B | 1 | ~3.1 s |
| 2 alerts + 2 points (vector 2) | 24 B | 81 B | 1 | ~3.6 s |
| 4 alerts + 20 points (vector 3) | 136 B | 197 B | 2 | ~8.3 s |
| 2 alerts + zone (4 corners) + 1 point (vector 4) | 33 B | 90 B | 1 | ~3.9 s |
| max. in 1 frame | 83 B | 140 B | 1 | ~5.5 s |
| max. in 2 frames | 219 B | 280 B | 2 | ~11 s |

1 frame holds e.g. 12 points without alerts or 4 alerts + 11 points. 2 frames: e.g. 4 alerts + 33 points.

## Signed header fields

The security part defines which frame header fields are signed:

- **signed:** version, type, message ID
- **not signed:** frame number, frame count

The message is `content ‖ footer`. It is cut into frames and each frame gets its own header.

## Security footer: 53 B at the end of the message

| Offset | Field | B | Encoding |
|---|---|---|---|
| 0 | key ID | 1 | index in the app's list of trusted keys (`0x00` = RCB, the Polish Government Centre for Security) |
| 1 | issue time | 3 | minutes since `2026-01-01T00:00:00Z` (enough until 2057) |
| 4 | validity | 1 | units of 15 min, `1..255` (up to 63 h 45 min). `0` → `malformed`. The sender rounds up: 50 min → `4` (60 min) |
| 5 | signature | 48 | BLS12-381, short signatures (signature in G1, compressed) |

That is the whole security overhead: **53 B per message**, regardless of the number of frames. The earlier Ed25519 design had 72 B.

## How the sender signs

```
signed    = signed_header ‖ content ‖ key ID ‖ issue time ‖ validity
signature = BLS-sign(sk, hash_to_G1(signed, DST))
DST       = "FALA1_BLS_SIG_BLS12381G1_XMD:SHA-256_SSWU_RO_NUL_"
```

- `signed_header` is the version, type and message ID bytes exactly as they go in the frame header (section "Frame"): 1 B `version|type` and 2 B of message ID.
- Scheme: BLS in the *minimal-signature-size* variant (draft-irtf-cfrg-bls-signature), implemented by `@noble/curves` (`bls12_381.shortSignatures`). The private key is 32 B, and the public key 96 B (G2). The public key lives in the app and is not sent in the signal.
- The DST with `FALA1` separates the domain: a Fala signature will not pass in another protocol or another version, and vice versa (T5).
- The signature is deterministic, so every repeat of the broadcast has identical bytes.
- **Sender requirement:** two different messages from the same key and the same minute must have different message IDs. Otherwise the receiver will treat the second one as `replayed` (verification step 6). The encoder takes the ID from a counter (section "Broadcasting"), which meets this requirement as long as one encoder signs with the key.
- **Frame numbers are not signed.** This makes it possible to assemble a message from frames from different repeats of the broadcast. Changing a number gives at most an assembly error, never a fake message.

API: `sign(header, content, { keyId, issuedAt, validMinutes }, secretKey) → content ‖ footer`. `issuedAt` is truncated to the full minute, `validMinutes` rounded up to 15 min. For empty content and out-of-range fields (`versionType` outside a byte, `messageId` outside `0..65535`, `validMinutes` non-integer or outside `1..3825`) it throws `RangeError`, because that is an error on the sender's side, not bytes from the microphone.

## How the receiver verifies

`verify(header, body, trustedKeys, now, seen?)` never throws. Order of checks:

1. length > 53 B (at least 1 B of content), version `1`, validity ≠ 0, otherwise `malformed`
2. key ID on the trusted list, otherwise `unknown_sender`
3. signature (including a broken point encoding), otherwise `invalid`
4. `now < issued − 300 s` → `invalid` (forgery or a wrong sender clock)
5. `now > issued + validity + 300 s` → `expired`
6. `(key ID, message ID, issued)` is already in `seen` → `replayed`; otherwise it is added to `seen` and the result is `verified`

Statuses: `verified`, `expired`, `replayed`, `unknown_sender`, `invalid`, `malformed`. **The app shows only `verified` as a genuine message (the "verified" badge).** The app does not show content with any other status: outside `verified`, `verify()` returns content only for `replayed`, which the app skips ("Receiving" step 4). For `unknown_sender` and `invalid` it shows only an "unverified message received" notice (a single one, with the time of the last reception, disappearing after 5 min; SECURITY.md §7). `replayed` is a repeat of a message already shown, so the app does not add it a second time. `seen` (`Map<key, end of validity>`) belongs to the app, and `verify()` itself removes entries from it that would already get `expired`, so the map does not grow without bound.

## Test vector 1 (signature)

The test key is public, so it **never goes on the trusted key list in the demo build**.

```
keygen seed (48 B): 000102…2f
private key:        1beb01a0db17ad14f6f9daa88f841ac34ab82e5c526fd3c585a4cbd32c2d2e30
public key:         a41b9c34d6b5ec2a5b5d59fc08119e65a6abc2a885688d233106856dcc79a905e9c483006140f18c831c3039a97f3aca
                    0e1106a454c3a19321c01a99080e6c8cb255f5b97f12cf0aef7d0e58199c622d4dfe09e6775cf93928c0a7def1076e6d

version|type:   11       message ID: 1234
content:        018301002a   (5 B sample, not interpreted)
key ID:         00
issue time:     0775b0   (488880 min = 1796558400 = 2026-12-06T12:00:00Z)
validity:       04       (60 min)
signature:      a096604dcd7b4bd9332c60b2da8a9aa5164266711f41437dac521d36b729854dde38b6716f576c8f6e5467f6b81aa2b8

message (content ‖ footer, 58 B):
018301002a000775b004a096604dcd7b4bd9332c60b2da8a9aa5164266711f41437dac521d36b729854dde38b6716f576c8f6e5467f6b81aa2b8
```

Expected results when the trusted key list contains **only** the test key under ID `0x00`:
- `now = 1796558400` → `verified`, and a second time with the same `seen` → `replayed`
- `now = 1796562301` (issued + 60 min + 301 s) → `expired`
- `now = 1796558099` (issued − 301 s) → `invalid`
- the footer alone without content (53 B) → `malformed`
- any flipped bit of the content, footer, type or message ID → `invalid`, with exceptions:
  - a bit in the key ID → `unknown_sender`,
  - a bit in the validity that gives `00` (here `04` → `00`) → `malformed`,
  - a bit in the version → `malformed` (unknown version).

## Test vectors 2–4 (frame and STATE content)

The same test key under ID `0x00`, issue time `0775b0` (`2026-12-06T12:00:00Z`), validity `04` (60 min), `version|type = 11`. At `now = 1796558400` all of them give `verified`.

Region centre in all vectors: `52.2297°N 21.0122°E` → `4a4841 0ef127`. Flags `00`: no drill, `R = 0` (20 km).

**Vector 2:** no flags, alerts `0x0401`, `0x0402`, points:
- water, `dx = +350 m`, `dy = −1200 m` → position `023f88`, open 8:00–20:00 → `10a0`
- shelter, `dx = −2000 m`, `dy = +4560 m` → position `f381c8`, open 24 hours → `3ffc`

```
message ID:    0001
content (24 B): 4a48410ef127 00 02 0401 0402 01023f8810a0 05f381c83ffc
signature:     98b198b1fbcd2296a4f659a19efa18f67fbfb9ea37736be007276d64485f17e671db552f13c973d068c13d833f2a5be4
frame 1/1 (81 B):
110001114a48410ef12700020401040201023f8810a005f381c83ffc000775b00498b198b1fbcd2296a4f659a19efa18f67fbfb9ea37736be007276d64485f17e671db552f13c973d068c13d833f2a5be4
```

**Vector 3 (2 frames):** alerts `0x0401 0x0402 0x0403 0x0803`, 20 points, `i = 0..19`: type `i mod 9 + 1`, `dx = (i − 10) · 730 m`, `dy = (i · 1370 mod 9000) − 4500 m`, open 24 hours.

```
message ID: 0002
content (136 B):
4a48410ef1270004040104020403080301d26e3e3ffc02d6fec73ffc03db8f503ffc04e01fd93ffc05e4a0623ffc06e930eb3ffc07edc1743ffc08f25e793ffc09f6ef023ffc01fb7f8b3ffc020000143ffc0304909d3ffc040921263ffc050db1af3ffc06124eb43ffc0716df3d3ffc081b6fc63ffc091ff04f3ffc012480d83ffc022911613ffc
signature:
80ae464a50f97ac7c713e29baeeea7e664e9545b6fada0859230575fb6e8470ba13d1e2335519bd8878d7523e66492fc
frame 1/2 (140 B):
110002124a48410ef1270004040104020403080301d26e3e3ffc02d6fec73ffc03db8f503ffc04e01fd93ffc05e4a0623ffc06e930eb3ffc07edc1743ffc08f25e793ffc09f6ef023ffc01fb7f8b3ffc020000143ffc0304909d3ffc040921263ffc050db1af3ffc06124eb43ffc0716df3d3ffc081b6fc63ffc091ff04f3ffc012480d83ffc022911613ffc
frame 2/2 (57 B):
11000222000775b00480ae464a50f97ac7c713e29baeeea7e664e9545b6fada0859230575fb6e8470ba13d1e2335519bd8878d7523e66492fc
```

Expected when assembling vector 3:
- frames in the order 2, 1 → the same message, `verified`
- frame 1 alone → no result (waits for frame 2)
- frame 1 data with the header swapped to `11` (frame 1 of 1) → a different buffer, assembled at once; `verify()` → `unknown_sender` (the byte that lands on the key ID is `0x04`); never `verified`

**Vector 4 (zone):** alerts `0x0302` (evacuate immediately), `0x0401`; counters `12` (`nS = 1`, `nA = 2`); zone `0x0401` with 4 corners `(−1500, −800)`, `(+1200, −800)`, `(+1500, +900)`, `(−1300, +1100)` m; assembly point `dx = 0`, `dy = +2500 m`, open 24 hours.

```
message ID:    0003
content (33 B): 4a48410ef127 00 12 0302 0401 0401 04 f6afb0 078fb0 09605a f7e06e 090000fa3ffc
signature:     ad1aaf735ab1f2f735558b04b3ef151ec98c13bf70993936a94e01e75ec927acf288837f93919e445cdf9d644a38c581
frame 1/1 (90 B):
110003114a48410ef127001203020401040104f6afb0078fb009605af7e06e090000fa3ffc000775b004ad1aaf735ab1f2f735558b04b3ef151ec98c13bf70993936a94e01e75ec927acf288837f93919e445cdf9d644a38c581
```
