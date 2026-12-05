import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { RegionPoint, RegionState } from '../domain/state';
import { DEFAULT_REPEATS, DEFAULT_VALID_MINUTES } from '../domain/spec';
import { encodeState, startBroadcast, type Estimate } from '../domain/encoder';
import { validateState } from '../domain/forms';

/** The last signed message: what phones show until it expires or a newer one arrives. */
export type OnAir = {
  messageId: number;
  issuedAt: number;
  validUntil: number;
  state: RegionState;
  estimate: Estimate;
};

export type HistoryEntry = OnAir & { alerts: number; points: number };

export type Playback = { repeat: number; of: number; fraction: number };

type ConsoleState = {
  draft: RegionState;
  validMinutes: number;
  repeats: number;
  onAir: OnAir | null;
  playback: Playback | null;
  history: HistoryEntry[];
  upsertPoint: (p: RegionPoint) => void;
  removePoint: (id: string) => void;
  setAlerts: (codes: number[]) => void;
  setExercise: (on: boolean) => void;
  setValidMinutes: (minutes: number) => void;
  setRepeats: (repeats: number) => void;
  discardChanges: () => void;
  broadcast: () => string[];
  stopBroadcast: () => void;
};

const EMPTY_STATE: RegionState = { exercise: false, alerts: [], points: [] };

/** Bump when the stored shape changes, so data from an older build is ignored instead of crashing the UI. */
const STORAGE_PREFIX = 'fala.v2.';

const Ctx = createContext<ConsoleState | null>(null);

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function usePersisted<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => load(key, fallback));
  useEffect(() => localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value)), [key, value]);
  return [value, setValue] as const;
}

/** SPEC.md: message ID is a u16 counter that survives restarts, one counter per signing key. */
function nextMessageId(): number {
  const id = (load<number>('lastMessageId', 0) + 1) % 0x10000;
  localStorage.setItem(STORAGE_PREFIX + 'lastMessageId', JSON.stringify(id));
  return id;
}

export function ConsoleProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = usePersisted<RegionState>('draft', EMPTY_STATE);
  const [validMinutes, setValidMinutes] = usePersisted('validMinutes', DEFAULT_VALID_MINUTES);
  const [repeats, setRepeats] = usePersisted('repeats', DEFAULT_REPEATS);
  const [onAir, setOnAir] = usePersisted<OnAir | null>('onAir', null);
  const [history, setHistory] = usePersisted<HistoryEntry[]>('history', []);
  const [playback, setPlayback] = useState<Playback | null>(null);
  const stopPlayback = useRef<(() => void) | null>(null);

  const stopBroadcast = useCallback(() => {
    stopPlayback.current?.();
    stopPlayback.current = null;
    setPlayback(null);
  }, []);

  const broadcast = useCallback(() => {
    const errors = validateState(draft);
    if (errors.length > 0) return errors;

    const messageId = nextMessageId();
    const message = encodeState(draft, messageId);
    const issuedAt = Date.now();
    const signed: OnAir = { messageId, issuedAt, validUntil: issuedAt + validMinutes * 60_000, state: draft, estimate: message.estimate };

    stopPlayback.current?.();
    setPlayback({ repeat: 1, of: repeats, fraction: 0 });
    stopPlayback.current = startBroadcast(
      message,
      repeats,
      (repeat, fraction) => setPlayback({ repeat, of: repeats, fraction }),
      () => setPlayback(null),
    );
    setOnAir(signed);
    setHistory((h) => [{ ...signed, alerts: draft.alerts.length, points: draft.points.length }, ...h].slice(0, 200));
    return [];
  }, [draft, validMinutes, repeats, setOnAir, setHistory]);

  useEffect(() => () => stopPlayback.current?.(), []);

  const value = useMemo<ConsoleState>(
    () => ({
      draft,
      validMinutes,
      repeats,
      onAir,
      playback,
      history,
      upsertPoint: (p) => setDraft((d) => ({ ...d, points: d.points.some((x) => x.id === p.id) ? d.points.map((x) => (x.id === p.id ? p : x)) : [...d.points, p] })),
      removePoint: (id) => setDraft((d) => ({ ...d, points: d.points.filter((x) => x.id !== id) })),
      setAlerts: (alerts) => setDraft((d) => ({ ...d, alerts })),
      setExercise: (exercise) => setDraft((d) => ({ ...d, exercise })),
      setValidMinutes,
      setRepeats,
      discardChanges: () => setDraft(onAir?.state ?? EMPTY_STATE),
      broadcast,
      stopBroadcast,
    }),
    [draft, validMinutes, repeats, onAir, playback, history, setDraft, setValidMinutes, setRepeats, broadcast, stopBroadcast],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useConsole(): ConsoleState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useConsole outside ConsoleProvider');
  return v;
}
