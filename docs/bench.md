# Bench: speaker → iPhone mic (BHL-90)

Measurement of the success rate and throughput of Fala's acoustic path: computer speaker → air → iPhone microphone → native ggwave module → `packages/protocol`. No radio and no network; Metro is used only to collect logs.

## Method

- **Signal.** One pass is vectors 2–4 from `SPEC.md`: 4 frames (81, 140, 57 and 90 B), i.e. 3 messages (two single-frame and one two-frame), with 0.1 s gaps between frames and 1 s between passes. One pass takes 15.3 s.
- **Receiving.** The decoder (dev build) logs every frame in hex with a timestamp and signal level (`[fala] frame …`), and every transmission that was detected but not decoded as `[fala] undecoded …`.
- **Analysis.** Received frames are matched to sent ones by content (the phone and computer clocks are not synchronised). Messages are assembled by `Assembler`, and `verify()` checks them with the SPEC test key. Every repeat counts separately.
- **Definitions.** Lost frame = sent − received with exactly the same bytes. Net throughput = correct frame bytes × 8 / time from the first to the last log line.

```
B="node --experimental-transform-types --import ./tools/bench/ts-hook.mjs tools/bench"
$B/make-wav.mts 30 local/bench-30.wav         # file to play (local/ is in .gitignore, the WAV is about 88 MB)
$B/analyze.mts local/<Metro log> 30           # results
```

## Results: 1 m, 30 passes (2026-12-06, 06:33–06:41)

Phone 1 m from the speaker. For the first 20 passes the room was quiet. For the last 10 passes someone was talking right next to the phone's microphone. Volume and speaker model were not recorded.

| Segment | Frames received | Loss | `undecoded` | Mean peak |
|---|---|---|---|---|
| passes 1–20, silence | 80/80 | **0%** | 1 | −27.0 dBFS |
| passes 21–30, talking next to the mic | 23/40 | **42.5%** | 6 | −25.3 dBFS |
| total | 103/120 | 14.2% | 7 | |

- **Frames with wrong bytes: 0.** ggwave did not return a single corrupted frame: a frame arrives whole or not at all. Verification did not reject any assembled message (76 `verified`, 0 rejected).
- **Per frame (whole measurement):** 81 B: 25/30, 140 B: 24/30, 57 B: 27/30, 90 B: 27/30. With 30 attempts this is too few to link loss to frame length.
- **Net throughput:** 164 bit/s over the whole measurement. Without loss the upper bound for this signal is about 180 bit/s (368 B in 16.3 s including the gap between passes).
- **Time to first message: not measured.** The script counts time and throughput from the first decoded frame, not from the start of broadcasting, because the log has no start time from the transmitter. When the first frame is a single-frame message, the result is 0.0 s; if the first frames were lost, the time would come out shorter and the throughput slightly higher. Here the first frame of pass 1 arrived, but counting from its end leaves out its duration (about 2.5 s of 459 s), so the throughput is overstated by less than 1%.
- **`undecoded` does not always mean a loss.** In silence there was 1 such line with all 80/80 frames received, so ggwave sometimes detects a transmission in plain noise.

## Conclusions

- **At 1 m in silence the path works without loss** (80/80). That is less than the "~6% loss per frame" written in SPEC, but with 80 attempts the uncertainty interval is wide (up to about 4.5% loss at 95% confidence), so we do not change the value in SPEC.
- **Speech next to the microphone is the main threat to reception.** The AUDIBLE_FASTEST band overlaps the speech band. With people talking next to the phone, loss reaches about 40%. Repeats are the defence: assembling frames from different passes means the message still arrives, just later.
- **Operational recommendation:** the phone within 1 m of the speaker and no talking next to the microphone while receiving. We did not measure other distances or constant background noise, so we make no promises outside this range.

