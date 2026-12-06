import { useCallback, useEffect, useRef, useState } from 'react';
import type { RegionState } from '@fala/protocol';

type OnAir = Extract<Awaited<ReturnType<Window['fala']['prepareBroadcast']>>, { ok: true }>['onAir'];

/** SPEC "Nadawanie": the same 0.1 s of silence between two passes as between frames. */
const PASS_GAP_S = 0.1;
/** How often main is asked whether the message on air needs signing again (it does with <15 min of validity left). */
const CHECK_EVERY_MS = 60_000;
/** Wait for the operator to stop editing, so every keystroke does not use up a message ID. */
const EDIT_SETTLE_MS = 2_000;

// Plays one pass at a time; a new message waits for the current pass to end, so frames of two messages never mix.
function createLoopPlayer() {
  const ctx = new AudioContext();
  let next: AudioBuffer | null = null;
  let source: AudioBufferSourceNode | null = null;

  function play(at: number) {
    if (!next) return;
    const s = ctx.createBufferSource();
    s.buffer = next;
    s.connect(ctx.destination);
    s.onended = () => {
      if (source === s) play(ctx.currentTime + PASS_GAP_S);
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
    stop() {
      next = null;
      const s = source;
      source = null;
      s?.stop();
      void ctx.close();
    },
  };
}

export function useBroadcast(state: RegionState, unlocked: boolean) {
  const [onAir, setOnAir] = useState<OnAir | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const player = useRef<ReturnType<typeof createLoopPlayer> | null>(null);
  const latest = useRef(state);
  latest.current = state;
  const playing = useRef<number | null>(null);

  const stop = useCallback(() => {
    player.current?.stop();
    player.current = null;
    playing.current = null;
    setOnAir(null);
  }, []);

  const refresh = useCallback(async () => {
    const own = player.current;
    if (!own) return;
    const r = await window.fala.prepareBroadcast(latest.current).catch(() => ({
      ok: false as const,
      reason: 'Proces główny nie odpowiada. Uruchom konsolę ponownie.',
    }));
    if (player.current !== own) return;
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
  }, [stop]);

  const start = useCallback(async () => {
    if (player.current) return;
    player.current = createLoopPlayer();
    setError(null);
    setStarting(true);
    await refresh();
    setStarting(false);
  }, [refresh]);

  const on = onAir !== null;
  const stateKey = JSON.stringify(state);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => void refresh(), EDIT_SETTLE_MS);
    return () => clearTimeout(t);
  }, [on, stateKey, refresh]);

  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => void refresh(), CHECK_EVERY_MS);
    return () => clearInterval(t);
  }, [on, refresh]);

  useEffect(() => {
    if (!unlocked) stop();
  }, [unlocked, stop]);

  useEffect(() => stop, [stop]);

  return { onAir, starting, error, start, stop };
}
