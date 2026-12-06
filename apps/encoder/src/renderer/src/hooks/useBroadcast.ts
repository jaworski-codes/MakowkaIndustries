import { useCallback, useEffect, useRef, useState } from 'react';
import type { RegionState } from '@fala/protocol';
import { DEFAULT_REPEATS } from '../domain/airtime';

type OnAir = Extract<Awaited<ReturnType<Window['fala']['prepareBroadcast']>>, { ok: true }>['onAir'];

/** SPEC "Nadawanie": the same 0.1 s of silence between two passes as between frames. */
const PASS_GAP_S = 0.1;

function playPasses(samples: Float32Array, sampleRate: number, passes: number, onDone: () => void) {
  const ctx = new AudioContext();
  const buffer = ctx.createBuffer(1, samples.length, sampleRate);
  buffer.getChannelData(0).set(samples);
  let source: AudioBufferSourceNode | null = null;
  let left = passes;

  function play(at: number) {
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    s.connect(ctx.destination);
    s.onended = () => {
      if (source !== s) return;
      left -= 1;
      if (left > 0) return play(ctx.currentTime + PASS_GAP_S);
      source = null;
      void ctx.close();
      onDone();
    };
    s.start(at);
    source = s;
  }

  play(ctx.currentTime);
  return () => {
    const s = source;
    source = null;
    s?.stop();
    void ctx.close();
  };
}

export function useBroadcast(state: RegionState, unlocked: boolean) {
  const [onAir, setOnAir] = useState<OnAir | null>(null);
  const [last, setLast] = useState<OnAir | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancel = useRef<(() => void) | null>(null);
  const busy = useRef(false);

  const stop = useCallback(() => {
    cancel.current?.();
    cancel.current = null;
    busy.current = false;
    setOnAir(null);
  }, []);

  const start = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    setStarting(true);
    const r = await window.fala.prepareBroadcast(state).catch(() => ({
      ok: false as const,
      reason: 'Proces główny nie odpowiada. Uruchom konsolę ponownie.',
    }));
    setStarting(false);
    if (!busy.current) return;
    if (!r.ok) {
      setError(r.reason);
      busy.current = false;
      return;
    }
    setOnAir(r.onAir);
    setLast(r.onAir);
    cancel.current = playPasses(r.samples, r.sampleRate, DEFAULT_REPEATS, () => {
      cancel.current = null;
      busy.current = false;
      setOnAir(null);
    });
  }, [state]);

  useEffect(() => {
    if (!unlocked) stop();
  }, [unlocked, stop]);

  useEffect(() => stop, [stop]);

  return { onAir, last, starting, error, start, stop };
}
