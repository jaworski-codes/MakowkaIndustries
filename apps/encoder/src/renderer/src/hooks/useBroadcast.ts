import { useCallback, useEffect, useRef, useState } from 'react';
import type { RegionState } from '@fala/protocol';
import { DEFAULT_REPEATS } from '../domain/airtime';
import type { ValidMinutes } from '../domain/validity';

type OnAir = Extract<Awaited<ReturnType<Window['fala']['prepareBroadcast']>>, { ok: true }>['onAir'];
export type BroadcastMode = 'twice' | 'loop';

/** SPEC "Nadawanie": the same 0.1 s of silence between two passes as between frames. */
const PASS_GAP_S = 0.1;
/** How often main is asked whether the message on air needs signing again (near the end of its validity). */
const CHECK_EVERY_MS = 60_000;
/** Wait for the operator to stop editing, so every keystroke does not use up a message ID. */
const EDIT_SETTLE_MS = 2_000;

// Plays one pass at a time; a new message waits for the current pass to end, so frames of two messages never mix.
function createPlayer(passes: number, onDone: () => void) {
  const ctx = new AudioContext();
  let next: AudioBuffer | null = null;
  let source: AudioBufferSourceNode | null = null;
  let left = passes;

  function close() {
    next = null;
    const s = source;
    source = null;
    s?.stop();
    void ctx.close();
  }

  function play(at: number) {
    if (!next) return;
    const s = ctx.createBufferSource();
    s.buffer = next;
    s.connect(ctx.destination);
    s.onended = () => {
      if (source !== s) return;
      left -= 1;
      if (left > 0) return play(ctx.currentTime + PASS_GAP_S);
      close();
      onDone();
    };
    s.start(at);
    source = s;
  }

  return {
    set(samples: Float32Array, sampleRate: number) {
      const buffer = ctx.createBuffer(1, samples.length, sampleRate);
      buffer.getChannelData(0).set(samples);
      next = buffer;
      if (!source) play(ctx.currentTime);
    },
    stop: close,
  };
}

export function useBroadcast(state: RegionState, unlocked: boolean, validMinutes: ValidMinutes) {
  const [onAir, setOnAir] = useState<OnAir | null>(null);
  const [mode, setMode] = useState<BroadcastMode | null>(null);
  const [last, setLast] = useState<OnAir | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const player = useRef<ReturnType<typeof createPlayer> | null>(null);
  const latest = useRef(state);
  latest.current = state;
  const validity = useRef(validMinutes);
  validity.current = validMinutes;
  const playing = useRef<number | null>(null);

  const stop = useCallback(() => {
    player.current?.stop();
    player.current = null;
    playing.current = null;
    setOnAir(null);
    setMode(null);
    setStarting(false);
  }, []);

  const refresh = useCallback(async () => {
    const own = player.current;
    if (!own) return;
    const r = await window.fala.prepareBroadcast(latest.current, validity.current).catch(() => ({
      ok: false as const,
      reason: 'Proces główny nie odpowiada. Uruchom konsolę ponownie.',
    }));
    if (player.current !== own) return;
    setStarting(false);
    if (!r.ok) {
      setError(r.reason);
      stop();
      return;
    }
    setError(null);
    if (playing.current !== r.onAir.messageId) {
      own.set(r.samples, r.sampleRate);
      playing.current = r.onAir.messageId;
    }
    setOnAir(r.onAir);
    setLast(r.onAir);
  }, [stop]);

  const start = useCallback(
    async (m: BroadcastMode) => {
      if (player.current) return;
      const own = createPlayer(m === 'loop' ? Infinity : DEFAULT_REPEATS, () => {
        if (player.current === own) stop();
      });
      player.current = own;
      setMode(m);
      setError(null);
      setStarting(true);
      await refresh();
    },
    [refresh, stop],
  );

  const looping = onAir !== null && mode === 'loop';
  const stateKey = JSON.stringify(state);
  useEffect(() => {
    if (!looping) return;
    const t = setTimeout(() => void refresh(), EDIT_SETTLE_MS);
    return () => clearTimeout(t);
  }, [looping, stateKey, validMinutes, refresh]);

  useEffect(() => {
    if (!looping) return;
    const t = setInterval(() => void refresh(), CHECK_EVERY_MS);
    return () => clearInterval(t);
  }, [looping, refresh]);

  useEffect(() => {
    if (unlocked) return;
    stop();
    setLast(null);
  }, [unlocked, stop]);

  useEffect(() => stop, [stop]);

  return { onAir, mode, last, starting, error, start, stop };
}
